// Turns an Apple Music Library.xml or a Spotify data download into a list of
// songs: every song, with its plays, skips, listening time and last play. Runs in
// the visitor's browser. The song list is sent, never the file, which also holds
// things like folder names and payment details.
import { strFromU8, unzipSync } from "fflate";
import { artistKey, titleKey } from "../../../shared/normalize.ts";
import { MAX_TRACKS, type Service, type TrackInput } from "../../../shared/types.ts";
import { PlistError, PlistStream } from "./plist.ts";

export class ImportError extends Error {}
export interface ImportResult { service: Service; tracks: TrackInput[] }

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d\d-\d\d/.test(v) && !Number.isNaN(Date.parse(v.slice(0, 10))) ? v.slice(0, 10) : null);

/** Collects songs, merging every version and stream of the same one. */
class Tally {
  private songs = new Map<string, TrackInput>();
  add(title: string | null, artist: string | null, more: Partial<TrackInput>): void {
    if (!title || !artist) return;
    const key = `${artistKey(artist)}|${titleKey(title)}`;
    let song = this.songs.get(key);
    if (!song) {
      song = { title, artist, album: null, genre: null, plays: 0, skips: 0, listenedMs: 0, loved: false, lastPlayed: null };
      this.songs.set(key, song);
    }
    song.album ??= more.album ?? null;
    song.genre ??= more.genre ?? null;
    song.plays += more.plays ?? 0;
    song.skips += more.skips ?? 0;
    song.listenedMs += Math.round(more.listenedMs ?? 0);
    song.loved ||= more.loved ?? false;
    if (more.lastPlayed && (!song.lastPlayed || more.lastPlayed > song.lastPlayed)) song.lastPlayed = more.lastPlayed;
  }
  result(service: Service): ImportResult {
    return { service, tracks: [...this.songs.values()].sort((a, b) => b.plays - a.plays).slice(0, MAX_TRACKS) };
  }
}

export function readApple(root: unknown): ImportResult {
  if (!isObj(root) || !isObj(root.Tracks)) throw new ImportError("There are no songs in that file. In the Music app, use File → Library → Export Library.");
  const tally = new Tally();
  for (const t of Object.values(root.Tracks)) {
    if (!isObj(t) || t.Podcast === true || t.Movie === true || t["TV Show"] === true || t["Music Video"] === true) continue;
    if (/video|podcast|book/i.test(str(t.Kind) ?? "")) continue;
    const plays = Math.round(num(t["Play Count"]));
    tally.add(str(t.Name), str(t.Artist) ?? str(t["Album Artist"]), {
      album: str(t.Album), genre: str(t.Genre), plays, skips: Math.round(num(t["Skip Count"])),
      // Apple keeps no listening time, so it's plays x song length.
      listenedMs: plays * num(t["Total Time"]), loved: t.Loved === true || t.Favorited === true, lastPlayed: day(t["Play Date UTC"]),
    });
  }
  return tally.result("apple");
}

export function readSpotify(files: unknown[]): ImportResult | null {
  const tally = new Tally();
  const seen = new Set<string>();
  let recognised = false;
  // Spotify lists every stream. Like its own charts, 30 seconds or more is
  // a play. Anything shorter counts as a skip.
  const stream = (title: string | null, artist: string | null, album: string | null, ms: number, when: unknown) => {
    if (!title || !artist || !ms) return;
    // The one-year and lifetime histories overlap: count each stream once.
    const id = `${String(when).replace("T", " ").slice(0, 16)}|${artistKey(artist)}|${titleKey(title)}|${Math.round(ms / 1000)}`;
    if (seen.has(id)) return;
    seen.add(id);
    const played = ms >= 30_000;
    tally.add(title, artist, { album, plays: played ? 1 : 0, skips: played ? 0 : 1, listenedMs: ms, lastPlayed: played ? day(when) : null });
  };
  for (const data of files) {
    if (Array.isArray(data)) {
      for (const r of data) {
        if (!isObj(r)) continue;
        if ("ms_played" in r) {
          recognised = true;
          stream(str(r.master_metadata_track_name), str(r.master_metadata_album_artist_name),
            str(r.master_metadata_album_album_name), num(r.ms_played), r.ts);
        } else if ("msPlayed" in r) {
          recognised = true;
          stream(str(r.trackName), str(r.artistName), null, num(r.msPlayed), r.endTime);
        }
      }
    } else if (isObj(data) && Array.isArray(data.tracks)) {
      recognised = true;
      for (const t of data.tracks) if (isObj(t)) tally.add(str(t.track), str(t.artist), { album: str(t.album), loved: true });
    } else if (isObj(data) && Array.isArray(data.playlists)) {
      recognised = true;
      for (const p of data.playlists) {
        if (!isObj(p) || !Array.isArray(p.items)) continue;
        for (const item of p.items) {
          const t = isObj(item) ? item.track : null;
          if (isObj(t)) tally.add(str(t.trackName), str(t.artistName), { album: str(t.albumName) });
        }
      }
    }
  }
  return recognised ? tally.result("spotify") : null;
}

async function parseLibrary(file: File): Promise<unknown> {
  const parser = new PlistStream();
  const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return parser.end();
      parser.write(value);
    }
  } catch (e) {
    if (e instanceof PlistError) throw new ImportError(`${file.name} can't be read: ${e.message}. Try exporting it again.`);
    throw e;
  }
}

// Only the files that hold music. The rest of a Spotify download (payments,
// searches, address) is never even unpacked.
const MUSIC_FILE = /(^|\/)(Streaming_?History_?(Audio|music)?[^/]*|YourLibrary|Playlist[^/]*)\.json$/i;

async function unpack(file: File): Promise<string[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    // Sync on purpose: this already runs in a worker, and fflate's async version
    // starts blob: workers for big files, which the site's CSP blocks.
    return Object.values(unzipSync(bytes, { filter: (f) => MUSIC_FILE.test(f.name) })).map((u) => strFromU8(u));
  } catch {
    throw new ImportError("That ZIP can't be opened. Try downloading it again.");
  }
}

export async function readFiles(files: File[]): Promise<ImportResult> {
  const xml = files.find((f) => /\.xml$/i.test(f.name));
  if (xml) return readApple(await parseLibrary(xml));
  const texts: string[] = [];
  for (const f of files) {
    if (/\.zip$/i.test(f.name)) texts.push(...await unpack(f));
    else if (/\.json$/i.test(f.name)) texts.push(await f.text());
  }
  const parsed = texts.flatMap((t) => { try { return [JSON.parse(t) as unknown]; } catch { return []; } });
  const result = readSpotify(parsed);
  if (!result?.tracks.length) throw new ImportError("No music found. Choose Apple Music's Library.xml, or the ZIP Spotify emailed you.");
  return result;
}

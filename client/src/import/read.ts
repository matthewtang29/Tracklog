// Turns an Apple Music Library.xml or a Spotify data download into a list of
// songs with play counts. Runs in the visitor's browser: only the top songs
// are ever sent, never the file.
import { strFromU8, unzip } from "fflate";
import { artistKey, titleKey } from "../../../shared/normalize.ts";
import { MAX_TRACKS, type Service, type TrackInput } from "../../../shared/types.ts";
import { PlistError, PlistStream } from "./plist.ts";

export class ImportError extends Error {}
export interface ImportResult { service: Service; tracks: TrackInput[]; songs: number }

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

class Tally {
  private songs = new Map<string, TrackInput>();
  add(title: string | null, artist: string | null, album: string | null, plays: number): void {
    if (!title || !artist) return;
    const key = `${artistKey(artist)}|${titleKey(title)}`;
    const song = this.songs.get(key);
    if (!song) this.songs.set(key, { title, artist, album, plays });
    else { song.plays += plays; song.album ??= album; }
  }
  result(service: Service): ImportResult {
    const top = [...this.songs.values()].sort((a, b) => b.plays - a.plays).slice(0, MAX_TRACKS)
      .map((t) => ({ ...t, plays: Math.min(1_000_000, Math.max(1, Math.round(t.plays))) }));
    return { service, tracks: top, songs: this.songs.size };
  }
}

/** Being loved or saved counts like this many extra plays. */
const LOVED = 5;

export function readApple(root: unknown): ImportResult {
  if (!isObj(root) || !isObj(root.Tracks)) throw new ImportError("There are no songs in that file. In the Music app, use File → Library → Export Library.");
  const tally = new Tally();
  for (const t of Object.values(root.Tracks)) {
    if (!isObj(t) || t.Podcast === true || t.Movie === true || t["TV Show"] === true || t["Music Video"] === true) continue;
    if (/video|podcast|book/i.test(str(t.Kind) ?? "")) continue;
    tally.add(str(t.Name), str(t.Artist) ?? str(t["Album Artist"]), str(t.Album),
      num(t["Play Count"]) + (t.Loved === true || t.Favorited === true ? LOVED : 0));
  }
  return tally.result("apple");
}

export function readSpotify(files: unknown[]): ImportResult | null {
  const tally = new Tally();
  const seen = new Set<string>();
  let recognised = false;
  // Spotify lists every stream. Like its own charts, 30 seconds or more is a play.
  const stream = (title: string | null, artist: string | null, album: string | null, ms: number, when: unknown) => {
    if (!title || !artist || ms < 30_000) return;
    // The one-year and lifetime histories overlap: count each stream once.
    const id = `${String(when).replace("T", " ").slice(0, 16)}|${artistKey(artist)}|${titleKey(title)}|${Math.round(ms / 1000)}`;
    if (seen.has(id)) return;
    seen.add(id);
    tally.add(title, artist, album, 1);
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
      for (const t of data.tracks) if (isObj(t)) tally.add(str(t.track), str(t.artist), str(t.album), LOVED);
    } else if (isObj(data) && Array.isArray(data.playlists)) {
      recognised = true;
      for (const p of data.playlists) {
        if (!isObj(p) || !Array.isArray(p.items)) continue;
        for (const item of p.items) {
          const t = isObj(item) ? item.track : null;
          if (isObj(t)) tally.add(str(t.trackName), str(t.artistName), str(t.albumName), 1);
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

const unpack = async (file: File): Promise<string[]> => {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return new Promise((resolve, reject) => unzip(bytes, { filter: (f) => MUSIC_FILE.test(f.name) }, (err, out) =>
    err ? reject(new ImportError("That ZIP can't be opened. Try downloading it again.")) : resolve(Object.values(out).map((u) => strFromU8(u)))));
};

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

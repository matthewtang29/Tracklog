import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { albumKey, artistKey, titleKey } from "../shared/normalize.ts";
import type { Album, Blend, DressInput, JoinInput, MatchKind, Person, PersonAnalysis, PlaylistTrack, PondPage, PondPair, SeatTicket, Together, TrackInput } from "../shared/types.ts";
import type { Catalog, CatalogAlbum } from "./catalog.ts";
import { SQL, type Db, type Queryable } from "./db.ts";

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const notFound = () => new ApiError(404, "not_found", "That blend doesn't exist. It may have been removed.");

// No 0/o or 1/l/i, so a code can be read out loud.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const newCode = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Adds match keys and merges versions of the same song. */
export function prepareTracks(tracks: TrackInput[]) {
  const byKey = new Map<string, ReturnType<typeof withKeys>>();
  for (const t of tracks) {
    const row = withKeys(t);
    const key = `${row.artistKey}|${row.titleKey}`;
    const seen = byKey.get(key);
    if (!seen) { byKey.set(key, row); continue; }
    seen.plays += row.plays;
    seen.skips += row.skips;
    seen.listenedMs += row.listenedMs;
    seen.loved ||= row.loved;
    seen.genre ??= row.genre;
    if (row.lastPlayed && (!seen.lastPlayed || row.lastPlayed > seen.lastPlayed)) seen.lastPlayed = row.lastPlayed;
    if (!seen.album) { seen.album = row.album; seen.albumKey = row.albumKey; }
  }
  return [...byKey.values()];
}
const withKeys = (t: TrackInput) => ({
  ...t, artistKey: artistKey(t.artist), titleKey: titleKey(t.title), albumKey: t.album ? albumKey(t.album) : null,
});

async function seatPerson(q: Queryable, blendId: number, seat: 1 | 2, input: JoinInput): Promise<string> {
  const tracks = prepareTracks(input.tracks);
  if (tracks.length < 5) throw new ApiError(400, "invalid", "That library has fewer than 5 different songs.");
  const token = randomBytes(24).toString("base64url");
  const [row] = await q.query<{ id: number }>(
    `INSERT INTO participants (blend_id, seat, name, service, duck, show_in_pond, token_hash)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7) RETURNING id`,
    [blendId, seat, input.name, input.service, JSON.stringify(input.duck), input.showInPond, hash(token)]);
  await q.query(SQL.saveTracks, [row!.id, JSON.stringify(tracks)]);
  return token;
}

type Results = { day: string; playlist: PlaylistTrack[]; analysis: [PersonAnalysis, PersonAnalysis]; together: Together };
/** Moves songs so the same artist never plays twice in a row, keeping whose turn it is. */
export function spaceArtists(tracks: PlaylistTrack[]): PlaylistTrack[] {
  const list = [...tracks];
  for (let i = 1; i < list.length; i++) {
    const last = list[i - 1]!.artist;
    if (list[i]!.artist !== last) continue;
    const swap = list.findIndex((t, j) => j > i && t.from === list[i]!.from && t.artist !== last);
    if (swap > 0) [list[i], list[swap]] = [list[swap]!, list[i]!];
  }
  return list;
}

interface BlendRow {
  id: number; code: string; status: "waiting" | "complete"; score: number; matchKind: MatchKind; albumId: number | null;
  artDue: boolean; verified: boolean; album: Album | null; people: Person[]; public: boolean; results: Results | null;
}

export function blendService(db: Db, catalog: Catalog) {
  /** Finds the album in Apple's catalogue. If that fails the blend still works; it's retried on a later visit. */
  async function verifyAlbum(blend: BlendRow): Promise<void> {
    // Claiming the check first means two visitors never look up the same album at once.
    const claimed = await db.query(
      `UPDATE blends SET art_checked_at = now()
       WHERE id = $1 AND (art_checked_at IS NULL OR art_checked_at < now() - interval '1 minute') RETURNING id`, [blend.id]);
    if (!claimed.length) return;
    let found: CatalogAlbum | null = null;
    try {
      if (blend.album) {
        const [song] = await db.query<{ title: string }>(
          `SELECT t.title FROM listening l JOIN tracks t ON t.id = l.track_id
           WHERE l.blend_id = $1 AND l.album_id = $2 ORDER BY l.share DESC, t.id LIMIT 1`, [blend.id, blend.albumId]);
        found = await catalog.findAlbum(blend.album.title, blend.album.artist, song?.title ?? null);
      } else {
        const [song] = await db.query<{ title: string; artist: string }>(SQL.topSharedSong, [blend.id]);
        if (song) found = await catalog.findAlbumOfSong(song.title, song.artist);
      }
    } catch (e) {
      console.warn("Album lookup failed:", (e as Error).message);
    }
    if (!found) return;
    const album = found;
    await db.tx(async (q) => {
      let id = blend.albumId;
      if (!id) {
        const [row] = await q.query<{ id: number }>(
          `INSERT INTO albums (artist_id, album_key, title, artist_name)
           SELECT id, $2, $3, $4 FROM artists WHERE artist_key = $1
           ON CONFLICT (artist_id, album_key) DO UPDATE SET album_key = excluded.album_key RETURNING id`,
          [artistKey(album.artist), albumKey(album.title), album.title, album.artist]);
        if (!row) return;
        id = row.id;
        await q.query("UPDATE blends SET album_id = $2 WHERE id = $1", [blend.id, id]);
      }
      await q.query("UPDATE albums SET title = $2, artist_name = $3, artwork_url = $4, url = $5, verified = true WHERE id = $1",
        [id, album.title, album.artist, album.artworkUrl, album.url]);
    });
  }

  const load = async (code: string) => (await db.query<BlendRow>(SQL.blend, [code]))[0];

  const today = () => new Date().toISOString().slice(0, 10);
  const mix = async (id: number, day: string) => spaceArtists(await db.query<PlaylistTrack>(SQL.playlist, [id, day]));

  /** The numbers never change, but the playlist is redrawn each day, like Spotify's Blend. */
  async function results(row: BlendRow): Promise<Results> {
    const day = today();
    if (row.results?.day === day) return row.results;
    const fresh = { ...(row.results ?? await analyze(row.id)), day, playlist: await mix(row.id, day) };
    await db.query("UPDATE blends SET results = $2::jsonb WHERE id = $1", [row.id, JSON.stringify(fresh)]);
    return fresh;
  }

  /** Every number on the result page, worked out in SQL from both full libraries. */
  async function analyze(id: number): Promise<Omit<Results, "day" | "playlist">> {
    type Seated<T> = T & { seat: 1 | 2 };
    const run = <T>(sql: string) => db.query<T>(sql, [id]);
    const [totals, topArtists, topSongs, topAlbums, genres, forgotten, skipped, discover, [counts], artists, songs] = await Promise.all([
      run<Seated<Pick<PersonAnalysis, "songs" | "artists" | "albums" | "plays" | "skips" | "hours" | "loved" | "unplayed">>>(SQL.totals),
      run<Seated<PersonAnalysis["topArtists"][number]>>(SQL.topArtists),
      run<Seated<PersonAnalysis["topSongs"][number]>>(SQL.topSongs),
      run<Seated<PersonAnalysis["topAlbums"][number]>>(SQL.topAlbums),
      run<Seated<PersonAnalysis["genres"][number]>>(SQL.genres),
      run<Seated<PersonAnalysis["forgotten"][number]>>(SQL.forgotten),
      run<Seated<PersonAnalysis["skipped"][number]>>(SQL.skipped),
      run<Seated<PersonAnalysis["discover"][number]>>(SQL.discover),
      run<Pick<Together, "songs" | "artists" | "albums">>(SQL.togetherCounts),
      run<Together["topArtists"][number]>(SQL.togetherArtists),
      run<Together["topSongs"][number]>(SQL.togetherSongs),
    ]);
    const person = (seat: 1 | 2): PersonAnalysis => {
      const own = <T>(rows: Seated<T>[]) => rows.filter((r) => r.seat === seat).map(({ seat: _, ...r }) => r as unknown as T);
      return {
        ...own(totals)[0]!, topArtists: own(topArtists), topSongs: own(topSongs), topAlbums: own(topAlbums),
        genres: own(genres), forgotten: own(forgotten), skipped: own(skipped), discover: own(discover),
      };
    };
    return { analysis: [person(1), person(2)], together: { ...counts!, topArtists: artists, topSongs: songs } };
  }

  async function get(code: string): Promise<Blend> {
    let row = await load(code);
    if (!row) throw notFound();
    if (row.status === "waiting") return { status: "waiting", code, people: [row.people[0]!] };
    if (!row.verified && row.artDue) {
      await verifyAlbum(row);
      row = await load(code);
      if (!row) throw notFound();
    }
    const { playlist, analysis, together } = await results(row);
    return {
      status: "complete", code, people: [row.people[0]!, row.people[1]!], score: row.score, matchKind: row.matchKind,
      album: row.album, inPond: row.public && row.verified, playlist, analysis, together,
    };
  }

  /** Whose secret token this is. */
  async function seatOf(code: string, token: string): Promise<{ id: number; blendId: number }> {
    const rows = await db.query<{ id: number; blendId: number; tokenHash: string }>(
      `SELECT p.id, p.blend_id AS "blendId", p.token_hash AS "tokenHash"
       FROM participants p JOIN blends b ON b.id = p.blend_id WHERE b.code = $1`, [code]);
    if (!rows.length) throw notFound();
    const given = Buffer.from(hash(token));
    const mine = rows.find((r) => timingSafeEqual(Buffer.from(r.tokenHash), given));
    if (!mine) throw new ApiError(403, "forbidden", "Only the two people in this blend can change it.");
    return mine;
  }

  return {
    get,

    create: (input: JoinInput): Promise<SeatTicket> => db.tx(async (q) => {
      const code = newCode();
      const [blend] = await q.query<{ id: number }>("INSERT INTO blends (code) VALUES ($1) RETURNING id", [code]);
      return { code, seat: 1, token: await seatPerson(q, blend!.id, 1, input) };
    }),

    async join(code: string, input: JoinInput): Promise<SeatTicket & { blend: Blend }> {
      const token = await db.tx(async (q) => {
        // Locks the blend, so if two friends open the link only the first gets the seat.
        const [blend] = await q.query<{ id: number; status: string }>(
          "SELECT id, status FROM blends WHERE code = $1 FOR UPDATE", [code]);
        if (!blend) throw notFound();
        if (blend.status !== "waiting") throw new ApiError(409, "full", "Someone has already joined this blend.");
        const token = await seatPerson(q, blend.id, 2, input);
        const [match] = await q.query<{ kind: MatchKind; albumId: number | null; score: number }>(SQL.match, [blend.id]);
        // Throwing rolls back the friend's seat, so they can try a fuller export.
        if (!match) throw new ApiError(422, "no_match", "Your two libraries don't share a single artist. If you have a fuller export, try that one.");
        await q.query(
          `UPDATE blends SET status = 'complete', completed_at = now(), match_kind = $2, album_id = $3, score = $4 WHERE id = $1`,
          [blend.id, match.kind, match.albumId, match.score]);
        return token;
      });
      return { code, seat: 2, token, blend: await get(code) };
    },

    /** Changes your own duck, and says whether you want the pair on the public pond. */
    async dress(code: string, token: string, { duck, showInPond }: DressInput): Promise<Blend> {
      const me = await seatOf(code, token);
      await db.query("UPDATE participants SET duck = $2::jsonb, show_in_pond = $3 WHERE id = $1", [me.id, JSON.stringify(duck), showInPond]);
      return get(code);
    },

    /** Either person can take the pair, and both people's songs, out for good. */
    async remove(code: string, token: string): Promise<void> {
      const me = await seatOf(code, token);
      await db.query("DELETE FROM blends WHERE id = $1", [me.blendId]);
    },

    async pond(cursor: string | null, limit = 24): Promise<PondPage> {
      const [at, id] = cursor?.split("_") ?? [null, null];
      const [rows, [count]] = await Promise.all([
        db.query<PondPair & { completedAt: string }>(SQL.pond, [at, id && Number(id), limit + 1]),
        db.query<{ total: number }>(
          `SELECT count(*)::integer AS total FROM blends b JOIN albums a ON a.id = b.album_id AND a.verified
           WHERE b.status = 'complete'
             AND NOT EXISTS (SELECT 1 FROM participants p WHERE p.blend_id = b.id AND NOT p.show_in_pond)`),
      ]);
      const page = rows.slice(0, limit);
      const last = page.at(-1);
      return {
        pairs: page.map(({ completedAt: _, ...pair }) => pair), total: count!.total,
        nextCursor: rows.length > limit && last ? `${last.completedAt}_${last.id}` : null,
      };
    },
  };
}

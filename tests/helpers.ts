import type { Catalog } from "../server/catalog.ts";
import type { JoinInput, TrackInput } from "../shared/types.ts";

const album = (title: string, artist: string) => ({
  title, artist, artworkUrl: "https://is1-ssl.mzstatic.com/a/600x600bb.jpg", url: "https://music.apple.com/us/album/1",
});
export const fakeCatalog: Catalog = {
  findAlbum: async (title, artist) => (title.startsWith("Fake") ? null : album(title, artist)),
  findAlbumOfSong: async (_title, artist) => album("Looked Up", artist),
};
export const track = (title: string, artist: string, album: string | null = null, plays = 1, more: Partial<TrackInput> = {}): TrackInput => ({
  title, artist, album, plays, genre: null, skips: 0, listenedMs: plays * 180_000, loved: false, lastPlayed: null, ...more });
/** Songs nobody else has, to pad a list to the minimum. */
export const filler = (who: string, n = 5) => Array.from({ length: n }, (_, i) => track(`${who} song ${i}`, `${who} artist ${i}`, `${who} album ${i}`));
export const person = (name: string, tracks: TrackInput[], extra: Partial<JoinInput> = {}): JoinInput => ({
  name, service: "apple", duck: { body: "sunny", head: "sunny", bill: "amber", extra: "none" }, showInPond: true, tracks, ...extra,
});

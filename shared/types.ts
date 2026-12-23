export const SERVICES = ["apple", "spotify"] as const;
export type Service = (typeof SERVICES)[number];

export const FEATHERS = {
  mallard: "#2f6b4a", sunny: "#f7c93e", cream: "#fff3d6", cocoa: "#8a5a3c", slate: "#59708a",
  rose: "#ef8fa0", plum: "#74496e", sky: "#8cc4ea", ink: "#2b2d42", clay: "#d9683f",
} as const;
export const BILLS = { amber: "#f29a2e", coral: "#ee6a50", olive: "#a9a13c", charcoal: "#4a4a52" } as const;
export const EXTRAS = ["none", "headphones", "shades", "glasses", "bowtie", "scarf", "flower", "sunhat", "beanie", "leaf"] as const;

export type Feather = keyof typeof FEATHERS;
export type Bill = keyof typeof BILLS;
export type Extra = (typeof EXTRAS)[number];
export interface DuckLook { body: Feather; head: Feather; bill: Bill; extra: Extra }

/** One song in someone's library, with everything their app recorded about it. */
export interface TrackInput {
  title: string; artist: string; album: string | null; genre: string | null;
  plays: number; skips: number; listenedMs: number; loved: boolean;
  /** YYYY-MM-DD */
  lastPlayed: string | null;
}
export const MIN_TRACKS = 5;
/** A safety limit, far above a normal library. */
export const MAX_TRACKS = 100_000;
export const MAX_NAME = 20;

export interface JoinInput {
  name: string;
  service: Service;
  duck: DuckLook;
  showInPond: boolean;
  tracks: TrackInput[];
}

export type DressInput = Pick<JoinInput, "duck" | "showInPond">;

export interface Person { name: string; service: Service; duck: DuckLook }
export interface Album { title: string; artist: string; artworkUrl: string | null; url: string | null }
export type MatchKind = "album" | "artist";

export interface PondPair {
  id: number;
  people: [Person, Person];
  score: number;
  matchKind: MatchKind;
  album: Album;
}
export interface PondPage { pairs: PondPair[]; total: number; nextCursor: string | null }

/** from: whose song it is, or null when both play it. */
export interface PlaylistTrack { title: string; artist: string; album: string | null; from: 1 | 2 | null }
export interface SongPlays { title: string; artist: string; plays: number }
export interface PersonAnalysis {
  songs: number; artists: number; albums: number; plays: number; skips: number; hours: number; loved: number; unplayed: number;
  topArtists: { name: string; plays: number }[];
  topSongs: SongPlays[];
  topAlbums: SongPlays[];
  genres: { name: string; percent: number }[];
  /** Played a lot, but not in the last six months of this person's listening. */
  forgotten: (SongPlays & { lastPlayed: string })[];
  skipped: { title: string; artist: string; skips: number }[];
  /** Artists the friend plays most that this person doesn't have at all. */
  discover: { artist: string; song: string; plays: number }[];
}
export interface Together {
  songs: number; artists: number; albums: number;
  topArtists: { name: string; plays: [number, number] }[];
  topSongs: { title: string; artist: string; plays: [number, number] }[];
}

export type Blend =
  | { status: "waiting"; code: string; people: [Person] }
  | {
      status: "complete"; code: string; people: [Person, Person]; score: number; matchKind: MatchKind;
      album: Album | null; inPond: boolean; playlist: PlaylistTrack[];
      analysis: [PersonAnalysis, PersonAnalysis]; together: Together;
    };
export interface SeatTicket { code: string; seat: 1 | 2; token: string }

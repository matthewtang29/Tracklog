export const SERVICES = ["apple", "spotify"] as const;
export type Service = (typeof SERVICES)[number];

export const FEATHERS = {
  mallard: "#2f6b4a", sunny: "#f7c93e", cream: "#fff3d6", cocoa: "#8a5a3c", slate: "#59708a",
  rose: "#ef8fa0", plum: "#74496e", sky: "#8cc4ea", ink: "#2b2d42", clay: "#d9683f",
} as const;
export const BILLS = { amber: "#f29a2e", coral: "#ee6a50", olive: "#a9a13c", charcoal: "#4a4a52" } as const;
export const EXTRAS = ["none", "headphones", "shades", "glasses", "bowtie", "scarf", "flower"] as const;

export type Feather = keyof typeof FEATHERS;
export type Bill = keyof typeof BILLS;
export type Extra = (typeof EXTRAS)[number];
export interface DuckLook { body: Feather; head: Feather; bill: Bill; extra: Extra }

export interface TrackInput { title: string; artist: string; album: string | null; plays: number }
export const MIN_TRACKS = 5;
export const MAX_TRACKS = 400;
export const MAX_NAME = 20;

export interface JoinInput {
  name: string;
  service: Service;
  duck: DuckLook;
  showInPond: boolean;
  tracks: TrackInput[];
}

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

export interface PlaylistTrack { title: string; artist: string; tier: 1 | 2 | 3; from: 1 | 2 | null }
export type Blend =
  | { status: "waiting"; code: string; people: [Person] }
  | {
      status: "complete"; code: string; people: [Person, Person]; score: number; matchKind: MatchKind;
      album: Album | null; inPond: boolean; sharedArtists: string[]; playlist: PlaylistTrack[];
    };
export interface SeatTicket { code: string; seat: 1 | 2; token: string }

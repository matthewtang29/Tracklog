import type { Album, Blend, DressInput, JoinInput, Person, PondPage, SeatTicket } from "../../shared/types.ts";

export class RequestError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try { res = await fetch(`/api${path}`, init); } catch { throw new RequestError("offline", "Can't reach the pond. Check your connection and try again."); }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok || body === null) throw new RequestError(body?.error?.code ?? "server", body?.error?.message ?? "Something went wrong. Try again.");
  return body as T;
}
/** Whole libraries are several MB of text, so they're compressed first (to about a fifth). */
const post = async (body: unknown): Promise<RequestInit> => ({
  method: "POST", headers: { "Content-Type": "application/json", "Content-Encoding": "gzip" },
  body: await new Response(new Blob([JSON.stringify(body)]).stream().pipeThrough(new CompressionStream("gzip"))).blob(),
});

export const getPond = (cursor?: string) => call<PondPage>(`/pond${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`);
export const getBlend = (code: string) => call<Blend>(`/blends/${encodeURIComponent(code)}`);
export const createBlend = async (input: JoinInput) => call<SeatTicket>("/blends", await post(input));
export const joinBlend = async (code: string, input: JoinInput) => call<SeatTicket & { blend: Blend }>(`/blends/${encodeURIComponent(code)}/join`, await post(input));
export const removeBlend = (code: string, token: string) =>
  call<void>(`/blends/${encodeURIComponent(code)}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });

export const dressDuck = (code: string, token: string, input: DressInput) => call<Blend>(`/blends/${encodeURIComponent(code)}/duck`, {
  method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(input),
});

// There are no accounts: this browser remembers which blends it belongs to.
const KEY = "pondmates-seats";
export type Seats = Record<string, { seat: 1 | 2; token: string }>;
export function mySeats(): Seats {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Seats; } catch { return {}; }
}
const store = (seats: Seats) => { try { localStorage.setItem(KEY, JSON.stringify(seats)); } catch { /* storage blocked */ } };
export const saveSeat = ({ code, seat, token }: SeatTicket) => store({ ...mySeats(), [code]: { seat, token } });
export const forgetSeat = (code: string) => { const { [code]: _, ...rest } = mySeats(); store(rest); };

/** The pairs this browser put on the water, so they can be picked out from everyone else's. */
export interface MyPair { people: [Person, Person]; album: Album | null; score: number; matchKind: "album" | "artist"; waitingFor: string | null }
const PAIRS = "pondmates-pairs";
export function myPairs(): (MyPair & { code: string })[] {
  const seats = mySeats();
  try { return Object.entries(JSON.parse(localStorage.getItem(PAIRS) ?? "{}") as Record<string, MyPair>).filter(([code]) => seats[code]).map(([code, p]) => ({ ...p, code })); } catch { return []; }
}
export function savePair(code: string, pair: MyPair | null) {
  const { [code]: _, ...rest } = Object.fromEntries(myPairs().map(({ code: c, ...p }) => [c, p]));
  try { localStorage.setItem(PAIRS, JSON.stringify(pair ? { ...rest, [code]: pair } : rest)); } catch { /* storage blocked */ }
}

import type { Blend, JoinInput, PondPage, SeatTicket } from "../../shared/types.ts";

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

// There are no accounts: this browser remembers which blends it belongs to.
const KEY = "pondmates-seats";
export type Seats = Record<string, { seat: 1 | 2; token: string }>;
export function mySeats(): Seats {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Seats; } catch { return {}; }
}
const store = (seats: Seats) => { try { localStorage.setItem(KEY, JSON.stringify(seats)); } catch { /* storage blocked */ } };
export const saveSeat = ({ code, seat, token }: SeatTicket) => store({ ...mySeats(), [code]: { seat, token } });
export const forgetSeat = (code: string) => { const { [code]: _, ...rest } = mySeats(); store(rest); };

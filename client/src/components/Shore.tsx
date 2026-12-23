import type { ReactNode } from "react";

/** The hand-cut waterline between pond and sand: foam, wet sand, dry sand. */
export function Edge({ side }: { side: "top" | "bottom" }) {
  return (
    <svg className={`edge ${side}`} viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
      <path className="foam" d="M0 34C70 12 128 20 204 36S352 62 430 40 566 6 668 18s150 40 246 34S1068 8 1170 14s178 38 270 14V90H0Z" />
      <path className="wet" d="M0 48C82 26 132 34 210 50S356 74 436 54 574 20 672 32s148 40 244 34S1072 24 1172 30s180 34 268 14V90H0Z" />
      <path className="dry" d="M0 66C90 46 140 54 214 68S360 88 440 72 580 40 676 52s146 36 242 30S1076 44 1174 50s182 30 266 14V90H0Z" />
    </svg>
  );
}
/** A stretch of beach. Everything on it is ordinary page content. */
export function Shore({ children, id, last = false }: { children: ReactNode; id?: string; last?: boolean }) {
  return <section className={last ? "shore last" : "shore"} id={id}><Edge side="top" /><div className="ground">{children}</div>{!last && <Edge side="bottom" />}</section>;
}

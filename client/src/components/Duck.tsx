import { BILLS, FEATHERS, type DuckLook } from "../../../shared/types.ts";

const INK = "#1d3438";

function Extra({ kind }: { kind: DuckLook["extra"] }) {
  switch (kind) {
    case "headphones": return (<g><path d="M131 52C125 36 127 24 135 17" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="131" cy="54" rx="10" ry="13" fill="#ee6a50" /><ellipse cx="131" cy="54" rx="4.5" ry="7" fill="#ffd9c9" /></g>);
    case "shades": return (<g fill={INK}><path d="M110 40l30-3v5l-29 3Z" /><path d="M137 35h27c1 12-4 19-13 19s-14-7-14-19Z" /><path d="M142 39h8l-5 8c-2-2-3-5-3-8Z" fill="#fff" opacity=".35" /></g>);
    case "glasses": return (<g fill="none" stroke={INK} strokeWidth="3.5"><circle cx="149" cy="44" r="12" fill="#fff" fillOpacity=".3" /><path d="M137 42l-26-2" /></g>);
    case "bowtie": return (<g fill="#d8334a"><path d="M146 88l-17-11v23Z" /><path d="M146 88l17-11v23Z" /><circle cx="146" cy="88" r="5.5" fill="#a51f35" /></g>);
    case "scarf": return (<g fill="#d8334a"><path d="M120 100h15l-3 34h-17Z" fill="#b52840" /><path d="M110 76c16 9 40 9 57 0 4 6 4 12 1 17-18 9-42 9-59 0-3-6-2-12 1-17Z" /><path d="M126 82l-2 14M142 84v14M157 81l2 13" stroke="#ffd9c9" strokeWidth="4" /></g>);
    case "flower": return (<g transform="translate(118 32)" fill="#fff"><circle cy="-9" r="7" /><circle cx="8.5" cy="-3" r="7" /><circle cx="5" cy="7" r="7" /><circle cx="-5" cy="7" r="7" /><circle cx="-8.5" cy="-3" r="7" /><circle r="5.5" fill="#f29a2e" /></g>);
    default: return null;
  }
}

/** One duck facing right, in a 200 × 170 box. Its head top is at y = 19. */
export function DuckArt({ look }: { look: DuckLook }) {
  const body = FEATHERS[look.body];
  const head = FEATHERS[look.head];
  return (
    <g>
      <path d="M18 80c8 10 22 13 36 9 18-6 38-2 54 2 4-8 6-15 6-25h48c2 18 10 30 8 48-2 24-30 36-70 36-48 0-76-24-82-70Z" fill={body} />
      <path d="M28 118c14 21 40 32 72 32s60-10 68-29c-20 14-44 17-70 16-28 0-52-6-70-19Z" fill="#000" opacity=".1" />
      <path d="M46 108c16-14 52-14 68 2-4 20-22 26-38 24-10-1-24-10-30-26Z" fill="#000" opacity=".14" />
      <path d="M58 112c14-7 32-6 44 2M68 122c9-3 18-3 26 1" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" />
      <path d="M107 50a31 31 0 1 1 62 0c0 12-5 20-7 28-14 8-34 8-48 0-2-8-7-16-7-28Z" fill={head} />
      {look.head !== look.body && <path d="M113 75c14 8 35 8 50 0l2 7c-16 9-38 9-54 0Z" fill="#fff" />}
      <path d="M164 44c12-2 26 5 31 11-8 7-22 9-33 7Z" fill={BILLS[look.bill]} />
      <path d="M165 55c9 2 20 2 29 0" fill="none" stroke="#000" strokeOpacity=".25" strokeWidth="2.5" />
      <circle cx="149" cy="44" r="5.5" fill={INK} stroke="#fff" strokeWidth={look.head === "ink" ? 2 : 0} /><circle cx="151" cy="42" r="1.8" fill="#fff" />
      <Extra kind={look.extra} />
    </g>
  );
}

export function Duck({ look, label, flip }: { look: DuckLook; label: string; flip?: boolean }) {
  return (
    <svg className="duck" viewBox="0 0 200 170" role="img" aria-label={label}>
      <g className="bob">{flip ? <g transform="translate(200 0) scale(-1 1)"><DuckArt look={look} /></g> : <DuckArt look={look} />}</g>
      <Water cx={98} rx={88} y={146} />
    </svg>
  );
}

/** The waterline: hides the duck's underside and draws ripples. */
export function Water({ cx, rx, y }: { cx: number; rx: number; y: number }) {
  return (
    <g>
      <path className="waterline" d={`M${cx - rx} ${y}q${rx / 4}-9 ${rx / 2} 0t${rx / 2} 0t${rx / 2} 0t${rx / 2} 0v30h${-2 * rx}Z`} />
      <path className="ripple" d={`M${cx - rx} ${y}q${rx / 4}-9 ${rx / 2} 0t${rx / 2} 0t${rx / 2} 0t${rx / 2} 0`} />
      <path className="ripple faint" d={`M${cx - rx * 0.6} ${y + 12}q${rx * 0.15}-6 ${rx * 0.3} 0t${rx * 0.3} 0t${rx * 0.3} 0t${rx * 0.3} 0`} />
    </g>
  );
}

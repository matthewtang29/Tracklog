import { BILLS, FEATHERS, type DuckLook } from "../../../shared/types.ts";

const INK = "#17293f";
const outline = { stroke: INK, strokeOpacity: 0.6, strokeWidth: 1.8, strokeLinejoin: "round" } as const;

/** What a duck wears, seen from above. The head is a circle of 20 around (0, -50) and the bill points up. */
function Extra({ kind }: { kind: DuckLook["extra"] }) {
  switch (kind) {
    case "headphones": return (<g><path d="M-19-47C-14-56 14-56 19-47" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M-26-57c6-3 9 1 9 9s-3 13-8 11c-5-3-6-17-1-20ZM26-57c-6-3-9 1-9 9s3 13 8 11c5-3 6-17 1-20Z" fill="#e4573d" {...outline} /></g>);
    case "shades": return (<g><path d="M-18-59c5-4 11-4 17-1h2c6-3 12-3 17 1l-2 7c-5 3-11 2-14-4h-4c-3 6-9 7-14 4Z" fill={INK} /><path d="M-17-55l-2 13M17-55l2 13" stroke={INK} strokeWidth="2.6" strokeLinecap="round" /><path d="M-13-59l5 0M6-59l5 0" stroke="#fff" strokeOpacity=".6" strokeWidth="1.6" strokeLinecap="round" /></g>);
    case "glasses": return (<g fill="#fff" fillOpacity=".55" stroke={INK} strokeWidth="2.6"><circle cx="-10" cy="-58" r="7.5" /><circle cx="10" cy="-58" r="7.5" /><path d="M-3-59q3-2 6 0M-17-56l-2 12M17-56l2 12" fill="none" strokeLinecap="round" /></g>);
    case "bowtie": return (<g transform="translate(0 -31)" fill="#cf2f47" {...outline}><path d="M0 0C-8-10-19-11-21-7c-2 5-1 11 1 14 4 3 14 0 20-7Z" /><path d="M0 0C8-10 19-11 21-7c2 5 1 11-1 14-4 3-14 0-20-7Z" /><circle r="4.6" /></g>);
    case "scarf": return (<g fill="#cf2f47" {...outline}><path d="M11-33c8 8 12 22 9 40l-11-2C11-8 8-20 2-28Z" /><path d="M-21-42c-2 8 6 17 21 17s23-9 21-17c-5 7-12 9-21 9s-16-2-21-9Z" /><path d="M-13-32l-2 5M0-32v6M13-32l3 5M10-2l11 2" stroke="#ffdccf" strokeOpacity="1" strokeWidth="2.6" /></g>);
    case "flower": return (<g fill="#fff" {...outline} strokeWidth="1.2">{[[-10, -44], [9, -42], [1, -57]].map(([x, y], i) => (
      <g key={i} transform={`translate(${x} ${y}) rotate(${i * 25}) scale(${i === 2 ? 0.95 : 0.8})`}>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cy="-6.5" rx="4.2" ry="6" transform={`rotate(${a})`} />)}<circle r="3.8" fill="#f2a32e" /></g>))}</g>);
    case "sunhat": return (<g><path d="M-29-49c0-17 13-29 30-29 16 0 28 13 28 28 0 17-13 29-29 29-17 0-29-12-29-28Z" fill="#edc878" {...outline} /><path d="M-22-49c0-13 9-22 22-22M22-50c0 13-9 21-21 22" fill="none" stroke="#a9772c" strokeWidth="1.5" strokeOpacity=".7" strokeLinecap="round" />
      <circle cy="-50" r="14" fill="#cf5a3f" /><circle cy="-50" r="11" fill="#f4d692" /><path d="M-6-52q6-5 12 0M-5-46q5 4 10 0" fill="none" stroke="#a9772c" strokeOpacity=".6" strokeWidth="1.4" /></g>);
    case "beanie": return (<g><path d="M-21-48c0-14 9-22 21-22s21 9 21 21-8 21-21 21-21-8-21-20Z" fill="#3e7d6b" {...outline} /><path d="M0-67v35M-12-64c-4 9-4 20 0 29M12-64c4 9 4 20 0 29" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="2" /><circle cy="-49" r="7.5" fill="#fff3d6" {...outline} /></g>);
    case "leaf": return (<g><path d="M0-50L-6-72C-20-69-26-58-24-46c3 13 14 20 26 18 13-2 23-12 22-24C23-65 14-72 5-72Z" fill="#4f8f4a" {...outline} /><path d="M0-50L-17-58M0-50l-15 12M0-50l3 18M0-50l18 4M0-50L15-62" stroke="#cfe6a8" strokeOpacity=".75" strokeWidth="1.5" strokeLinecap="round" /></g>);
    default: return null;
  }
}

/** One duck from straight above, swimming up. Its body is centred on (0, 0). */
export function DuckArt({ look }: { look: DuckLook }) {
  const body = FEATHERS[look.body];
  const head = FEATHERS[look.head];
  return (
    <g>
      {[-1, 1].map((side) => <g key={side} transform={`translate(${side * 25} 26) scale(${side} 1)`}><path className={side < 0 ? "foot" : "foot other"} d="M-4-5C4-8 9-4 17 1l-3 4 3 5-6 0-3 5C1 13-4 8-6 3Z" fill="#ee8a2b" {...outline} /></g>)}
      <path d="M-10-64C-12-75-8-85 0-85s12 10 10 21Z" fill={BILLS[look.bill]} {...outline} /><path d="M-3-78l0 2.5M3-78l0 2.5" stroke={INK} strokeOpacity=".6" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M1-41C21-40 34-19 33 5 32 27 20 41 9 50L1 63-8 51C-21 41-33 27-33 4-33-19-19-41 1-41Z" fill={body} {...outline} />
      <path d="M-14-30C-28-19-31 0-27 17M-21-2c-1 8 0 15 3 21" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="4" strokeLinecap="round" />
      <path d="M31-3C35 24 20 40 9 50L1 63-4 54C14 44 27 24 31-3Z" fill={INK} opacity=".16" />
      <path d="M-6-18C-22-22-32-4-28 14c3 15 13 25 22 31C-2 28 0 4-6-18ZM8-18C24-22 33-4 29 14 26 29 17 39 8 45 4 28 2 4 8-18Z" fill={INK} opacity=".09" />
      <path d="M-8 45C-18 38-26 28-28 14M9 45c10-7 18-17 20-31M-13 28c3 5 5 8 8 10M-19 17c3 6 6 9 9 12M14 28c-3 5-5 8-7 10M20 17c-3 6-6 9-9 12M0 50v8" fill="none" stroke={INK} strokeOpacity=".5" strokeWidth="1.7" strokeLinecap="round" />
      {look.head !== look.body && <path d="M-17-41c2 9 9 13 17 13s15-4 17-13Z" fill="#fff" {...outline} strokeWidth="1.3" />}
      <path d="M-20-51c0-12 9-19 20-19 12 0 21 8 20 20 0 12-9 19-20 19s-20-7-20-20Z" fill={head} {...outline} />
      <path d="M-13-55c2-5 6-8 11-9" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="3.5" strokeLinecap="round" />
      <g fill={INK} stroke="#fff" strokeWidth={look.head === "ink" ? 1.4 : 0}><circle cx="-13.5" cy="-60" r="2.7" /><circle cx="13.5" cy="-60" r="2.7" /></g>
      <Extra kind={look.extra} />
    </g>
  );
}

export function Duck({ look, label }: { look: DuckLook; label: string }) {
  return <svg className="duck" viewBox="-50 -92 100 160" role="img" aria-label={label}><DuckArt look={look} /></svg>;
}

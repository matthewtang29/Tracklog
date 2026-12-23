import { useId } from "react";
import type { Album, Person } from "../../../shared/types.ts";
import { DuckArt } from "./Duck.tsx";

export const pairLabel = (people: [Person, Person], album: Album | null) =>
  `${people[0].name}'s duck and ${people[1].name}'s duck carrying ${album ? `${album.title} by ${album.artist}` : "a record"}`;

/** Two ducks side by side from above, swimming up, with a record across their backs. The art is centred on (0, 0). */
export function PairArt({ people, album, small = false }: { people: [Person, Person]; album: Album | null; small?: boolean }) {
  const id = useId();
  const cover = album?.artworkUrl && (small ? album.artworkUrl.replace("/600x600bb.", "/240x240bb.") : album.artworkUrl);
  return (
    <>
      <g transform="translate(-35 0) rotate(3)"><DuckArt look={people[0].duck} /></g>
      <g transform="translate(35 0) rotate(-3)"><DuckArt look={people[1].duck} /></g>
      <g transform="rotate(-4)">
        <g className="disc"><circle cx="0" cy="33" r="33" fill="#15171c" />
          {[29, 24.5, 20].map((r) => <circle key={r} cx="0" cy="33" r={r} fill="none" stroke="#454a55" strokeWidth=".8" />)}
          <path d="M0 33l-12 31a33 33 0 0 0 12 2ZM0 33L12 2A33 33 0 0 0 0 0Z" fill="#fff" opacity=".2" /></g>
        <path d="M-34-25h74v76h-74Z" fill="#17293f" opacity=".28" />
        <defs><clipPath id={id}><rect x="-37" y="-28" width="74" height="74" rx="1.5" /></clipPath></defs>
        <g clipPath={`url(#${id})`}>
          <rect x="-37" y="-28" width="74" height="74" fill="#f6e7c1" /><circle cy="4" r="22" fill="#e4573d" /><path d="M-37 14q9-7 18 0t19 0 19 0 18 0v32h-74Z" fill="#2c6fae" />
          {cover && <image href={cover} x="-37" y="-28" width="74" height="74" preserveAspectRatio="xMidYMid slice" />}
        </g>
        <rect x="-37" y="-28" width="74" height="74" rx="1.5" fill="none" stroke="#17293f" strokeOpacity=".55" strokeWidth="1.5" />
      </g>
    </>
  );
}

/** The pair on its own, for pages and the share picture. */
export function DuckPair({ people, album }: { people: [Person, Person]; album: Album | null }) {
  return <svg className="pair-art" viewBox="-86 -92 172 166" role="img" aria-label={pairLabel(people, album)}><PairArt people={people} album={album} /></svg>;
}

import { useId } from "react";
import type { Album, Person } from "../../../shared/types.ts";
import { DuckArt, Water } from "./Duck.tsx";

/** Two ducks, bill to bill, carrying a record on their heads. */
export function DuckPair({ people, album, spin = false }: { people: [Person, Person]; album: Album | null; spin?: boolean }) {
  const id = useId();
  const label = `${people[0].name}'s duck and ${people[1].name}'s duck carrying ${album ? `${album.title} by ${album.artist}` : "a record"}`;
  return (
    <svg className="pair-art" viewBox="0 0 400 322" role="img" aria-label={label}>
      <defs><clipPath id={id}><rect x="122" y="16" width="154" height="154" rx="3" /></clipPath></defs>
      <g className="bob">
        <g className={spin ? "disc spin" : "disc"}>
          <circle cx="256" cy="93" r="70" fill="#17191d" />
          {[62, 54, 46, 38].map((r) => <circle key={r} cx="256" cy="93" r={r} fill="none" stroke="#3a3e46" />)}
          <path d="M256 93L300 40A69 69 0 0 1 318 63ZM256 93L212 146A69 69 0 0 1 194 123Z" fill="#fff" opacity=".13" />
          <circle cx="256" cy="93" r="24" fill="#ee6a50" /><circle cx="256" cy="93" r="4" fill="#fff6e0" />
        </g>
        <rect x="122" y="16" width="154" height="154" rx="3" fill="#fff6e0" />
        {album?.artworkUrl
          ? <image href={album.artworkUrl} x="122" y="16" width="154" height="154" clipPath={`url(#${id})`} preserveAspectRatio="xMidYMid slice" />
          : <g clipPath={`url(#${id})`}><rect x="122" y="16" width="154" height="154" fill="#f7c93e" /><circle cx="199" cy="93" r="56" fill="#ee6a50" /><path d="M122 118q19-14 38 0t39 0 39 0 38 0v52H122Z" fill="#1f6f78" /></g>}
        <rect x="122.75" y="16.75" width="152.5" height="152.5" rx="3" fill="none" stroke="#000" strokeOpacity=".22" strokeWidth="1.5" />
        <g transform="translate(0 150)"><DuckArt look={people[0].duck} /></g>
        <g transform="translate(400 150) scale(-1 1)"><DuckArt look={people[1].duck} /></g>
      </g>
      <Water cx={200} rx={190} y={296} />
    </svg>
  );
}

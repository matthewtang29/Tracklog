import type { ReactNode } from "react";
import type { Blend, PersonAnalysis } from "../../../shared/types.ts";
import { APP_NAME } from "./LibraryUpload.tsx";

type Complete = Extract<Blend, { status: "complete" }>;
const n = (v: number) => v.toLocaleString();
const month = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", year: "numeric", timeZone: "UTC" });

const TOTALS: [keyof PersonAnalysis & ("plays" | "hours" | "songs" | "artists" | "albums" | "skips" | "loved" | "unplayed"), string][] = [
  ["plays", "Plays"], ["hours", "Hours listened"], ["songs", "Songs"], ["artists", "Artists"], ["albums", "Albums"],
  ["skips", "Skips"], ["loved", "Favourites"], ["unplayed", "Never played"],
];

/** Two bars per row, one per person, each on that person's own scale. */
function Versus({ rows, names }: { rows: { key: string; title: string; sub?: string; plays: [number, number] }[]; names: [string, string] }) {
  const max = [0, 1].map((i) => Math.max(1, ...rows.map((r) => r.plays[i]!)));
  return (
    <ul className="versus">
      {rows.map((r) => (
        <li key={r.key}>
          <p><b>{r.title}</b>{r.sub && <span> {r.sub}</span>}</p>
          {([0, 1] as const).map((i) => (
            <div key={i} className={`bar p${i + 1}`}>
              <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect width={(100 * r.plays[i]) / max[i]!} height="10" /></svg>
              <span>{n(r.plays[i])}<span className="sr"> plays by {names[i]}</span></span>
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}

function List({ title, note, children }: { title: string; note?: string; children: ReactNode[] }) {
  if (!children.length) return null;
  return <section className="list"><h3>{title}</h3>{note && <p className="quiet">{note}</p>}<ol>{children}</ol></section>;
}
const Row = ({ title, sub, value }: { title: string; sub?: string; value: string }) =>
  <li><span className="what"><b>{title}</b>{sub && <span>{sub}</span>}</span><span className="value">{value}</span></li>;

function PersonColumn({ name, friend, a }: { name: string; friend: string; a: PersonAnalysis }) {
  return (
    <div>
      <h2>{name}</h2>
      <List title="Top artists">{a.topArtists.map((x) => <Row key={x.name} title={x.name} value={`${n(x.plays)} plays`} />)}</List>
      <List title="Top songs">{a.topSongs.map((x) => <Row key={x.title + x.artist} title={x.title} sub={x.artist} value={`${n(x.plays)} plays`} />)}</List>
      <List title="Top albums">{a.topAlbums.map((x) => <Row key={x.title + x.artist} title={x.title} sub={x.artist} value={`${n(x.plays)} plays`} />)}</List>
      <List title="Genres">{a.genres.map((x) => <Row key={x.name} title={x.name} value={`${x.percent}%`} />)}</List>
      <List title="Forgotten favourites" note="Played a lot, but not in six months.">{a.forgotten.map((x) => <Row key={x.title + x.artist} title={x.title} sub={x.artist} value={`last in ${month(x.lastPlayed)}`} />)}</List>
      <List title="Most skipped">{a.skipped.map((x) => <Row key={x.title + x.artist} title={x.title} sub={x.artist} value={`${n(x.skips)} skips`} />)}</List>
      <List title={`New to ${name}`} note={`Artists ${friend} plays that ${name} doesn’t have. Start with these songs.`}>{a.discover.map((x) => <Row key={x.artist} title={x.song} sub={x.artist} value={`${n(x.plays)} plays`} />)}</List>
    </div>
  );
}

export function Analysis({ blend }: { blend: Complete }) {
  const names: [string, string] = [blend.people[0].name, blend.people[1].name];
  const [a, b] = blend.analysis;
  const t = blend.together;
  const estimated = blend.people.filter((p) => p.service === "apple").map((p) => p.name);
  return (
    <>
      <section className="card">
        <table className="totals">
          <caption>Side by side</caption>
          <thead><tr><td />{blend.people.map((p, i) => <th key={i} scope="col" className={`p${i + 1}`}>{p.name}<span>{APP_NAME[p.service]}</span></th>)}</tr></thead>
          <tbody>{TOTALS.map(([key, label]) => <tr key={key}><th scope="row">{label}</th><td>{n(a[key])}</td><td>{n(b[key])}</td></tr>)}</tbody>
        </table>
        {estimated.length > 0 && <p className="quiet">Apple Music doesn’t record listening time, so hours for {estimated.join(" and ")} are plays times song length.</p>}
      </section>
      <section className="card">
        <h2>What you share</h2>
        <p className="lead">{n(t.artists)} {t.artists === 1 ? "artist" : "artists"}, {n(t.albums)} {t.albums === 1 ? "album" : "albums"} and {n(t.songs)} {t.songs === 1 ? "song" : "songs"} are in both libraries.</p>
        <p className="key"><span className="p1">{names[0]}</span><span className="p2">{names[1]}</span> Plays, each on their own scale</p>
        <div className="halves">
          <div><h3>Artists</h3><Versus names={names} rows={t.topArtists.map((x) => ({ key: x.name, title: x.name, plays: x.plays }))} /></div>
          <div><h3>Songs</h3>{t.topSongs.length ? <Versus names={names} rows={t.topSongs.map((x) => ({ key: x.title + x.artist, title: x.title, sub: x.artist, plays: x.plays }))} />
            : <p>You play the same artists, but no song in common yet.</p>}</div>
        </div>
      </section>
      <section className="card halves people">
        <PersonColumn name={names[0]} friend={names[1]} a={a} />
        <PersonColumn name={names[1]} friend={names[0]} a={b} />
      </section>
    </>
  );
}

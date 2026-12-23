import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import type { Person, PondPair } from "../../../shared/types.ts";
import { getPond, mySeats } from "../api.ts";
import { DuckPair } from "../components/DuckPair.tsx";
import { blendSamples } from "../samples.ts";

const EXAMPLE: [Person, Person] = [
  { name: "You", service: "apple", duck: { body: "cream", head: "mallard", bill: "amber", extra: "headphones" } },
  { name: "a friend", service: "spotify", duck: { body: "sunny", head: "sunny", bill: "coral", extra: "scarf" } },
];

export function PondPageView() {
  const [pairs, setPairs] = useState<PondPair[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [open, setOpen] = useState<PondPair | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const [sampling, setSampling] = useState("");
  const mine = Object.keys(mySeats());

  async function load(from?: string) {
    setBusy(true);
    setError("");
    try {
      const page = await getPond(from);
      setPairs((old) => (from ? [...old, ...page.pairs] : page.pairs));
      setTotal(page.total);
      setCursor(page.nextCursor);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function sample() {
    setSampling("Blending two sample libraries…");
    try { void navigate(`/b/${await blendSamples()}`, { state: { story: true } }); } catch (e) { setSampling((e as Error).message); }
  }
  useEffect(() => { void load(); }, []);
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);

  return (
    <main>
      <section className="hero">
        <div>
          <h1>Blend your music with a friend</h1>
          <p>You each upload your whole Apple Music or Spotify library. Every song and play gets compared, and your two ducks float off with the record you share most.</p>
          <Link className="btn" to="/new">Start a blend</Link>
          <p className="sample"><button className="link" disabled={sampling.endsWith("…")} onClick={() => void sample()}>See a sample blend first</button> <span role="status">{sampling}</span></p>
          {mine.length > 0 && <p className="mine">Your blends: {mine.map((c, i) => <Link key={c} to={`/b/${c}`}>{`#${i + 1}`}</Link>)}</p>}
        </div>
        <DuckPair people={EXAMPLE} album={null} spin />
      </section>
      <section aria-labelledby="pond-title">
        <h2 id="pond-title">{total ? `${total.toLocaleString()} ${total === 1 ? "pair" : "pairs"} on the pond` : "On the pond"}</h2>
        {error && <p className="error" role="alert">{error} <button className="link" onClick={() => void load(cursor ?? undefined)}>Try again</button></p>}
        {total === 0 && <p className="empty">It’s quiet out here. <Link to="/new">Be the first pair on the water.</Link></p>}
        <ul className="pond">
          {pairs.map((p) => (
            <li key={p.id}>
              <button onClick={() => setOpen(p)}>
                <DuckPair people={p.people} album={p.album} />
                <span className="names">{p.people[0].name} & {p.people[1].name}</span>
              </button>
            </li>
          ))}
        </ul>
        {cursor && <button className="btn plain more" disabled={busy} onClick={() => void load(cursor)}>{busy ? "Loading…" : "Show more ducks"}</button>}
      </section>
      <dialog ref={dialog} onClose={() => setOpen(null)} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }} aria-labelledby="pair-title">
        {open && (
          <div className="sheet">
            <DuckPair people={open.people} album={open.album} spin />
            <h2 id="pair-title">{open.people[0].name} & {open.people[1].name}</h2>
            <p><b className="score">{open.score}%</b> taste match</p>
            <p>{open.matchKind === "album" ? "They both play" : "They both play this artist:"} {open.album.url
              ? <a href={open.album.url} target="_blank" rel="noreferrer">{open.album.title}</a> : open.album.title} by {open.album.artist}.</p>
            <button className="btn plain" onClick={() => dialog.current?.close()}>Close</button>
          </div>
        )}
      </dialog>
    </main>
  );
}

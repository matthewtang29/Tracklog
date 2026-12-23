import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import type { PondPair } from "../../../shared/types.ts";
import { createBlend, getPond, myPairs, mySeats, saveSeat } from "../api.ts";
import { DuckPair } from "../components/DuckPair.tsx";
import { LibraryForm } from "../components/LibraryForm.tsx";
import { Pond, type Swimmer } from "../components/Pond.tsx";
import { Shore } from "../components/Shore.tsx";
import { blendSamples } from "../samples.ts";

const step = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const LETTERS = [..."Pondmates"];

export function PondPageView() {
  const [pairs, setPairs] = useState<PondPair[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Swimmer | null>(null);
  const [sampling, setSampling] = useState("");
  const cursor = useRef<string | null>(null);
  const loading = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const scene = useRef<HTMLElement>(null);
  const wordmark = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLAnchorElement>(null);
  const warp = useRef<SVGFEDisplacementMapElement>(null);
  const surfaced = useRef(0);
  const navigate = useNavigate();
  const blends = Object.keys(mySeats());

  const load = useCallback(async (from?: string) => {
    if (loading.current) return;
    loading.current = true;
    setError("");
    try {
      const page = await getPond(from);
      cursor.current = page.nextCursor;
      setPairs((old) => (from ? [...old, ...page.pairs] : page.pairs));
      setTotal(page.total);
    } catch (e) { setError((e as Error).message); } finally { loading.current = false; }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const more = useCallback(() => { if (cursor.current) void load(cursor.current); }, [load]);

  // Your own pairs swim in first. Until your friend has dressed their duck, only this browser shows them.
  const swimmers = useMemo<Swimmer[]>(() => {
    const own = myPairs();
    const key = (p: Pick<Swimmer, "people" | "album">) => `${p.people[0].name}|${p.people[1].name}|${p.album?.title}`;
    const keys = new Set(own.map(key));
    return [...own.map((p, i) => ({ ...p, id: -1 - i, mine: true })), ...pairs.filter((p) => !keys.has(key(p)))];
  }, [pairs]);

  // Scrolling lifts the wordmark up through the water.
  useEffect(() => {
    let frame = 0;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const update = () => {
      frame = 0;
      const el = scene.current;
      if (!el) return;
      const p = window.scrollY / Math.max(1, el.offsetHeight - window.innerHeight);
      const up = step(p, 0.12, 0.68);
      surfaced.current = step(p, 0.06, 0.4);
      el.style.setProperty("--up", up.toFixed(3));
      el.style.setProperty("--after", step(p, 0.6, 0.8).toFixed(3));
      el.style.setProperty("--first", (1 - step(p, 0.02, 0.16)).toFixed(3));
      el.classList.toggle("deep", !calm && up > 0 && up < 1);
      el.classList.toggle("up", p > 0.62);
      warp.current?.setAttribute("scale", ((1 - up) * 90).toFixed(1));
    };
    const ask = () => { frame ||= requestAnimationFrame(update); };
    update();
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", ask); removeEventListener("resize", ask); };
  }, []);

  async function sample() {
    setSampling("Blending two sample libraries…");
    try { void navigate(`/b/${await blendSamples()}`, { state: { story: true } }); } catch (e) { setSampling((e as Error).message); }
  }
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  const waitingFor = open?.mine ? myPairs()[-1 - open.id]?.waitingFor : null;

  return (
    <main>
      <section className="scene" ref={scene}>
        <div className="view">
          <div className="surfacing" ref={wordmark}>
            <h1 aria-label="Pondmates"><span aria-hidden="true">{LETTERS.slice(0, 4).map((c, i) => <i key={i}>{c}</i>)}</span><span aria-hidden="true">{LETTERS.slice(4).map((c, i) => <i key={i}>{c}</i>)}</span></h1>
            <div className="after">
              <p>Upload both libraries, get one playlist, then send out your ducks with the record you share.</p>
              <div className="row"><a className="btn" href="#blend">Start a blend</a>
                <button className="btn plain" disabled={sampling.endsWith("…")} onClick={() => void sample()}>{sampling || "Try a sample"}</button></div>
            </div>
          </div>
          <Pond pairs={swimmers} title={surfaced} wordmark={wordmark} words={words} onOpen={setOpen} onNeedMore={more} />
          <a className="first" href="#title" ref={words}>
            <b>Blend Apple&nbsp;Music and Spotify with a&nbsp;friend</b>
            <span>{total === null ? "Scroll to start" : total === 0 ? "Nobody’s on the pond yet. Scroll to be the first pair." : `${total.toLocaleString()} ${total === 1 ? "pair" : "pairs"} on the pond. Blend with a friend to add yours.`}</span>
            <svg viewBox="0 0 60 26" aria-hidden="true"><path d="M6 6C15 10 24 16 31 21 37 15 45 9 55 5" /></svg>
          </a>
          {error && <p className="error afloat-note" role="alert">{error} <button className="link" onClick={() => void load(cursor.current ?? undefined)}>Try again</button></p>}
          <svg className="defs" aria-hidden="true"><filter id="underwater" x="-10%" y="-30%" width="120%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".008 .021" numOctaves="2" seed="7" /><feDisplacementMap ref={warp} in="SourceGraphic" scale="90" xChannelSelector="R" yChannelSelector="G" /></filter></svg>
        </div>
        <span id="title" />
      </section>
      <Shore id="blend" last>
        <LibraryForm heading={<h2>Two libraries, one blend</h2>} submitLabel="Get my link" look={{ body: "cream", head: "mallard", bill: "amber", extra: "none" }}
          intro="Upload everything you listen to. Your friend does the same with theirs, on either app. Every song and play gets compared."
          friend={<p>Your friend’s goes here. You’ll get a link to send them.</p>}
          onSubmit={async (input) => { const seat = await createBlend(input); saveSeat(seat); void navigate(`/b/${seat.code}`); }} />
        {blends.length > 0 && <p className="mine-list">Your blends: {blends.map((c, i) => <Link key={c} to={`/b/${c}`}>{myPairs().find((p) => p.code === c)?.people.map((p) => p.name).join(" & ") ?? `Blend ${i + 1}`}</Link>)}</p>}
      </Shore>
      <dialog className="slip" ref={dialog} onClose={() => setOpen(null)} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }} aria-labelledby="pair-title">
        {open && (
          <div className="sheet">
            <div className="puddle"><DuckPair people={open.people} album={open.album} /></div>
            <h2 id="pair-title">{open.people[0].name} & {open.people[1].name}</h2>
            <p><b className="score">{open.score}%</b> taste match</p>
            {open.album && <p>{open.matchKind === "album" ? "They both play" : "They both play this artist:"} {open.album.url
              ? <a href={open.album.url} target="_blank" rel="noreferrer">{open.album.title}</a> : open.album.title} by {open.album.artist}.</p>}
            {waitingFor && <p>Only you can see this pair until {waitingFor} puts their duck on the pond too.</p>}
            <button className="btn plain" onClick={() => dialog.current?.close()}>Back to the pond</button>
          </div>
        )}
      </dialog>
    </main>
  );
}

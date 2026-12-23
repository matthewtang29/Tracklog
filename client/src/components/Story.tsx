import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Blend } from "../../../shared/types.ts";
import { download } from "../playlistFile.ts";
import { shareImage } from "../shareImage.ts";
import { Duck } from "./Duck.tsx";
import { DuckPair } from "./DuckPair.tsx";

type Complete = Extract<Blend, { status: "complete" }>;
const SECONDS = 6;

function verdict(score: number): string {
  if (score >= 80) return "You could share one pair of headphones.";
  if (score >= 55) return "Your tastes overlap a lot.";
  if (score >= 30) return "Some common ground, and plenty to swap.";
  return "Very different tastes. That’s a lot of new music for you both.";
}

/** The full-screen story shown when a blend is ready: tap through it, then share it. */
export function Story({ blend, onClose }: { blend: Complete; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState(0);
  const [note, setNote] = useState("");
  const [a, b] = blend.people;
  const { together } = blend;
  const song = together.topSongs[0];
  const artist = together.topArtists[0];

  async function share() {
    setNote("Making your picture…");
    try {
      const png = await shareImage(blend, dialog.current!.querySelector<SVGSVGElement>(".pair-art")!);
      const file = new File([png], "blend.png", { type: "image/png" });
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else download(`${a.name} and ${b.name} blend.png`, png);
      setNote("");
    } catch (e) { setNote((e as Error).name === "AbortError" ? "" : "The picture couldn’t be made. Try again."); }
  }

  const pages: ReactNode[] = [
    <><div className="two"><Duck look={a.duck} label={`${a.name}'s duck`} /><Duck look={b.duck} label={`${b.name}'s duck`} flip /></div>
      <h2>{a.name} & {b.name}, your blend is ready</h2></>,
    <><p className="huge">{blend.score}%</p><h2>Your taste match</h2><p>{verdict(blend.score)}</p></>,
    song ? <><p>The song that brings you together</p><h2 className="big">{song.title}</h2><p>{song.artist}</p>
        <p>{a.name} played it {song.plays[0].toLocaleString()} times, {b.name} {song.plays[1].toLocaleString()}.</p></>
      : <><p>The artist that brings you together</p><h2 className="big">{artist?.name}</h2></>,
    <><h2>Artists you both love</h2><ol>{together.topArtists.slice(0, 5).map((x) => <li key={x.name}>{x.name}</li>)}</ol></>,
    <><DuckPair people={blend.people} album={blend.album} spin /><h2>{a.name} & {b.name}</h2><p><b className="score">{blend.score}%</b> taste match</p>
      <div className="row"><button className="btn" onClick={() => void share()}>Share this story</button><button className="btn plain" onClick={onClose}>See your blend</button></div>
      <p role="status">{note}</p></>,
  ];
  const last = pages.length - 1;
  const go = (to: number) => setPage(Math.min(last, Math.max(0, to)));

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    if (page === last || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setPage(page + 1), SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [page, last]);

  return (
    <dialog ref={dialog} className="story" aria-label="Blend story" onClose={onClose}
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(page + 1); if (e.key === "ArrowLeft") go(page - 1); }}>
      <div className="progress" aria-hidden="true">{pages.map((_, i) => <i key={i} className={i < page ? "done" : i === page ? "now" : ""} />)}</div>
      <button className="link close" onClick={onClose}>Close</button>
      <div className="page" key={page} aria-live="polite">{pages[page]}</div>
      <nav>
        <button className="btn plain" disabled={page === 0} onClick={() => go(page - 1)}>Back</button>
        {page < last && <button className="btn plain" onClick={() => go(page + 1)}>Next</button>}
      </nav>
    </dialog>
  );
}

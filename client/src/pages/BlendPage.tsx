import { useEffect, useRef, useState, type RefObject } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import type { Blend, DuckLook } from "../../../shared/types.ts";
import { forgetSeat, getBlend, joinBlend, mySeats, removeBlend, RequestError, saveSeat } from "../api.ts";
import { Analysis } from "../components/Analysis.tsx";
import { BlendPlaylist } from "../components/BlendPlaylist.tsx";
import { DressDuck } from "../components/DressDuck.tsx";
import { DuckPair } from "../components/DuckPair.tsx";
import { APP_NAME, LibraryForm, Sleeve } from "../components/LibraryForm.tsx";
import { Shore } from "../components/Shore.tsx";
import { Story } from "../components/Story.tsx";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"" | "Copied" | "Copy failed">("");
  return <button type="button" className="btn" onClick={async () => {
    try { await navigator.clipboard.writeText(text); setState("Copied"); } catch { setState("Copy failed"); }
    setTimeout(() => setState(""), 2000);
  }}>{state || label}</button>;
}

function Result({ blend, remove, fresh, draft }: { draft: RefObject<DuckLook | null>; blend: Extract<Blend, { status: "complete" }>; remove: (() => void) | null; fresh: boolean }) {
  const [a, b] = blend.people;
  const [story, setStory] = useState(fresh);
  const { album } = blend;
  const mine = mySeats()[blend.code];
  return (
    <main className="result">
      {story && <Story blend={blend} onClose={() => setStory(false)} />}
      <section className="reveal">
        <DuckPair people={blend.people} album={album} />
        <div className="paper">
          <h1>{a.name} & {b.name}</h1>
          <p className="match"><b>{blend.score}%</b> taste match</p>
          {album ? <p>{blend.matchKind === "album" ? "The record you share most is" : `You both love ${album.artist}. Your ducks picked`} <b>{album.title}</b>{blend.matchKind === "album" && ` by ${album.artist}`}.</p>
            : <p>We couldn’t find your record’s cover just now. Reload in a minute to try again.</p>}
          {mine && <p><a href="#duck">Skip to dressing your duck</a></p>}
        </div>
      </section>
      <Shore last={!mine}>
        <Analysis blend={blend} />
        <BlendPlaylist blend={blend} onStory={() => setStory(true)} />
        {remove && <p className="remove"><button className="link" onClick={remove}>Delete this blend and both libraries</button></p>}
      </Shore>
      {mine && <DressDuck blend={blend} mine={mine} draft={draft} />}
    </main>
  );
}

export function BlendPage() {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const [blend, setBlend] = useState<Blend | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const seat = mySeats()[code];
  // The story plays once by itself: when a blend finishes in front of you.
  const sawWaiting = useRef(useLocation().state?.story === true);
  const draft = useRef<DuckLook | null>(null);
  const waiting = blend?.status === "waiting" && seat !== undefined;

  useEffect(() => {
    let stale = false;
    setBlend(null);
    draft.current = null;
    setError(null);
    getBlend(code).then((b) => { if (!stale) setBlend(b); }, (e: RequestError) => { if (!stale) setError(e); });
    return () => { stale = true; };
  }, [code]);

  useEffect(() => { if (blend?.status === "waiting") sawWaiting.current = true; }, [blend]);

  // The first person can leave this open: it changes by itself when the friend joins.
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => { if (!document.hidden) getBlend(code).then(setBlend, () => { /* next try */ }); }, 5000);
    return () => clearInterval(timer);
  }, [waiting, code]);

  async function remove() {
    if (!seat || !confirm("Delete this blend for both of you? This can’t be undone.")) return;
    try { await removeBlend(code, seat.token); forgetSeat(code); void navigate("/"); } catch (e) { alert((e as Error).message); }
  }

  if (error) return <main><Shore last><h1>{error.code === "not_found" ? "No ducks here" : "That didn’t load"}</h1><p className="lead">{error.message}</p><Link className="btn" to="/">Back to the pond</Link></Shore></main>;
  if (!blend) return <main><Shore last><p className="lead" role="status">Finding the ducks…</p></Shore></main>;
  if (blend.status === "complete") return <Result blend={blend} remove={seat ? () => void remove() : null} fresh={sawWaiting.current} draft={draft} />;

  const [first] = blend.people;
  if (seat) {
    const link = `${location.origin}/b/${code}`;
    return (
      <main><Shore>
        <div className="library">
          <div className="head"><h1>Now invite your friend</h1><p className="lead">Send this link to one person. When they’ve uploaded their library, this page turns into your blend.</p></div>
          <div className="records">
            <Sleeve full className="mine"><p className="big"><b>{first.name}</b></p><p>Your {APP_NAME[first.service]} library is in.</p></Sleeve>
            <Sleeve className="theirs empty"><p role="status">Waiting for your friend’s library.</p></Sleeve>
          </div>
          <div className="words">
            <label htmlFor="link">Your link</label>
            <div className="row"><input id="link" readOnly value={link} onFocus={(e) => e.target.select()} /><CopyButton text={link} label="Copy link" /></div>
            <p className="quiet">You can close this page and come back to the same link in this browser.</p>
            <p><a href="#duck">Dress your duck while you wait</a></p>
            <p><button className="link" onClick={() => void remove()}>Cancel this blend</button></p>
          </div>
        </div>
      </Shore><DressDuck blend={blend} mine={seat} draft={draft} /></main>
    );
  }
  return (
    <main><Shore last>
      <LibraryForm heading={<h1>{first.name} wants to blend</h1>} intro={`${first.name} uses ${APP_NAME[first.service]}. Upload everything you listen to, from Apple Music or Spotify, and see what you share.`}
        friend={<><p className="big"><b>{first.name}</b></p><p>{APP_NAME[first.service]} library is in.</p></>} friendIn
        submitLabel="Blend our libraries" look={{ body: "sunny", head: "sunny", bill: "coral", extra: "none" }}
        onSubmit={async (input) => { const done = await joinBlend(code, input); saveSeat(done); sawWaiting.current = true; setBlend(done.blend); window.scrollTo(0, 0); }} />
    </Shore></main>
  );
}

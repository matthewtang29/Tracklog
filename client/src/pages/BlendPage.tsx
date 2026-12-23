import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { Blend, Service } from "../../../shared/types.ts";
import { forgetSeat, getBlend, joinBlend, mySeats, removeBlend, RequestError, saveSeat } from "../api.ts";
import { Analysis } from "../components/Analysis.tsx";
import { Duck } from "../components/Duck.tsx";
import { DuckPair } from "../components/DuckPair.tsx";
import { JoinForm } from "../components/JoinForm.tsx";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"" | "Copied" | "Copy failed">("");
  return <button type="button" className="btn" onClick={async () => {
    try { await navigator.clipboard.writeText(text); setState("Copied"); } catch { setState("Copy failed"); }
    setTimeout(() => setState(""), 2000);
  }}>{state || label}</button>;
}

const songLink = (service: Service, title: string, artist: string) => {
  const q = encodeURIComponent(`${title} ${artist}`);
  return service === "spotify" ? `https://open.spotify.com/search/${q}` : `https://music.apple.com/search?term=${q}`;
};

function Result({ blend, remove }: { blend: Extract<Blend, { status: "complete" }>; remove: (() => void) | null }) {
  const [a, b] = blend.people;
  const [service, setService] = useState<Service>(blend.people[(mySeats()[blend.code]?.seat ?? 1) - 1]!.service);
  const { album } = blend;
  return (
    <main className="result">
      <section className="reveal">
        <DuckPair people={blend.people} album={album} spin />
        <div>
          <h1>{a.name} & {b.name}</h1>
          <p><b className="score">{blend.score}%</b> taste match</p>
          {album ? <p>{blend.matchKind === "album" ? "The record you share most is" : `You both love ${album.artist}. Your ducks picked`} <b>{album.title}</b>{blend.matchKind === "album" && ` by ${album.artist}`}.</p>
            : <p>We couldn’t find your record’s cover just now. Reload in a minute to try again.</p>}
          {blend.inPond ? <Link className="btn" to="/">See yourselves on the pond</Link> : <p className="quiet">This pair isn’t on the public pond.</p>}
        </div>
      </section>
      <Analysis blend={blend} />
      <section className="card">
        <h2>Your blend playlist</h2>
        <div className="row between">
          <fieldset className="choice small"><legend>Open songs in</legend>
            {(["apple", "spotify"] as const).map((s) => <label key={s}><input type="radio" name="open" checked={service === s} onChange={() => setService(s)} /><span>{s === "apple" ? "Apple Music" : "Spotify"}</span></label>)}
          </fieldset>
          <CopyButton label="Copy song list" text={blend.playlist.map((t) => `${t.artist} - ${t.title}`).join("\n")} />
        </div>
        <ol className="playlist">
          {blend.playlist.map((t, i) => (
            <li key={i}><a href={songLink(service, t.title, t.artist)} target="_blank" rel="noreferrer"><b>{t.title}</b><span>{t.artist}</span></a>
              <span className="from">{t.from ? blend.people[t.from - 1]!.name : "Both"}</span></li>
          ))}
        </ol>
        <p className="quiet">To turn this into a real playlist, copy the list and paste it into a playlist tool such as TuneMyMusic.</p>
      </section>
      {remove && <p className="remove"><button className="link" onClick={remove}>Delete this blend and both libraries</button></p>}
    </main>
  );
}

export function BlendPage() {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const [blend, setBlend] = useState<Blend | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const seat = mySeats()[code];
  const waiting = blend?.status === "waiting" && seat !== undefined;

  useEffect(() => {
    let stale = false;
    setBlend(null);
    setError(null);
    getBlend(code).then((b) => { if (!stale) setBlend(b); }, (e: RequestError) => { if (!stale) setError(e); });
    return () => { stale = true; };
  }, [code]);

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

  if (error) return <main className="narrow"><h1>{error.code === "not_found" ? "No ducks here" : "That didn’t load"}</h1><p className="lead">{error.message}</p><Link className="btn" to="/">Back to the pond</Link></main>;
  if (!blend) return <main className="narrow"><p className="lead" role="status">Finding the ducks…</p></main>;
  if (blend.status === "complete") return <Result blend={blend} remove={seat ? () => void remove() : null} />;

  const [first] = blend.people;
  if (seat) {
    const link = `${location.origin}/b/${code}`;
    return (
      <main className="narrow">
        <h1>Now invite your friend</h1>
        <p className="lead">Send this link to one person. When they’ve uploaded their library, this page shows your blend.</p>
        <div className="card invite">
          <Duck look={first.duck} label={`${first.name}'s duck, waiting`} />
          <label htmlFor="link">Your link</label>
          <div className="row"><input id="link" readOnly value={link} onFocus={(e) => e.target.select()} /><CopyButton text={link} label="Copy link" /></div>
          <p className="quiet" role="status">Waiting for your friend. You can close this page and come back to the same link in this browser.</p>
        </div>
        <p className="remove"><button className="link" onClick={() => void remove()}>Cancel this blend</button></p>
      </main>
    );
  }
  return (
    <main className="narrow">
      <div className="greeting"><Duck look={first.duck} label={`${first.name}'s duck`} />
        <div><h1>{first.name} wants to blend</h1><p className="lead">{first.name} uses {first.service === "apple" ? "Apple Music" : "Spotify"}. Upload your whole library, from Apple Music or Spotify, and see what you share.</p></div></div>
      <JoinForm submitLabel="Blend our libraries" startLook={{ body: "sunny", head: "sunny", bill: "coral", extra: "none" }}
        onSubmit={async (input) => { const done = await joinBlend(code, input); saveSeat(done); setBlend(done.blend); window.scrollTo(0, 0); }} />
    </main>
  );
}

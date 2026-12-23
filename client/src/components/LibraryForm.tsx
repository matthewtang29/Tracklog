import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { MAX_NAME, MIN_TRACKS, type DuckLook, type JoinInput, type Service } from "../../../shared/types.ts";
import { importFiles } from "../import/index.ts";
import type { ImportResult } from "../import/read.ts";
import { loadSample } from "../samples.ts";

export const APP_NAME: Record<Service, string> = { apple: "Apple Music", spotify: "Spotify" };
const count = (n: number) => Math.round(n).toLocaleString();

function Steps({ service }: { service: Service }) {
  return service === "apple" ? (
    <ol className="steps">
      <li>On a computer, open the <b>Music</b> app (Mac) or <b>iTunes</b> (Windows).</li>
      <li>Choose <b>File</b>, then <b>Library</b>, then <b>Export Library</b>.</li>
      <li>Drop the <b>.xml</b> file it saves onto your record.</li>
    </ol>
  ) : (
    <ol className="steps">
      <li>On a computer, open <a href="https://www.spotify.com/account/privacy/" target="_blank" rel="noreferrer">Spotify’s privacy page</a> and find <b>Download your data</b>.</li>
      <li>Request <b>Extended streaming history</b> for every song you’ve ever played (up to 30 days), or <b>Account data</b> for the past year (about 5 days).</li>
      <li>Spotify emails you a <b>ZIP</b>. Come back and drop it onto your record.</li>
    </ol>
  );
}

/** A record in its sleeve. The disc slides out when there's music in it. */
export function Sleeve({ children, full = false, className = "" }: { children: ReactNode; full?: boolean; className?: string }) {
  return (
    <div className={`sleeve ${full ? "full" : ""} ${className}`}>
      <svg className="vinyl" viewBox="-50 -50 100 100" aria-hidden="true">
        <circle r="49" fill="#15171c" />{[44, 39, 34, 29, 24].map((r) => <circle key={r} r={r} fill="none" stroke="#454a55" strokeWidth=".6" />)}
        <path d="M0 0L-16 45A48 48 0 0 0 4 48ZM0 0L16-45A48 48 0 0 0-4-48Z" fill="#fff" opacity=".14" /><circle r="16" fill="#e4573d" /><path d="M-9-7Q0-13 9-7" fill="none" stroke="#fffbef" strokeWidth="1.6" strokeLinecap="round" /><circle r="2" fill="#fffbef" />
      </svg>
      <div className="cover">{children}</div>
    </div>
  );
}

/** What was found, worked out on this device before anything is sent. */
function Found({ library }: { library: ImportResult }) {
  const { plays, hours, artists } = useMemo(() => {
    const byArtist = new Map<string, number>();
    let plays = 0, ms = 0;
    for (const t of library.tracks) {
      plays += t.plays;
      ms += t.listenedMs;
      byArtist.set(t.artist, (byArtist.get(t.artist) ?? 0) + t.plays);
    }
    return { plays, hours: ms / 3_600_000, artists: [...byArtist].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name) };
  }, [library]);
  return (
    <div role="status" className="found">
      <p className="big"><b>{count(library.tracks.length)}</b> songs</p>
      <p><b>{count(plays)}</b> plays, <b>{count(hours)}</b> hours</p>
      {artists.length > 0 && <p>Mostly {artists.join(", ")}</p>}
      {plays === 0 && <p>This file has no play history, so every song will count the same.</p>}
    </div>
  );
}

/** Upload a whole library, say who you are, send it. The duck comes later, once there's a blend to put on its back. */
export function LibraryForm({ heading, intro, friend, friendIn = false, look, submitLabel, onSubmit }: {
  heading: ReactNode; intro: string; friend: ReactNode; friendIn?: boolean; look: DuckLook; submitLabel: string; onSubmit: (input: JoinInput) => Promise<void>;
}) {
  const [service, setService] = useState<Service>("apple");
  const [library, setLibrary] = useState<ImportResult | null>(null);
  const [name, setName] = useState("");
  const [reading, setReading] = useState(false);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function load(get: () => Promise<ImportResult>) {
    if (reading) return;
    setReading(true);
    setError("");
    try {
      const result = await get();
      if (result.tracks.length < MIN_TRACKS) throw new Error(`That file only has ${result.tracks.length} songs in it. Make sure it’s your whole library.`);
      setService(result.service);
      setLibrary(result);
    } catch (e) { setError((e as Error).message); } finally { setReading(false); }
  }
  const read = (files: File[]) => { if (files.length) void load(() => importFiles(files)); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!library || busy) return;
    setBusy(true);
    setError("");
    try { await onSubmit({ name, service, duck: look, showInPond: false, tracks: library.tracks }); } catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <form className="library" onSubmit={submit}>
      <div className="head">{heading}<p className="lead">{intro}</p></div>
      <div className="records">
        <Sleeve full={!!library} className="mine">
          {library ? <Found library={library} /> : (
            <button type="button" className={over ? "drop over" : "drop"} disabled={reading} onClick={() => input.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); read([...e.dataTransfer.files]); }}>
              <b>{reading ? "Reading every song…" : `Drop your ${APP_NAME[service]} library here`}</b>
              <span>{reading ? "Big libraries can take a minute." : `or click to choose the ${service === "apple" ? ".xml file" : "ZIP"}`}</span>
            </button>
          )}
        </Sleeve>
        <Sleeve full={friendIn} className={friendIn ? "theirs" : "theirs empty"}>{friend}</Sleeve>
        <input ref={input} type="file" hidden multiple accept=".xml,.zip,.json" data-testid="file" onChange={(e) => { read([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </div>
      <div className="words">
        {error && <p className="error" role="alert">{error}</p>}
        {library ? (
          <div className="ready">
            <p><b>Your {APP_NAME[library.service]} library is in.</b> <button type="button" className="link" onClick={() => setLibrary(null)}>Use a different file</button></p>
            <label htmlFor="name">Name</label>
            <div className="row"><input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME} required autoComplete="off" placeholder="First name or nickname" />
              <button className="btn" disabled={busy || !name.trim()}>{busy ? "Going through every song…" : submitLabel}</button></div>
          </div>
        ) : (
          <>
            <fieldset className="choice"><legend>Which app do you use?</legend>
              {(["apple", "spotify"] as const).map((s) => <label key={s}><input type="radio" name="service" checked={service === s} onChange={() => setService(s)} /><span>{APP_NAME[s]}</span></label>)}
            </fieldset>
            <Steps service={service} />
            <p>No file yet? <button type="button" className="link" disabled={reading} onClick={() => void load(() => loadSample(service))}>Use a sample {APP_NAME[service]} library</button></p>
          </>
        )}
        <p className="quiet">The file stays on your device. Only your song list and play counts are sent, to compare with your friend’s.</p>
      </div>
    </form>
  );
}

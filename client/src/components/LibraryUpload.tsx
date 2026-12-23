import { useMemo, useRef, useState } from "react";
import { MIN_TRACKS, type Service } from "../../../shared/types.ts";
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
      <li>Drop the <b>.xml</b> file it saves in the box below.</li>
    </ol>
  ) : (
    <ol className="steps">
      <li>On a computer, open <a href="https://www.spotify.com/account/privacy/" target="_blank" rel="noreferrer">Spotify’s privacy page</a> and find <b>Download your data</b>.</li>
      <li>Request <b>Extended streaming history</b> for every song you’ve ever played (up to 30 days), or <b>Account data</b> for the past year (about 5 days).</li>
      <li>Spotify emails you a <b>ZIP</b>. Come back to this page and drop it in the box below.</li>
    </ol>
  );
}

/** What was found, worked out on this device before anything is sent. */
function Found({ library, onRemove }: { library: ImportResult; onRemove: () => void }) {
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
    <div className="found" role="status">
      <p><b>Your {APP_NAME[library.service]} library is in.</b></p>
      <dl>
        <div><dt>songs</dt><dd>{count(library.tracks.length)}</dd></div>
        <div><dt>plays</dt><dd>{count(plays)}</dd></div>
        <div><dt>hours</dt><dd>{count(hours)}</dd></div>
      </dl>
      {artists.length > 0 && <p>You play {artists.join(", ")} the most.</p>}
      {plays === 0 && <p>This file has no play history, so every song will count the same.</p>}
      <button type="button" className="link" onClick={onRemove}>Use a different file</button>
    </div>
  );
}

export function LibraryUpload({ service, onService, library, onLibrary }: {
  service: Service; onService: (s: Service) => void; library: ImportResult | null; onLibrary: (l: ImportResult | null) => void;
}) {
  const [reading, setReading] = useState(false);
  const [over, setOver] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const read = (files: File[]) => (files.length ? load(() => importFiles(files)) : undefined);

  async function load(get: () => Promise<ImportResult>) {
    if (reading) return;
    setReading(true);
    setError("");
    try {
      const result = await get();
      if (result.tracks.length < MIN_TRACKS) throw new Error(`That file only has ${result.tracks.length} songs in it. Make sure it’s your whole library.`);
      onService(result.service);
      onLibrary(result);
    } catch (e) { setError((e as Error).message); } finally { setReading(false); }
  }

  if (library) return <Found library={library} onRemove={() => onLibrary(null)} />;
  return (
    <>
      <fieldset className="choice"><legend>Which app do you use?</legend>
        {(["apple", "spotify"] as const).map((s) => (
          <label key={s}><input type="radio" name="service" checked={service === s} onChange={() => onService(s)} /><span>{APP_NAME[s]}</span></label>
        ))}
      </fieldset>
      <Steps service={service} />
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className={over ? "drop over" : "drop"} disabled={reading} onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void read([...e.dataTransfer.files]); }}>
        <b>{reading ? "Reading every song…" : `Upload your ${APP_NAME[service]} library`}</b>
        <span>{reading ? "Big libraries can take a minute." : service === "apple" ? "Drop Library.xml here, or click to choose it" : "Drop the ZIP here, or click to choose it"}</span>
      </button>
      <input ref={input} type="file" hidden multiple accept=".xml,.zip,.json" data-testid="file"
        onChange={(e) => { void read([...(e.target.files ?? [])]); e.target.value = ""; }} />
      <p className="sample">No file yet? <button type="button" className="link" disabled={reading} onClick={() => void load(() => loadSample(service))}>Use a sample {APP_NAME[service]} library</button></p>
      <p className="quiet">The file itself stays on your device. Your song list and play counts are sent so they can be compared with your friend’s.</p>
    </>
  );
}

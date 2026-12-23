import { useState, type FormEvent } from "react";
import { BILLS, EXTRAS, FEATHERS, MAX_NAME, MIN_TRACKS, type Bill, type DuckLook, type Feather, type JoinInput, type Service } from "../../../shared/types.ts";
import { RequestError } from "../api.ts";
import { Duck } from "./Duck.tsx";
import { emptyMusic, SongPicker, toTracks, type Music } from "./SongPicker.tsx";

const EXTRA_NAMES: Record<DuckLook["extra"], string> = {
  none: "Nothing", headphones: "Headphones", shades: "Shades", glasses: "Glasses", bowtie: "Bow tie", scarf: "Scarf", flower: "Flower",
};

function Swatches<K extends string>({ legend, options, value, onPick }: { legend: string; options: Record<K, string>; value: K; onPick: (k: K) => void }) {
  return (
    <fieldset className="swatches"><legend>{legend}</legend>
      {(Object.keys(options) as K[]).map((k) => (
        <label key={k} title={k}>
          <input type="radio" name={legend} checked={value === k} onChange={() => onPick(k)} aria-label={k} />
          <svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" fill={options[k]} /></svg>
        </label>
      ))}
    </fieldset>
  );
}

export function JoinForm({ submitLabel, startLook, onSubmit }: { submitLabel: string; startLook: DuckLook; onSubmit: (input: JoinInput) => Promise<void> }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [service, setService] = useState<Service | null>(null);
  const [music, setMusic] = useState<Music>(emptyMusic);
  const [name, setName] = useState("");
  const [duck, setDuck] = useState(startLook);
  const [show, setShow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const enough = service !== null && (music.file !== null || music.picks.length >= MIN_TRACKS);
  const set = <K extends keyof DuckLook>(k: K, v: DuckLook[K]) => setDuck({ ...duck, [k]: v });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (step === 1) { if (enough) { setError(""); setStep(2); window.scrollTo(0, 0); } return; }
    setBusy(true);
    setError("");
    try {
      await onSubmit({ name, service: service!, duck, showInPond: show, tracks: toTracks(music) });
    } catch (err) {
      setError((err as Error).message);
      if (err instanceof RequestError && err.code === "no_match") setStep(1);
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      {error && <p className="error" role="alert">{error}</p>}
      {step === 1 ? (
        <>
          <h2>Your music</h2>
          <fieldset className="choice"><legend>Which app do you use?</legend>
            {(["apple", "spotify"] as const).map((s) => (
              <label key={s}><input type="radio" name="service" checked={service === s} onChange={() => setService(s)} /><span>{s === "apple" ? "Apple Music" : "Spotify"}</span></label>
            ))}
          </fieldset>
          <SongPicker music={music} onChange={setMusic} onService={setService} />
          <button className="btn" disabled={!enough}>Next: your duck</button>
          {!enough && (music.file || music.picks.length >= MIN_TRACKS) && <p className="quiet">Choose Apple Music or Spotify above to continue.</p>}
        </>
      ) : (
        <>
          <h2>Your duck</h2>
          <div className="designer">
            <div className="stage"><Duck look={duck} label="Your duck" /></div>
            <div>
              <label htmlFor="name">Name</label>
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME} required autoComplete="off" placeholder="First name or nickname" />
              <Swatches<Feather> legend="Body" options={FEATHERS} value={duck.body} onPick={(k) => set("body", k)} />
              <Swatches<Feather> legend="Head" options={FEATHERS} value={duck.head} onPick={(k) => set("head", k)} />
              <Swatches<Bill> legend="Bill" options={BILLS} value={duck.bill} onPick={(k) => set("bill", k)} />
              <fieldset className="choice small"><legend>Wearing</legend>
                {EXTRAS.map((x) => <label key={x}><input type="radio" name="extra" checked={duck.extra === x} onChange={() => set("extra", x)} /><span>{EXTRA_NAMES[x]}</span></label>)}
              </fieldset>
            </div>
          </div>
          <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
            <span>Show us in the public pond. Everyone can see both names, both ducks, your score and the record. Your pair only appears if you both leave this on.</span></label>
          <div className="row"><button className="btn" disabled={busy || !name.trim()}>{busy ? "One moment…" : submitLabel}</button>
            <button type="button" className="btn plain" onClick={() => setStep(1)}>Back</button></div>
        </>
      )}
    </form>
  );
}

import { useState, type RefObject } from "react";
import { useNavigate } from "react-router";
import { BILLS, EXTRAS, FEATHERS, type Bill, type Blend, type DuckLook, type Feather, type Person } from "../../../shared/types.ts";
import { dressDuck, savePair, type Seats } from "../api.ts";
import { Duck, DuckArt } from "./Duck.tsx";
import { DuckPair } from "./DuckPair.tsx";

const EXTRA_NAMES: Record<DuckLook["extra"], string> = {
  none: "Nothing", headphones: "Headphones", shades: "Shades", glasses: "Glasses", bowtie: "Bow", scarf: "Scarf", flower: "Daisies", sunhat: "Sun hat", beanie: "Beanie", leaf: "Leaf cap",
};
const FEATHER_NAMES: Record<Feather, string> = {
  mallard: "Mallard", sunny: "Butter", cream: "Cream", cocoa: "Cocoa", slate: "Slate", rose: "Rose", plum: "Plum", sky: "Sky", ink: "Midnight", clay: "Clay",
};
const BILL_NAMES: Record<Bill, string> = { amber: "Amber", coral: "Coral", olive: "Olive", charcoal: "Charcoal" };

function Swatches<K extends string>({ legend, options, names, value, onPick }: { legend: string; options: Record<K, string>; names: Record<K, string>; value: K; onPick: (k: K) => void }) {
  return (
    <fieldset className="swatches"><legend>{legend} <span>{names[value]}</span></legend>
      {(Object.keys(options) as K[]).map((k) => (
        <label key={k} title={names[k]}>
          <input type="radio" name={legend} checked={value === k} onChange={() => onPick(k)} aria-label={names[k]} />
          <svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M-15-2C-14-12-6-16 2-15 12-14 16-6 15 2 14 12 6 16-3 15-12 14-16 6-15-2Z" fill={options[k]} /></svg>
        </label>
      ))}
    </fieldset>
  );
}

/** The last step: dress your duck, then let the pair go on the pond. While your friend is still uploading, you can dress it early.
 *  `draft` remembers unsaved choices, so nothing is lost when the friend joins and the page changes. */
export function DressDuck({ blend, mine, draft }: { blend: Blend; mine: Seats[string]; draft: RefObject<DuckLook | null> }) {
  const pair = blend.status === "complete" ? blend : null;
  const me = mine.seat - 1;
  const friend = pair?.people[1 - me]?.name ?? "your friend";
  const navigate = useNavigate();
  const [duck, setDuck] = useState(draft.current ?? blend.people[me]!.duck);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const people = blend.people.map((p, i) => (i === me ? { ...p, duck } : p)) as [Person, Person];
  const set = <K extends keyof DuckLook>(k: K, v: DuckLook[K]) => { setNote(""); draft.current = { ...duck, [k]: v }; setDuck(draft.current); };

  async function save(showInPond: boolean) {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      const done = await dressDuck(blend.code, mine.token, { duck, showInPond });
      if (!pair || done.status !== "complete") { setNote("Saved. You can change it any time."); return; }
      if (!showInPond) { savePair(blend.code, null); setNote("Saved. Your pair isn’t on the pond."); return; }
      savePair(blend.code, { people: done.people, album: done.album, score: done.score, matchKind: done.matchKind, waitingFor: done.inPond ? null : friend });
      void navigate("/");
    } catch (e) { setNote((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <section className="dress" id="duck" aria-labelledby="dress-title">
      <div className="afloat">{pair ? <DuckPair people={people} album={pair.album} /> : <div className="solo"><Duck look={duck} label="Your duck" /></div>}</div>
      <div className="paper">
        <h2 id="dress-title">{pair ? "Dress your duck" : "Dress your duck while you wait"}</h2>
        <p>{pair ? `It carries your record next to ${friend}’s duck, for everyone on the pond to see.` : "Once your friend’s library is in, your two ducks can go on the pond with the record you share."}</p>
        <Swatches<Feather> legend="Body" options={FEATHERS} names={FEATHER_NAMES} value={duck.body} onPick={(k) => set("body", k)} />
        <Swatches<Feather> legend="Head" options={FEATHERS} names={FEATHER_NAMES} value={duck.head} onPick={(k) => set("head", k)} />
        <Swatches<Bill> legend="Bill" options={BILLS} names={BILL_NAMES} value={duck.bill} onPick={(k) => set("bill", k)} />
        <fieldset className="wardrobe"><legend>Wearing</legend>
          {EXTRAS.map((x) => (
            <label key={x}><input type="radio" name="extra" checked={duck.extra === x} onChange={() => set("extra", x)} />
              <span><svg viewBox="-34 -90 68 72" aria-hidden="true"><DuckArt look={{ ...duck, extra: x }} /></svg>{EXTRA_NAMES[x]}</span></label>
          ))}
        </fieldset>
        {pair ? <>
        <button className="btn wide" disabled={busy} onClick={() => void save(true)}>{busy ? "Letting go…" : "Put us on the pond"}</button>
        <p className="quiet">Everyone will see both names, both ducks, your score and the record. Your pair shows up once {friend} does this too.</p>
        <button className="link" disabled={busy} onClick={() => void save(false)}>Save my duck but stay off the pond</button>
        </> : <button className="btn plain wide" disabled={busy} onClick={() => void save(false)}>Save my duck</button>}
        <p role="status">{note}</p>
      </div>
    </section>
  );
}

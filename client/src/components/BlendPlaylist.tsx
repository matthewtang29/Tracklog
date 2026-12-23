import { useState } from "react";
import type { Blend, Service } from "../../../shared/types.ts";
import { mySeats } from "../api.ts";
import { download, playlistCsv } from "../playlistFile.ts";
import { DuckArt } from "./Duck.tsx";
import { APP_NAME } from "./LibraryForm.tsx";

type Complete = Extract<Blend, { status: "complete" }>;

const songLink = (service: Service, title: string, artist: string) => {
  const q = encodeURIComponent(`${title} ${artist}`);
  return service === "spotify" ? `https://open.spotify.com/search/${q}` : `https://music.apple.com/search?term=${q}`;
};

/** Whose song it is, shown by their duck, the way Blend shows profile pictures. */
function Faces({ blend, from }: { blend: Complete; from: 1 | 2 | null }) {
  const who = blend.people.filter((_, i) => from === null || from === i + 1);
  return (
    <span className="faces" role="img" aria-label={`From ${who.map((p) => p.name).join(" and ")}`} title={who.map((p) => p.name).join(" and ")}>
      {who.map((p, i) => <svg key={i} viewBox="-30 -88 60 62"><DuckArt look={p.duck} /></svg>)}
    </span>
  );
}

export function BlendPlaylist({ blend, onStory }: { blend: Complete; onStory: () => void }) {
  const [a, b] = blend.people;
  const [service, setService] = useState<Service>(blend.people[(mySeats()[blend.code]?.seat ?? 1) - 1]!.service);
  const [all, setAll] = useState(false);
  const [saved, setSaved] = useState(false);
  const name = `${a.name} + ${b.name}`;
  const tool = `https://www.tunemymusic.com/transfer/csv-to-${service === "spotify" ? "spotify" : "apple-music"}`;
  return (
    <section className="card blend-list">
      <div className="row between">
        <div><h2>{name}</h2><p>{blend.playlist.length} songs, redrawn every day from both libraries.</p></div>
        <button className="btn plain" onClick={onStory}>View blend story</button>
      </div>
      <ol className="playlist">
        {blend.playlist.slice(0, all ? undefined : 12).map((t, i) => (
          <li key={i}><a href={songLink(service, t.title, t.artist)} target="_blank" rel="noreferrer"><b>{t.title}</b><span>{t.artist}</span></a>
            <Faces blend={blend} from={t.from} /></li>
        ))}
      </ol>
      {!all && blend.playlist.length > 12 && <button className="btn plain" onClick={() => setAll(true)}>Show all {blend.playlist.length} songs</button>}
      <div className="export">
        <h3>Put it in your music app</h3>
        <fieldset className="choice small"><legend>Which app?</legend>
          {(["apple", "spotify"] as const).map((s) => <label key={s}><input type="radio" name="open" checked={service === s} onChange={() => setService(s)} /><span>{APP_NAME[s]}</span></label>)}
        </fieldset>
        <ol className="steps">
          <li><button className="btn" onClick={() => { download(`${name}.csv`, new Blob([playlistCsv(name, blend.playlist)], { type: "text/csv;charset=utf-8" })); setSaved(true); }}>Download the playlist</button></li>
          <li>Open <a href={tool} target="_blank" rel="noreferrer">TuneMyMusic</a>, a free transfer site, and upload the file.</li>
          <li>Sign in to {APP_NAME[service]} there and start the transfer. The playlist shows up in your library.</li>
        </ol>
        <p className="quiet">{service === "apple" ? "Apple Music can’t do this alone: importing a file there drops every song you don’t already have." : "Spotify has no way to open a playlist file itself."}</p>
        {saved && mySeats()[blend.code] && <p role="status"><b>Your playlist is saved.</b> One thing left: <a href="#duck">dress your duck</a>.</p>}
      </div>
    </section>
  );
}

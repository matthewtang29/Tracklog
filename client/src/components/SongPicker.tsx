import { useEffect, useRef, useState } from "react";
import { MIN_TRACKS, type Service, type TrackInput } from "../../../shared/types.ts";
import { importFiles } from "../import/index.ts";
import { searchSongs, type Song } from "../itunes.ts";

export interface Music { picks: Song[]; file: { name: string; songs: number; tracks: TrackInput[] } | null }
export const emptyMusic: Music = { picks: [], file: null };
const MAX_PICKS = 50;
/** A hand-picked song counts as much as the visitor's most played one. */
export const toTracks = ({ picks, file }: Music): TrackInput[] => {
  const top = file?.tracks[0]?.plays ?? 1;
  return [...picks.map((s) => ({ title: s.title, artist: s.artist, album: s.album, plays: top })), ...(file?.tracks ?? [])].slice(0, 400);
};

export function SongPicker({ music, onChange, onService }: { music: Music; onChange: (m: Music) => void; onService: (s: Service) => void }) {
  const [term, setTerm] = useState("");
  const [found, setFound] = useState<{ term: string; songs: Song[] } | null>(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const { picks, file } = music;
  const query = term.trim();

  useEffect(() => {
    setError("");
    if (query.length < 2) { setFound(null); return; }
    let stale = false;
    const timer = setTimeout(() => {
      searchSongs(query).then((songs) => { if (!stale) setFound({ term: query, songs }); },
        (e: Error) => { if (!stale) setError(e.message); });
    }, 450);
    return () => { stale = true; clearTimeout(timer); };
  }, [query]);

  const toggle = (song: Song) => onChange({
    ...music, picks: picks.some((p) => p.id === song.id) ? picks.filter((p) => p.id !== song.id) : picks.length < MAX_PICKS ? [...picks, song] : picks,
  });

  async function upload(files: File[]) {
    if (!files.length) return;
    setReading(true);
    setError("");
    try {
      const result = await importFiles(files);
      onService(result.service);
      onChange({ ...music, file: { name: files.length > 1 ? `${files.length} files` : files[0]!.name, songs: result.songs, tracks: result.tracks } });
    } catch (e) { setError((e as Error).message); } finally { setReading(false); }
  }

  return (
    <div className="picker">
      <label htmlFor="song-search">Search for songs you love</label>
      <input id="song-search" type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Song, artist or album" autoComplete="off" />
      {error && <p className="error" role="alert">{error}</p>}
      {found && (
        <ul className="results" aria-label="Search results">
          {found.songs.length === 0 && <li className="quiet">Nothing found for “{found.term}”.</li>}
          {found.songs.map((s) => {
            const on = picks.some((p) => p.id === s.id);
            return (
              <li key={s.id}>
                <button type="button" aria-pressed={on} onClick={() => toggle(s)}>
                  {s.cover ? <img src={s.cover} alt="" width="44" height="44" loading="lazy" /> : <span className="no-cover" />}
                  <span className="song"><b>{s.title}</b><span>{s.artist}</span></span>
                  <span className="mark">{on ? "Added" : "Add"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="count" aria-live="polite">
        {picks.length === 0 && !file ? `Pick at least ${MIN_TRACKS}. 10 or more gives a better blend.`
          : picks.length ? `${picks.length} picked${picks.length < MIN_TRACKS && !file ? `, ${MIN_TRACKS - picks.length} to go` : ""}` : ""}
      </p>
      {picks.length > 0 && (
        <ul className="picks" aria-label="Your songs">
          {picks.map((s) => <li key={s.id}><button type="button" onClick={() => toggle(s)} aria-label={`Remove ${s.title}`}>
            {s.cover && <img src={s.cover} alt="" width="28" height="28" />}<span>{s.title}</span><span aria-hidden="true">×</span></button></li>)}
        </ul>
      )}
      <div className="upload">
        {file ? (
          <p><b>{file.name}</b>: {file.songs.toLocaleString()} songs found. <button type="button" className="link" onClick={() => onChange({ ...music, file: null })}>Remove file</button></p>
        ) : (
          <p>Have your music export? <button type="button" className="link" disabled={reading} onClick={() => fileInput.current?.click()}>{reading ? "Reading…" : "Upload it instead"}</button></p>
        )}
        <details>
          <summary>How to get an export</summary>
          <p><b>Apple Music:</b> on a computer, open the Music app or iTunes and choose File → Library → Export Library. Upload the .xml file.</p>
          <p><b>Spotify:</b> on spotify.com, go to Account → Privacy and request your account data. Spotify emails a ZIP within a few days. Upload the ZIP.</p>
          <p>The file is read on your device. Only your top 400 songs are sent.</p>
        </details>
        <input ref={fileInput} type="file" hidden multiple accept=".xml,.zip,.json" data-testid="file"
          onChange={(e) => { void upload([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </div>
    </div>
  );
}

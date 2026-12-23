// Song search with Apple's public iTunes Search API, straight from the browser,
// so each visitor uses their own allowance (about 20 searches a minute).
export interface Song { id: number; title: string; artist: string; album: string | null; cover: string | null }
interface Raw { trackId?: number; trackName?: string; artistName?: string; collectionName?: string; artworkUrl100?: string }

let nextId = 0;
/** Apple doesn't always send the header fetch() needs, so the search can load as a script instead. */
function viaScript(url: string): Promise<{ results?: Raw[] }> {
  return new Promise((resolve, reject) => {
    const name = `__itunes${++nextId}`;
    const callbacks = window as unknown as Record<string, unknown>;
    const script = document.createElement("script");
    const finish = (done: () => void) => { clearTimeout(timer); delete callbacks[name]; script.remove(); done(); };
    const fail = () => finish(() => reject(new Error("Song search is busy. Wait a few seconds and try again.")));
    const timer = setTimeout(fail, 8000);
    callbacks[name] = (data: { results?: Raw[] }) => finish(() => resolve(data));
    script.onerror = fail;
    script.referrerPolicy = "no-referrer";
    script.src = `${url}&callback=${name}`;
    document.head.append(script);
  });
}

const cache = new Map<string, Song[]>();
export async function searchSongs(term: string): Promise<Song[]> {
  const key = term.trim().toLowerCase();
  const hit = cache.get(key);
  if (hit) return hit;
  const url = `https://itunes.apple.com/search?media=music&entity=song&limit=12&term=${encodeURIComponent(key)}`;
  let data: { results?: Raw[] };
  try {
    const res = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" });
    if (!res.ok) throw new Error(String(res.status));
    data = await res.json();
  } catch { data = await viaScript(url); }
  const songs = (data.results ?? []).flatMap((r) => r.trackId && r.trackName && r.artistName
    ? [{ id: r.trackId, title: r.trackName, artist: r.artistName, album: r.collectionName ?? null, cover: r.artworkUrl100 ?? null }] : []);
  cache.set(key, songs);
  return songs;
}

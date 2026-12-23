import { albumKey, artistKey, titleKey } from "../shared/normalize.ts";

export interface CatalogAlbum { title: string; artist: string; artworkUrl: string; url: string | null }
export interface Catalog {
  /** song: a title from the album, which finds records the album's own name doesn't. */
  findAlbum(title: string, artist: string, song: string | null): Promise<CatalogAlbum | null>;
  findAlbumOfSong(title: string, artist: string): Promise<CatalogAlbum | null>;
}

interface ItunesResult {
  collectionName?: string; artistName?: string; trackName?: string; artworkUrl100?: string; collectionViewUrl?: string;
}

function toAlbum(r: ItunesResult | undefined): CatalogAlbum | null {
  if (!r?.collectionName || !r.artistName || !r.artworkUrl100) return null;
  if (!/^https:\/\/[\w-]+\.mzstatic\.com\//.test(r.artworkUrl100)) return null;
  return {
    title: r.collectionName, artist: r.artistName,
    artworkUrl: r.artworkUrl100.replace(/\/\d+x\d+bb\./, "/600x600bb."),
    url: r.collectionViewUrl?.startsWith("https://music.apple.com/") ? r.collectionViewUrl : null,
  };
}

async function search(entity: "album" | "song", term: string): Promise<ItunesResult[]> {
  const url = `https://itunes.apple.com/search?media=music&entity=${entity}&limit=50&term=${encodeURIComponent(term)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`iTunes Search answered ${res.status}`);
  const data = (await res.json()) as { results?: ItunesResult[] };
  return Array.isArray(data.results) ? data.results : [];
}

const sameArtist = (r: ItunesResult, artist: string) => artistKey(r.artistName ?? "") === artistKey(artist);

/** Apple's public iTunes Search API. No key needed. */
export const itunes: Catalog = {
  async findAlbum(title, artist, song) {
    // Apple's album search leaves out many well-known records (Blonde, Currents),
    // but its song search has them, so albums are looked for among songs first.
    const searches: ["song" | "album", string][] = [["song", `${artist} ${title}`], ["album", `${artist} ${title}`]];
    if (song) searches.push(["song", `${artist} ${song}`]);
    for (const [entity, term] of searches) {
      const hits = (await search(entity, term))
        .filter((r) => sameArtist(r, artist) && albumKey(r.collectionName ?? "") === albumKey(title));
      // Prefer the exact edition over a deluxe or remastered one.
      const album = toAlbum(hits.find((r) => r.collectionName?.toLowerCase() === title.toLowerCase()) ?? hits[0]);
      if (album) return album;
    }
    return null;
  },
  async findAlbumOfSong(title, artist) {
    const hits = await search("song", `${artist} ${title}`);
    return toAlbum(hits.find((r) => sameArtist(r, artist) && titleKey(r.trackName ?? "") === titleKey(title)));
  },
};

// Makes the two sample libraries in client/public/samples: real songs from Apple's
// catalogue with made-up listening, in the exact formats the apps export.
// Run once: node scripts/make-samples.ts
import { writeFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { artistKey, titleKey } from "../shared/normalize.ts";

let state = 7;
const random = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
interface Song { title: string; artist: string; album: string; genre: string; ms: number }

async function songsBy(artist: string): Promise<Song[]> {
  const res = await fetch(`https://itunes.apple.com/search?media=music&entity=song&attribute=artistTerm&limit=60&term=${encodeURIComponent(artist)}`);
  const { results } = (await res.json()) as { results: Record<string, string & number>[] };
  const seen = new Set<string>();
  return results.flatMap((r) => {
    const key = titleKey(r.trackName ?? "");
    if (artistKey(r.artistName ?? "") !== artistKey(artist) || !r.collectionName || seen.has(key)) return [];
    if (/remix|live|karaoke|instrumental|sped up|slowed|commentary/i.test(`${r.trackName} ${r.collectionName}`)) return [];
    seen.add(key);
    return [{ title: r.trackName!, artist: r.artistName!, album: r.collectionName, genre: r.primaryGenreName!, ms: r.trackTimeMillis! }];
  }).slice(0, 25);
}

// Artist and how much of a favourite they are.
const apple: [string, number][] = [["Daniel Caesar", 9], ["Frank Ocean", 8], ["SZA", 7], ["Steve Lacy", 5], ["Clairo", 5], ["Tyler, The Creator", 5],
  ["Radiohead", 4], ["The Strokes", 3], ["Phoebe Bridgers", 3], ["Laufey", 3], ["beabadoobee", 2], ["Bruno Mars", 2], ["Mac Miller", 4], ["Kendrick Lamar", 3]];
const spotify: [string, number][] = [["Radiohead", 8], ["Phoebe Bridgers", 7], ["Tame Impala", 7], ["SZA", 5], ["Arctic Monkeys", 5], ["Charli xcx", 5],
  ["Fleetwood Mac", 4], ["Daft Punk", 4], ["The Strokes", 4], ["Mitski", 4], ["Kendrick Lamar", 4], ["Frank Ocean", 3], ["Gorillaz", 3], ["The Smiths", 2]];

const catalogue = new Map<string, Song[]>();
for (const name of new Set([...apple, ...spotify].map(([a]) => a))) catalogue.set(name, await songsBy(name));

const library = (list: [string, number][]) => list.flatMap(([name, love]) =>
  catalogue.get(name)!.filter(() => random() < 0.8).map((s, i) => ({ ...s, plays: Math.floor((love * 14 * (0.4 + random())) / (1 + i * 0.22)) })));

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const date = (daysAgo: number) => `${new Date(Date.UTC(2026, 11, 20) - daysAgo * 864e5).toISOString().slice(0, 19)}Z`;
const tracks = library(apple).map((s, i) => `\t\t<key>${1000 + i}</key>
\t\t<dict>
\t\t\t<key>Track ID</key><integer>${1000 + i}</integer>
\t\t\t<key>Name</key><string>${esc(s.title)}</string>
\t\t\t<key>Artist</key><string>${esc(s.artist)}</string>
\t\t\t<key>Album</key><string>${esc(s.album)}</string>
\t\t\t<key>Genre</key><string>${esc(s.genre)}</string>
\t\t\t<key>Kind</key><string>Apple Music AAC audio file</string>
\t\t\t<key>Total Time</key><integer>${s.ms}</integer>${s.plays ? `
\t\t\t<key>Play Count</key><integer>${s.plays}</integer>
\t\t\t<key>Play Date UTC</key><date>${date(Math.floor(random() ** 3 * 600))}</date>` : ""}${random() < 0.35 ? `
\t\t\t<key>Skip Count</key><integer>${1 + Math.floor(random() * 9)}</integer>` : ""}${s.plays > 60 && random() < 0.5 ? "\n\t\t\t<key>Loved</key><true/>" : ""}
\t\t</dict>`);
writeFileSync("client/public/samples/apple-music.xml", `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple Computer//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>Major Version</key><integer>1</integer>
\t<key>Tracks</key>
\t<dict>
${tracks.join("\n")}
\t</dict>
</dict>
</plist>
`);

const streams = library(spotify).flatMap((s) => Array.from({ length: s.plays + Math.floor(random() * 4) }, (_, i) => {
  const played = i < s.plays;
  return {
    ts: date(random() ** 1.5 * 700), ms_played: played ? Math.round(s.ms * (0.7 + random() * 0.3)) : 4000 + Math.floor(random() * 20000),
    master_metadata_track_name: s.title, master_metadata_album_artist_name: s.artist, master_metadata_album_album_name: s.album, skipped: !played,
  };
})).sort((a, b) => a.ts.localeCompare(b.ts));
writeFileSync("client/public/samples/spotify.zip", zipSync(
  { "Spotify Extended Streaming History/Streaming_History_Audio_2025-2026_0.json": strToU8(JSON.stringify(streams)) }, { level: 9, mtime: "2026-12-20" }));
console.log(tracks.length, "Apple Music songs,", streams.length, "Spotify streams");

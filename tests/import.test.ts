import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { PlistError, PlistStream } from "../client/src/import/plist.ts";
import { readFiles } from "../client/src/import/read.ts";
import { albumKey, artistKey, titleKey } from "../shared/normalize.ts";

const xml = (tracks: string) => `<?xml version="1.0"?><!DOCTYPE plist PUBLIC "x" "y"><plist version="1.0"><dict><key>Tracks</key><dict>${tracks}</dict></dict></plist>`;
const song = (id: number, name: string, extra = "") => `<key>${id}</key><dict><key>Name</key><string>${name}</string><key>Artist</key><string>SZA</string><key>Album</key><string>SOS</string>${extra}</dict>`;

describe("matching keys", () => {
  it.each([
    [titleKey("Get You (feat. Kali Uchis)"), "get you"], [titleKey("Creep - Remastered 2011"), "creep"], [titleKey("(What's the Story)"), "what s the story"],
    [artistKey("Daniel Caesar & H.E.R."), "daniel caesar"], [artistKey("Beyoncé"), "beyonce"], [albumKey("Blonde (Deluxe)"), "blonde"], [titleKey("夜に駆ける"), "夜に駆ける"],
  ])("%s", (got, want) => expect(got).toBe(want));
});

describe("Apple Music export", () => {
  it("reads songs and plays, and skips podcasts", async () => {
    const file = new File([xml(song(1, "Kill Bill &amp; Co", "<key>Play Count</key><integer>9</integer><key>Skip Count</key><integer>2</integer><key>Total Time</key><integer>1000</integer><key>Genre</key><string>R&amp;B</string><key>Loved</key><true/><key>Play Date UTC</key><date>2026-10-01T05:00:00Z</date>") + song(2, "Talk", "<key>Podcast</key><true/>"))], "Library.xml");
    expect(await readFiles([file])).toEqual({ service: "apple", tracks: [{ title: "Kill Bill & Co", artist: "SZA", album: "SOS", genre: "R&B", plays: 9, skips: 2, listenedMs: 9000, loved: true, lastPlayed: "2026-10-01" }] });
  });
  it("gives the same answer wherever the file is split", () => {
    const text = xml(`<!-- hi -->${song(1, "<![CDATA[A & B]]>")}`);
    const parse = (cut: number) => { const p = new PlistStream(); p.write(text.slice(0, cut)); p.write(text.slice(cut)); return JSON.stringify(p.end()); };
    const whole = parse(0);
    expect(whole).toContain("A & B");
    for (let i = 1; i < text.length; i++) expect(parse(i)).toBe(whole);
  });
  it("refuses damaged files with a clear message", async () => {
    await expect(readFiles([new File([xml(song(1, "x")).slice(0, -20)], "Library.xml")])).rejects.toThrow(/ends early/);
    const p = new PlistStream();
    expect(() => p.write('<!DOCTYPE plist [<!ENTITY a "b">]>')).toThrow(PlistError);
  });
});

describe("Spotify export", () => {
  const play = { ts: "2026-01-01T10:00:00Z", ms_played: 60000, master_metadata_track_name: "Ivy", master_metadata_album_artist_name: "Frank Ocean", master_metadata_album_album_name: "Blonde" };
  it("reads the ZIP, counts plays over 30 s once, and ignores private files", async () => {
    const zip = zipSync({
      "Spotify Account Data/StreamingHistory_music_0.json": strToU8(JSON.stringify([{ endTime: "2026-01-01 10:00", artistName: "Frank Ocean", trackName: "Ivy", msPlayed: 60000 }])),
      "X/Streaming_History_Audio_2026.json": strToU8(JSON.stringify([play, { ...play, ts: "2026-01-02T10:00:00Z" }, { ...play, ts: "2026-01-03T10:00:00Z", ms_played: 5000 }])),
      "X/Payments.json": strToU8("{ not json"),
    });
    expect(await readFiles([new File([new Uint8Array(zip)], "my_spotify_data.zip")])).toEqual({
      service: "spotify", tracks: [{ title: "Ivy", artist: "Frank Ocean", album: "Blonde", genre: null, plays: 2, skips: 1, listenedMs: 125000, loved: false, lastPlayed: "2026-01-02" }] });
  });
  it("explains when there's no music", async () => {
    await expect(readFiles([new File(["[]"], "a.json")])).rejects.toThrow(/No music found/);
    await expect(readFiles([new File(["junk"], "a.zip")])).rejects.toThrow(/ZIP/);
  });
});

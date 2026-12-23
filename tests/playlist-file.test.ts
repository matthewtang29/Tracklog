import { expect, it } from "vitest";
import { playlistCsv } from "../client/src/playlistFile.ts";

it("writes a CSV that survives commas, quotes and accents", () => {
  expect(playlistCsv("Ana + Ben", [
    { title: 'Say "Yes", Please', artist: "Tyler, The Creator", album: null, from: 1 },
    { title: "Jóga", artist: "Björk", album: "Homogenic", from: null },
  ])).toBe('Track name,Artist name,Album,Playlist name\r\n"Say ""Yes"", Please","Tyler, The Creator",,Ana + Ben\r\nJóga,Björk,Homogenic,Ana + Ben\r\n');
});

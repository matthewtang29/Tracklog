import type { PlaylistTrack } from "../../shared/types.ts";

const cell = (s: string) => (/[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);

/** A CSV with the column names playlist tools look for. */
export function playlistCsv(name: string, tracks: PlaylistTrack[]): string {
  const rows = [["Track name", "Artist name", "Album", "Playlist name"], ...tracks.map((t) => [t.title, t.artist, t.album ?? "", name])];
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function download(name: string, content: Blob): void {
  const url = URL.createObjectURL(content);
  const a = document.createElement("a");
  a.href = url;
  a.download = name.replace(/[\\/:*?"<>|]+/g, " ").trim();
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

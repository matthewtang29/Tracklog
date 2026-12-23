// The two services spell the same song differently ("Get You (feat. Kali Uchis)"
// vs "Get You"), so everything is matched on a cleaned key instead of the raw text.

const clean = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** "Get You (feat. Kali Uchis)", "Get You - Remastered 2011" -> "get you" */
export function titleKey(title: string): string {
  const core = title
    .replace(/\s*[([].*?[)\]]/g, "")
    .replace(/\s+(feat|ft|featuring)\.?\s.*$/i, "")
    .replace(/\s+-\s+.*$/, "");
  return clean(core) || clean(title) || title.trim().toLowerCase();
}

/** "Daniel Caesar & H.E.R.", "Daniel Caesar, H.E.R." -> "daniel caesar" */
export function artistKey(artist: string): string {
  const main = artist.split(/\s*(?:,|&|\+|;|\/|\s(?:feat|ft|featuring)\.?\s|\sx\s|\swith\s)\s*/i)[0] ?? "";
  return clean(main) || clean(artist) || artist.trim().toLowerCase();
}

/** "Blonde (Deluxe)", "Blonde - EP" -> "blonde" */
export const albumKey = titleKey;

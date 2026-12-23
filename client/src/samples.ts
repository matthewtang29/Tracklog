import type { Service } from "../../shared/types.ts";
import { createBlend, joinBlend, saveSeat } from "./api.ts";
import { importFiles } from "./import/index.ts";
import type { ImportResult } from "./import/read.ts";

const FILES: Record<Service, string> = { apple: "apple-music.xml", spotify: "spotify.zip" };

/** A sample export goes through the same reader as a real one. */
export async function loadSample(service: Service): Promise<ImportResult> {
  const name = FILES[service];
  const res = await fetch(`/samples/${name}`).catch(() => null);
  if (!res?.ok) throw new Error("The sample didn’t load. Check your connection and try again.");
  return importFiles([new File([await res.blob()], name)]);
}

/** Blends the two samples. They never go on the public pond. Returns the blend's code. */
export async function blendSamples(): Promise<string> {
  const [apple, spotify] = await Promise.all([loadSample("apple"), loadSample("spotify")]);
  const seat = await createBlend({
    name: "Sample A", service: "apple", duck: { body: "cream", head: "mallard", bill: "amber", extra: "headphones" }, showInPond: false, tracks: apple.tracks,
  });
  saveSeat(seat);
  await joinBlend(seat.code, {
    name: "Sample B", service: "spotify", duck: { body: "sunny", head: "sunny", bill: "coral", extra: "scarf" }, showInPond: false, tracks: spotify.tracks,
  });
  return seat.code;
}

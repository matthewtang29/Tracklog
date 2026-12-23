import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from "obscenity";
import { z } from "zod";
import { BILLS, EXTRAS, FEATHERS, MAX_NAME, MAX_TRACKS, MIN_TRACKS, SERVICES, type Bill, type Feather } from "../shared/types.ts";

const profanity = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const keys = <K extends string>(o: Record<K, string>) => Object.keys(o) as [K, ...K[]];

// Control characters break Postgres text, and invisible ones can fake an empty name.
const text = (max: number) =>
  z.string().max(2000).transform((s) => s.replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu, "").replace(/\s+/g, " ").trim().slice(0, max));

const duckSchema = z.object({
  body: z.enum(keys<Feather>(FEATHERS)), head: z.enum(keys<Feather>(FEATHERS)),
  bill: z.enum(keys<Bill>(BILLS)), extra: z.enum(EXTRAS),
});
export const dressSchema = z.object({ duck: duckSchema, showInPond: z.boolean() });

export const joinSchema = z.object({
  name: text(200).pipe(z.string().min(1, "Give your duck a name.").max(MAX_NAME, `Keep the name to ${MAX_NAME} characters.`))
    .refine((n) => !profanity.hasMatch(n), "Pick a different name. This one is shown publicly."),
  service: z.enum(SERVICES),
  duck: duckSchema,
  showInPond: z.boolean(),
  tracks: z.array(z.object({
    title: text(300).pipe(z.string().min(1)),
    artist: text(300).pipe(z.string().min(1)),
    album: text(300).nullable().transform((a) => a || null),
    genre: text(100).nullable().transform((g) => g || null),
    plays: z.number().int().min(0).max(1_000_000),
    skips: z.number().int().min(0).max(1_000_000),
    listenedMs: z.number().int().min(0).max(1e12),
    loved: z.boolean(),
    lastPlayed: z.iso.date().nullable(),
  })).min(MIN_TRACKS, `That library has fewer than ${MIN_TRACKS} songs.`).max(MAX_TRACKS, "That library is too big to blend."),
});

export const codeSchema = z.string().regex(/^[a-z2-9]{10}$/);
export const cursorSchema = z.string().max(60)
  .regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?[+-]\d{2}(:\d{2})?_\d{1,9}$/)
  .refine((c) => !Number.isNaN(Date.parse(c.split("_")[0]!.replace(/([+-]\d{2})$/, "$1:00"))));

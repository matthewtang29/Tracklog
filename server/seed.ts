// Fills the local database with made-up pairs, for working on the pond's design.
import { FEATHERS, EXTRAS, BILLS, type Bill, type DuckLook, type Feather, type JoinInput } from "../shared/types.ts";
import { blendService } from "./blends.ts";
import { itunes } from "./catalog.ts";
import { migrate, openDb } from "./db.ts";

if (process.env.DATABASE_URL) throw new Error("The seed is made-up data. It only runs on the local embedded database.");
const db = await openDb();
await migrate(db);
const blends = blendService(db, itunes);
const albums = [["SOS", "SZA"], ["Blonde", "Frank Ocean"], ["Freudian", "Daniel Caesar"], ["Currents", "Tame Impala"], ["DAMN.", "Kendrick Lamar"],
  ["IGOR", "Tyler, The Creator"], ["Rumours", "Fleetwood Mac"], ["Brat", "Charli xcx"], ["Discovery", "Daft Punk"],
  ["Ctrl", "SZA"], ["Melodrama", "Lorde"], ["Channel Orange", "Frank Ocean"], ["Punisher", "Phoebe Bridgers"], ["Flower Boy", "Tyler, The Creator"],
  ["Renaissance", "Beyoncé"], ["Random Access Memories", "Daft Punk"], ["Lonerism", "Tame Impala"], ["Folklore", "Taylor Swift"]] as const;
const names = ["Ana", "Ben", "Chidi", "Dee", "Eli", "Fay", "Gus", "Hana", "Ivo", "Jo", "Kai", "Lu", "Max", "Noor", "Omar", "Pia", "Quin", "Rae",
  "Sol", "Tess", "Uma", "Vik", "Wren", "Xio", "Yuki", "Zed", "Amir", "Bea", "Cy", "Dara", "Emi", "Finn", "Gia", "Hugo", "Isla", "Jun"];
const at = <T>(list: readonly T[], i: number) => list[i % list.length]!;
const look = (i: number): DuckLook => ({
  body: at(Object.keys(FEATHERS) as Feather[], i * 3 + 2), head: at(Object.keys(FEATHERS) as Feather[], i * 7),
  bill: at(Object.keys(BILLS) as Bill[], i), extra: at(EXTRAS, i),
});
const song = (title: string, artist: string, album: string | null, plays: number) =>
  ({ title, artist, album, genre: null, plays, skips: plays % 5, listenedMs: plays * 200_000, loved: plays % 7 === 0, lastPlayed: null });
for (const [i, [album, artist]] of albums.entries()) {
  const make = (n: number): JoinInput => ({
    name: at(names, n), service: n % 2 ? "spotify" : "apple", duck: look(n), showInPond: true,
    tracks: [song("Shared song", artist, album, 90 + i * 7), ...Array.from({ length: 60 }, (_, k) => {
      const [title, by] = at(albums, n * 5 + k);
      return k % 3 ? song(`Song ${k}`, `Artist ${n}-${k % 11}`, null, 60 - k) : song(`Track ${(n + k) % 9}`, by, title, 30 - (k >> 1));
    })],
  });
  const { code } = await blends.create(make(i * 2));
  const { blend } = await blends.join(code, make(i * 2 + 1));
  console.log(album, blend.status === "complete" && blend.inPond ? "on the pond" : "no cover found");
}
await db.close();

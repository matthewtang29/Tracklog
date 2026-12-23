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
  ["IGOR", "Tyler, The Creator"], ["Rumours", "Fleetwood Mac"], ["Brat", "Charli xcx"], ["Discovery", "Daft Punk"]] as const;
const names = ["Ana", "Ben", "Chidi", "Dee", "Eli", "Fay", "Gus", "Hana", "Ivo", "Jo", "Kai", "Lu", "Max", "Noor", "Omar", "Pia", "Quin", "Rae"];
const at = <T>(list: readonly T[], i: number) => list[i % list.length]!;
const look = (i: number): DuckLook => ({
  body: at(Object.keys(FEATHERS) as Feather[], i * 3 + 2), head: at(Object.keys(FEATHERS) as Feather[], i * 7),
  bill: at(Object.keys(BILLS) as Bill[], i), extra: at(EXTRAS, i),
});
for (const [i, [album, artist]] of albums.entries()) {
  const make = (n: number): JoinInput => ({
    name: at(names, n), service: n % 2 ? "spotify" : "apple", duck: look(n), showInPond: true,
    tracks: [{ title: "Shared song", artist, album, plays: 3 + i }, ...Array.from({ length: 6 }, (_, k) => ({ title: `Song ${k}`, artist: `Artist ${n}-${k}`, album: null, plays: 2 }))],
  });
  const { code } = await blends.create(make(i * 2));
  const { blend } = await blends.join(code, make(i * 2 + 1));
  console.log(album, blend.status === "complete" && blend.inPond ? "on the pond" : "no cover found");
}
await db.close();

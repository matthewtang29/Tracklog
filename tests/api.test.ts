import { gzipSync } from "node:zlib";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../server/app.ts";
import { spaceArtists } from "../server/blends.ts";
import { migrate, removeOldInvites, openDb, openEmbedded, SQL, type Db } from "../server/db.ts";
import type { JoinInput, PlaylistTrack } from "../shared/types.ts";
import { fakeCatalog, filler, person, track } from "./helpers.ts";

let db: Db;
let app: ReturnType<typeof createApp>;
beforeAll(async () => {
  // CI sets TEST_DATABASE_URL to run the same tests on a real Postgres server.
  db = process.env.TEST_DATABASE_URL ? await openDb(process.env.TEST_DATABASE_URL) : await openEmbedded();
  await migrate(db);
  app = createApp(db, { catalog: fakeCatalog, writesPer10Min: 10_000 });
}, 60_000);
afterAll(() => db.close());
beforeEach(() => db.query("TRUNCATE blends, participants, participant_tracks, tracks, albums, artists RESTART IDENTITY CASCADE"));

const create = async (p: JoinInput) => (await request(app).post("/api/blends").send(p).expect(201)).body;
const join = (code: string, p: JoinInput) => request(app).post(`/api/blends/${code}/join`).send(p);
async function pair(a: JoinInput, b: JoinInput) {
  const ticket = await create(a);
  const res = await join(ticket.code, b).expect(200);
  return { ticket, blend: res.body.blend, joinTicket: res.body };
}

describe("matching", () => {
  it("matches the same album across services despite different spellings", async () => {
    const { blend } = await pair(
      person("Ana", [track("Get You (feat. Kali Uchis)", "Daniel Caesar", "Freudian", 9), ...filler("a")]),
      person("Ben", [track("Best Part", "Daniel Caesar & H.E.R.", "Freudian (Deluxe)", 4), ...filler("b")], { service: "spotify" }));
    expect(blend).toMatchObject({ status: "complete", matchKind: "album", album: { title: "Freudian" }, together: { artists: 1, albums: 1, topArtists: [{ name: "Daniel Caesar", plays: [9, 4] }] } });
  });

  it("picks the album both play, not one person's obsession", async () => {
    const { blend } = await pair(
      person("Ana", [track("x", "X", "Obsession", 900), track("y", "Y", "Common", 100), ...filler("a")]),
      person("Ben", [track("x", "X", "Obsession", 1), track("y", "Y", "Common", 90), ...filler("b", 9)]));
    expect(blend.album.title).toBe("Common");
  });

  it("names an artist without their guests, whichever song comes first", async () => {
    const { blend } = await pair(
      person("Ana", [track("DARE", "Gorillaz & De La Soul", null, 9), track("Feel Good Inc.", "Gorillaz", null, 2), ...filler("a")]),
      person("Ben", [track("DARE", "Gorillaz & De La Soul", null, 9), ...filler("b")]));
    expect(blend.together.topArtists[0].name).toBe("Gorillaz");
  });

  it("falls back to a shared artist when no album is shared", async () => {
    const { blend } = await pair(
      person("Ana", [track("one", "SZA", "Ctrl", 2), ...filler("a")]),
      person("Ben", [track("two", "SZA", "SOS", 9), ...filler("b")]));
    expect(blend).toMatchObject({ matchKind: "artist", album: { title: "SOS", artist: "SZA" } });
  });

  it("borrows the album when only one file names it", async () => {
    const { blend } = await pair(
      person("Ana", [track("Ivy", "Frank Ocean", null, 5), ...filler("a")]),
      person("Ben", [track("Ivy", "Frank Ocean", "Blonde", 5), ...filler("b")]));
    expect(blend).toMatchObject({ matchKind: "album", album: { title: "Blonde" } });
  });

  it("looks the album up when neither file names it", async () => {
    const { blend } = await pair(
      person("Ana", [track("Ivy", "Frank Ocean", null, 5), ...filler("a")]),
      person("Ben", [track("Ivy", "Frank Ocean", null, 5), ...filler("b")]));
    expect(blend).toMatchObject({ album: { title: "Looked Up", artist: "Frank Ocean" }, inPond: true });
  });

  it("scores identical taste 100 and slight overlap low", async () => {
    const same = filler("same");
    expect((await pair(person("A", same), person("B", same))).blend.score).toBe(100);
    const slight = await pair(
      person("A", [track("s", "S", "S", 1), track("a", "A", "A", 99), ...filler("a")]),
      person("B", [track("s", "S", "S", 1), track("b", "B", "B", 99), ...filler("b")]));
    expect(slight.blend.score).toBeLessThan(15);
  });

  it("builds a playlist: shared songs first, no repeats, 3 per artist", async () => {
    const lots = Array.from({ length: 6 }, (_, i) => track(`t${i}`, "Drake", "Views", 10 - i));
    const { blend } = await pair(
      person("Ana", [...lots, ...filler("a", 20)]), person("Ben", [track("t5", "Drake", "Views", 3), ...filler("b", 20)]));
    const list: PlaylistTrack[] = blend.playlist;
    expect(list).toHaveLength(43);
    expect(list[0]).toEqual({ title: "t5", artist: "Drake", album: "Views", from: null });
    expect(list.filter((t) => t.artist === "Drake")).toHaveLength(3);
    expect(new Set(list.map((t) => t.title)).size).toBe(43);
    expect(list.slice(1, 5).map((t) => t.from)).toEqual([1, 2, 1, 2]);
  });

  it("gives both people equal space, even when they share a lot", async () => {
    const both = filler("both", 80).map((t) => ({ ...t, plays: 9 }));
    const own = (who: string) => filler(who, 60).map((t) => ({ ...t, plays: 9 }));
    const { blend } = await pair(person("Ana", [...both, ...own("a")]), person("Ben", [...both, ...own("b")]));
    const count = (from: 1 | 2 | null) => blend.playlist.filter((t: PlaylistTrack) => t.from === from).length;
    expect([count(null), count(1), count(2)]).toEqual([20, 15, 15]);
  });

  it("leaves out songs played once by accident or mostly skipped", async () => {
    const real = (who: string) => filler(who, 40).map((t) => ({ ...t, plays: 5 }));
    const { blend } = await pair(
      person("Ana", [...filler("both"), ...real("a"), track("Accident", "Z1", null, 1), track("Annoying", "Z2", null, 8, { skips: 30 })]),
      person("Ben", [...filler("both"), ...real("b")]));
    const titles = blend.playlist.map((t: PlaylistTrack) => t.title);
    expect(titles).toHaveLength(50);
    expect(titles).not.toContain("Accident");
    expect(titles).not.toContain("Annoying");
  });

  it("changes the playlist each day, and only then", async () => {
    const own = (who: string) => filler(who, 60).map((t) => ({ ...t, plays: 9 }));
    const { ticket, blend } = await pair(person("Ana", [...filler("x"), ...own("a")]), person("Ben", [...filler("x"), ...own("b")]));
    const get = async () => (await request(app).get(`/api/blends/${ticket.code}`)).body;
    expect((await get()).playlist).toEqual(blend.playlist);
    await db.query("UPDATE blends SET results = jsonb_set(results, '{day}', '\"2020-01-01\"'), created_at = now()");
    expect((await get()).playlist).toEqual(blend.playlist); // same real day, same draw
    const tomorrow = await db.query<PlaylistTrack>(SQL.playlist, [1, "2030-01-01"]);
    expect(new Set(tomorrow.map((t) => t.title))).not.toEqual(new Set(blend.playlist.map((t: PlaylistTrack) => t.title)));
  });

  it("keeps songs by one artist apart", () => {
    const t = (artist: string) => ({ title: artist, artist, album: null, from: null });
    expect(spaceArtists([t("A"), t("A"), t("B"), t("C")]).map((x) => x.artist)).toEqual(["A", "B", "A", "C"]);
  });
});

describe("analysis", () => {
  it("works out every number from both full libraries", async () => {
    const hour = 3_600_000;
    const { blend } = await pair(
      person("Ana", [
        track("Get You", "Daniel Caesar", "Freudian", 100, { genre: "R&B", listenedMs: 7 * hour, lastPlayed: "2026-10-01", loved: true }),
        track("Old One", "Daniel Caesar", "Freudian", 50, { genre: "R&B", listenedMs: 3 * hour, lastPlayed: "2025-01-01", skips: 4 }),
        track("Unheard", "Quiet Band", "Q", 0, { genre: "Folk", listenedMs: 0 }),
        track("Anthem", "Only Ana", "OA", 50, { genre: "Pop", listenedMs: 0, lastPlayed: "2026-09-01" }), track("e", "E", null, 0, { listenedMs: 0 })]),
      person("Ben", [
        track("Get You (feat. Kali Uchis)", "Daniel Caesar", "Freudian", 10), track("Hit", "Only Ben", "OB", 30), ...filler("b", 4)]));
    const [ana, ben] = blend.analysis;
    expect(ana).toMatchObject({
      songs: 5, artists: 4, albums: 3, plays: 200, skips: 4, hours: 10, loved: 1, unplayed: 2,
      topArtists: [{ name: "Daniel Caesar", plays: 150 }, { name: "Only Ana", plays: 50 }],
      genres: [{ name: "R&B", percent: 75 }, { name: "Pop", percent: 25 }],
      forgotten: [{ title: "Old One", artist: "Daniel Caesar", plays: 50, lastPlayed: "2025-01-01" }],
      skipped: [{ title: "Old One", artist: "Daniel Caesar", skips: 4 }],
    });
    expect(ana.topSongs[0]).toEqual({ title: "Get You", artist: "Daniel Caesar", plays: 100 });
    expect(ana.topAlbums[0]).toEqual({ title: "Freudian", artist: "Daniel Caesar", plays: 150 });
    expect(ana.discover[0]).toEqual({ artist: "Only Ben", song: "Hit", plays: 30 });
    expect(ben.discover).toEqual([{ artist: "Only Ana", song: "Anthem", plays: 50 }]);
    expect(blend.together).toMatchObject({ songs: 1, artists: 1, albums: 1, topSongs: [{ title: "Get You", plays: [100, 10] }] });
  });

  it("blends a library that has no play counts", async () => {
    const saved = filler("same").map((t) => ({ ...t, plays: 0, listenedMs: 0 }));
    const { blend } = await pair(person("A", saved), person("B", filler("same")));
    expect(blend.score).toBe(100);
    expect(blend.analysis[0].topSongs).toEqual([]);
  });

  it("accepts a whole library, gzipped", async () => {
    const big = person("Ana", filler("a", 20_000));
    const res = await request(app).post("/api/blends").set("Content-Type", "application/json").set("Content-Encoding", "gzip")
      .serialize((b) => b as string).send(gzipSync(JSON.stringify(big)) as unknown as string).expect(201);
    const [n] = await db.query<{ n: number }>("SELECT count(*)::integer AS n FROM participant_tracks");
    expect([res.body.seat, n!.n]).toEqual([1, 20_000]);
  });
});

describe("joining", () => {
  it("lets a friend retry after no match", async () => {
    const { code } = await create(person("Ana", filler("a")));
    const res = await join(code, person("Ben", filler("b"))).expect(422);
    expect(res.body.error.code).toBe("no_match");
    expect((await request(app).get(`/api/blends/${code}`)).body.status).toBe("waiting");
    await join(code, person("Ben", [...filler("b"), ...filler("a", 1)])).expect(200);
  });

  it("gives the seat to only one of two friends joining at once", async () => {
    const { code } = await create(person("Ana", filler("a")));
    const results = await Promise.all([join(code, person("B", filler("a"))), join(code, person("C", filler("a")))]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it("never shows a waiting person's songs", async () => {
    const { code } = await create(person("Ana", filler("a")));
    const { body } = await request(app).get(`/api/blends/${code}`);
    expect(Object.keys(body).sort()).toEqual(["code", "people", "status"]);
  });
});

describe("pond", () => {
  const same = filler("same");
  it("shows a pair only when both agreed and the album is real", async () => {
    await pair(person("Ana", same), person("Ben", same));
    await pair(person("Shy", same, { showInPond: false }), person("Ben", same));
    const fake = [track("f", "Faker", "Fake Album", 50), ...filler("z")];
    await pair(person("Ana", fake), person("Troll", [track("f", "Faker", "Fake Album", 50), ...filler("q")]));
    const { body } = await request(app).get("/api/pond").expect(200);
    expect(body.total).toBe(1);
    expect(body.pairs.map((p: { people: { name: string }[] }) => p.people.map((x) => x.name))).toEqual([["Ana", "Ben"]]);
    expect(JSON.stringify(body)).not.toMatch(/token|code/i);
  });

  it("pages through every pair once", async () => {
    for (let i = 0; i < 26; i++) await pair(person(`P${i}`, same), person("Q", same));
    const first = (await request(app).get("/api/pond")).body;
    const second = (await request(app).get("/api/pond").query({ cursor: first.nextCursor }).expect(200)).body;
    const ids = [...first.pairs, ...second.pairs].map((p: { id: number }) => p.id);
    expect([first.pairs.length, second.pairs.length, new Set(ids).size, second.nextCursor]).toEqual([24, 2, 26, null]);
    expect(ids).toEqual([...ids].sort((a, b) => b - a));
  });
});

describe("dressing", () => {
  it("changes only your own duck, and the pair goes public once both say so", async () => {
    const same = filler("same");
    const { ticket, joinTicket } = await pair(person("Ana", same, { showInPond: false }), person("Ben", same, { showInPond: false }));
    const duck = { body: "rose", head: "ink", bill: "coral", extra: "sunhat" };
    const dress = (token: string, body: object) => request(app).patch(`/api/blends/${ticket.code}/duck`).set("Authorization", `Bearer ${token}`).send(body);
    const total = async () => (await request(app).get("/api/pond")).body.total;
    await dress("nope", { duck, showInPond: true }).expect(403);
    await dress(ticket.token, { duck: { ...duck, extra: "crown" }, showInPond: true }).expect(400);
    const first = (await dress(ticket.token, { duck, showInPond: true }).expect(200)).body;
    expect(first).toMatchObject({ inPond: false, people: [{ duck }, { duck: { body: "sunny" } }] });
    expect(await total()).toBe(0);
    expect((await dress(joinTicket.token, { duck, showInPond: true }).expect(200)).body.inPond).toBe(true);
    expect(await total()).toBe(1);
    await dress(ticket.token, { duck, showInPond: false }).expect(200);
    expect(await total()).toBe(0);
  });
});

describe("removing", () => {
  it("needs one of the two people's tokens and deletes everything", async () => {
    const same = filler("same");
    const { ticket, joinTicket } = await pair(person("Ana", same), person("Ben", same));
    await request(app).delete(`/api/blends/${ticket.code}`).expect(403);
    await request(app).delete(`/api/blends/${ticket.code}`).set("Authorization", "Bearer nope").expect(403);
    await request(app).delete(`/api/blends/${ticket.code}`).set("Authorization", `Bearer ${joinTicket.token}`).expect(204);
    await request(app).get(`/api/blends/${ticket.code}`).expect(404);
    expect(await db.query("SELECT 1 FROM participant_tracks")).toEqual([]);
  });
});

describe("bad input", () => {
  const ok = person("Ana", filler("a"));
  it.each([
    ["no songs", { ...ok, tracks: [] }],
    ["the same song 5 times", { ...ok, tracks: Array(5).fill(track("a", "b")) }],
    ["blank name", { ...ok, name: " \u200b " }],
    ["rude name", { ...ok, name: "fuck" }],
    ["unknown duck part", { ...ok, duck: { ...ok.duck, body: "url(evil)" } }],
    ["too many songs", { ...ok, tracks: filler("a", 100_001) }],
    ["an impossible date", { ...ok, tracks: [...filler("a"), track("a", "b", null, 1, { lastPlayed: "2026-02-31" })] }],
    ["negative plays", { ...ok, tracks: [...filler("a"), track("a", "b", null, -1)] }],
  ])("refuses %s", async (_label, body) => {
    await request(app).post("/api/blends").set("Content-Type", "application/json").set("Content-Encoding", "gzip")
      .serialize((x) => x as unknown as string).send(gzipSync(JSON.stringify(body))).expect(400);
  });

  it("handles odd text, broken JSON, and bad codes and cursors", async () => {
    await create(person("Zoë 🦆", [track("a\u0000b", "'; DROP TABLE blends;--", "()", 1), ...filler("a")]));
    await request(app).post("/api/blends").set("Content-Type", "application/json").send("{oops").expect(400);
    await request(app).get("/api/blends/NOPE").expect(404);
    await request(app).get("/api/pond?cursor=garbage").expect(400);
    await request(app).get("/api/pond?cursor=2026-99-99 00:00:00%2B00_1").expect(400);
    await request(app).get("/api/nope").expect(404);
  });

  it("limits how fast one visitor can create blends", async () => {
    const strict = createApp(db, { catalog: fakeCatalog, writesPer10Min: 1 });
    await request(strict).post("/api/blends").send(ok).expect(201);
    await request(strict).post("/api/blends").send(ok).expect(429);
  });
});

describe("running in public", () => {
  it("counts visitors by the host's address header, so one can't use up another's tries", async () => {
    const strict = createApp(db, { catalog: fakeCatalog, writesPer10Min: 1, ipHeader: "cf-connecting-ip" });
    const from = (ip: string) => request(strict).post("/api/blends").set("cf-connecting-ip", ip).send(person("Ana", filler("a")));
    expect([(await from("1.1.1.1")).status, (await from("1.1.1.1")).status, (await from("2.2.2.2")).status]).toEqual([201, 429, 201]);
  });

  it("refuses a small upload that unpacks into a huge one", async () => {
    const res = await request(app).post("/api/blends").set("Content-Type", "application/json").set("Content-Encoding", "gzip")
      .serialize((x) => x as unknown as string).send(gzipSync(Buffer.alloc(41 * 1024 * 1024, " ")));
    expect(res.status).toBe(413);
  });

  it("saves many libraries sent at once, and a bad one doesn't block the rest", async () => {
    const send = (body: object) => request(app).post("/api/blends").send(body);
    const all = await Promise.all([send(person("Ana", filler("a"))), send({}), send(person("Ben", filler("b"))), send(person("Cy", filler("c")))]);
    expect(all.map((r) => r.status)).toEqual([201, 400, 201, 201]);
  });

  it("deletes only invites that are over 30 days old", async () => {
    await request(app).post("/api/blends").send(person("Old", filler("a")));
    await db.query("UPDATE blends SET created_at = now() - interval '31 days'");
    const fresh = (await request(app).post("/api/blends").send(person("New", filler("b")))).body;
    await removeOldInvites(db);
    expect((await db.query<{ code: string }>("SELECT code FROM blends")).map((b) => b.code)).toEqual([fresh.code]);
  });
});

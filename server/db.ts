import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";

export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
}
export interface Db extends Queryable {
  /** Runs fn in one transaction: everything is saved, or nothing is. */
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  /** Runs a script of several statements, in one transaction. */
  script(sql: string): Promise<void>;
  close(): Promise<void>;
}

const path = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const loadSql = (name: string) => readFileSync(path(`./sql/${name}.sql`), "utf8");
export const SQL = {
  saveTracks: loadSql("save_tracks"), match: loadSql("match"), topSharedSong: loadSql("top_shared_song"),
  playlist: loadSql("playlist"), blend: loadSql("blend"), pond: loadSql("pond"),
  totals: loadSql("totals"), topArtists: loadSql("top_artists"), topSongs: loadSql("top_songs"), topAlbums: loadSql("top_albums"),
  genres: loadSql("genres"), forgotten: loadSql("forgotten"), skipped: loadSql("skipped"), discover: loadSql("discover"),
  togetherCounts: loadSql("together_counts"), togetherArtists: loadSql("together_artists"), togetherSongs: loadSql("together_songs"),
};

function openPostgres(connectionString: string): Db {
  const pool = new pg.Pool({ connectionString, max: 10, connectionTimeoutMillis: 10_000 });
  pool.on("error", (e) => console.error("Idle database connection failed:", e.message));
  const run = (c: pg.Pool | pg.PoolClient): Queryable => ({
    query: async <T>(sql: string, params: unknown[] = []) => (await c.query(sql, params)).rows as T[],
  });
  const tx: Db["tx"] = async (fn) => {
    const client = await pool.connect();
    let broken = false;
    try {
      await client.query("BEGIN");
      const result = await fn(run(client));
      await client.query("COMMIT");
      return result;
    } catch (e) {
      await client.query("ROLLBACK").catch(() => { broken = true; });
      throw e;
    } finally {
      client.release(broken);
    }
  };
  return { ...run(pool), tx, script: (sql) => tx(async (q) => { await q.query(sql); }), close: () => pool.end() };
}

/** Real Postgres compiled to WebAssembly: development and tests need no database install. */
export async function openEmbedded(dir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const lite = await PGlite.create(dir);
  return {
    query: async <T>(sql: string, params: unknown[] = []) => (await lite.query<T>(sql, params)).rows,
    tx: (fn) => lite.transaction((t) =>
      fn({ query: async <T>(sql: string, params: unknown[] = []) => (await t.query<T>(sql, params)).rows })),
    script: (sql) => lite.transaction(async (t) => { await t.exec(sql); }),
    close: () => lite.close(),
  };
}

export async function openDb(url = process.env.DATABASE_URL): Promise<Db> {
  if (url) return openPostgres(url);
  if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is required in production");
  return openEmbedded(path("../.data"));
}

/** Applies each new file in migrations/ once, in order. */
export async function migrate(db: Db): Promise<void> {
  await db.query("CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())");
  const done = new Set((await db.query<{ name: string }>("SELECT name FROM migrations")).map((r) => r.name));
  for (const file of readdirSync(path("./migrations")).filter((f) => /^\d+_\w+\.sql$/.test(f)).sort()) {
    if (done.has(file)) continue;
    await db.script(`${readFileSync(path(`./migrations/${file}`), "utf8")}\nINSERT INTO migrations (name) VALUES ('${file}');`);
  }
}

/** An invite nobody accepted in 30 days is deleted, with the library that came with it. */
export const removeOldInvites = (db: Db) =>
  db.query("DELETE FROM blends WHERE status = 'waiting' AND created_at < now() - interval '30 days'");

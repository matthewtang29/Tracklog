import { createApp } from "./app.ts";
import { migrate, openDb } from "./db.ts";

const db = await openDb();
await migrate(db);
const port = Number(process.env.PORT ?? 3000);
const server = createApp(db, { trustProxy: Number(process.env.TRUST_PROXY ?? 0) })
  .listen(port, () => console.log(`Pondmates API on http://localhost:${port}`));

// Hosts send SIGTERM before replacing the container: finish open requests first.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => server.close(async () => { await db.close(); process.exit(0); }));
}

import { createApp } from "./app.ts";
import { migrate, openDb, removeOldInvites } from "./db.ts";

const db = await openDb();
await migrate(db);
const port = Number(process.env.PORT ?? 3000);
const tidy = () => removeOldInvites(db).catch((e: Error) => console.warn("Tidying failed:", e.message));
void tidy();
setInterval(tidy, 24 * 60 * 60_000).unref();
const server = createApp(db, {
  trustProxy: Number(process.env.TRUST_PROXY ?? 0), ipHeader: process.env.CLIENT_IP_HEADER,
  origin: process.env.PUBLIC_URL ?? process.env.RENDER_EXTERNAL_URL ?? `http://localhost:${port}`,
})
  .listen(port, () => console.log(`Pondmates API on http://localhost:${port}`));

// Hosts send SIGTERM before replacing the container: finish open requests first.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => server.close(async () => { await db.close(); process.exit(0); }));
}

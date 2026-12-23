// The real app on an empty in-memory database, with Apple's catalogue faked.
import { createApp } from "../server/app.ts";
import { migrate, openEmbedded } from "../server/db.ts";
import { fakeCatalog } from "../tests/helpers.ts";
const db = await openEmbedded();
await migrate(db);
createApp(db, { catalog: fakeCatalog, writesPer10Min: 1000 }).listen(3100);

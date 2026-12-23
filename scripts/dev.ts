// One command for a second working copy: this copy's API on 3180 and its page on 5180, so both copies can run at once.
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
process.env.PORT = "3180"; // launchers set PORT to the page's port, which would clash
process.env.API_PORT = process.env.PORT;
await import("../server/index.ts");
const { createServer } = await import("vite");
const web = await createServer({ configFile: "vite.config.ts", server: { port: 5180, strictPort: true } });
await web.listen();
web.printUrls();

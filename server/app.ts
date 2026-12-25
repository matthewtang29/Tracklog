import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express, { type ErrorRequestHandler } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { ZodError } from "zod";
import { ApiError, blendService } from "./blends.ts";
import { itunes, type Catalog } from "./catalog.ts";
import type { Db } from "./db.ts";
import { libraryQueue, receiveLibrary } from "./uploads.ts";
import { codeSchema, cursorSchema, dressSchema, joinSchema } from "./validation.ts";

const DIST = fileURLToPath(new URL("../dist", import.meta.url));

export interface AppOptions {
  catalog?: Catalog; writesPer10Min?: number; trustProxy?: number;
  /** Header in which the host puts the visitor's address, for hosts that overwrite any fake one (Render: cf-connecting-ip). */
  ipHeader?: string;
  /** Public address, for link previews and the sitemap. */
  origin?: string;
}

export function createApp(db: Db, { catalog = itunes, writesPer10Min = 30, trustProxy = 0, ipHeader, origin = "http://localhost:3000" }: AppOptions = {}) {
  const app = express();
  const blends = blendService(db, catalog);
  app.set("trust proxy", trustProxy);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'"],
        connectSrc: ["'self'", "https://*.mzstatic.com"],  // covers, for the share picture
        imgSrc: ["'self'", "data:", "https://*.mzstatic.com"],
        styleSrc: ["'self'"], fontSrc: ["'self'"], workerSrc: ["'self'"],
        upgradeInsecureRequests: null,
      },
    },
  }));

  const api = express.Router();
  api.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
  const writes = rateLimit({
    windowMs: 10 * 60_000, limit: writesPer10Min, standardHeaders: true, legacyHeaders: false,
    keyGenerator: (req) => ipKeyGenerator((ipHeader && req.get(ipHeader)) || req.ip || ""),
    message: { error: { code: "slow_down", message: "Too many tries. Wait a few minutes and try again." } },
  });
  // Whole libraries are sent gzipped. The rate limit runs first, so floods are cheap to refuse.
  const queue = libraryQueue();
  const code = (raw: unknown) => {
    const parsed = codeSchema.safeParse(raw);
    if (!parsed.success) throw new ApiError(404, "not_found", "That blend doesn't exist. Check the link.");
    return parsed.data;
  };

  const bearer = (req: express.Request) => req.get("authorization")?.replace(/^Bearer /, "") ?? "";

  // Hosts poll this one. It leaves the database alone, so a free database can sleep.
  api.get("/up", (_req, res) => { res.json({ ok: true }); });
  api.get("/health", async (_req, res) => { await db.query("SELECT 1"); res.json({ ok: true }); });
  api.get("/pond", async (req, res) => {
    res.json(await blends.pond(req.query.cursor === undefined ? null : cursorSchema.parse(req.query.cursor)));
  });
  api.post("/blends", writes, ...receiveLibrary, async (req, res) => {
    res.status(201).json(await queue(req, res.locals.gzipped, (body) => blends.create(joinSchema.parse(body))));
  });
  api.get("/blends/:code", async (req, res) => { res.json(await blends.get(code(req.params.code))); });
  api.post("/blends/:code/join", writes, ...receiveLibrary, async (req, res) => {
    const blend = code(req.params.code);
    res.json(await queue(req, res.locals.gzipped, (body) => blends.join(blend, joinSchema.parse(body))));
  });
  api.patch("/blends/:code/duck", writes, express.json({ limit: "2kb" }), async (req, res) => {
    res.json(await blends.dress(code(req.params.code), bearer(req), dressSchema.parse(req.body)));
  });
  api.delete("/blends/:code", writes, async (req, res) => {
    await blends.remove(code(req.params.code), bearer(req));
    res.status(204).end();
  });
  api.use(() => { throw new ApiError(404, "not_found", "No such endpoint."); });
  app.use("/api", api);

  app.get("/robots.txt", (_req, res) => { res.type("text").send(`User-agent: *\nDisallow: /b/\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`); });
  app.get("/sitemap.xml", (_req, res) => {
    const pages = ["/", "/privacy", "/terms"].map((p) => `<url><loc>${origin}${p}</loc></url>`).join("");
    res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages}</urlset>`);
  });

  if (existsSync(DIST)) {
    const html = readFileSync(`${DIST}/index.html`, "utf8").replaceAll("__ORIGIN__", origin);
    app.use(express.static(DIST, { index: false, setHeaders: (res, file) => {
      if (/[\\/]assets[\\/]/.test(file)) res.set("Cache-Control", "public, max-age=31536000, immutable");
    } }));
    app.get("/{*path}", (req, res) => {
      if (req.path.startsWith("/b/")) res.set("X-Robots-Tag", "noindex"); // blends are only for people with the link
      res.set("Cache-Control", "no-cache").type("html").send(html);
    });
  }

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ApiError) return void res.status(err.status).json({ error: { code: err.code, message: err.message } });
    if (err instanceof ZodError) {
      return void res.status(400).json({ error: { code: "invalid", message: err.issues[0]?.message ?? "Invalid request." } });
    }
    const status = typeof err?.status === "number" && err.status < 500 ? err.status : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: { code: status === 500 ? "server" : "invalid",
      message: status === 500 ? "Something went wrong on our side. Try again." : "That request couldn't be read." } });
  };
  app.use(onError);
  return app;
}

import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import express, { type Request, type RequestHandler } from "express";
import { ApiError } from "./blends.ts";

const unzip = promisify(gunzip);
const MAX_UNPACKED = 40 * 1024 * 1024;
const MAX_WAITING = 8;

/** Receives the body exactly as sent. It stays compressed, so slow uploads cost little memory. */
export const receiveLibrary: RequestHandler[] = [
  (req, res, next) => {
    res.locals.gzipped = req.get("content-encoding") === "gzip";
    if (res.locals.gzipped) delete req.headers["content-encoding"];
    next();
  },
  express.raw({ type: () => true, limit: "8mb" }),
];

/**
 * Unpacks and saves one library at a time, in the order they arrived. A big library
 * takes a few hundred megabytes while it's read, and a small server has only 512.
 */
export function libraryQueue() {
  let last: Promise<unknown> = Promise.resolve();
  let waiting = 0;
  return async function <T>(req: Request, gzipped: boolean, use: (body: unknown) => Promise<T>): Promise<T> {
    if (waiting >= MAX_WAITING) throw new ApiError(503, "busy", "Lots of people are blending right now. Try again in a minute.");
    waiting++;
    const mine = last.then(async () => use(await unpack(req, gzipped)));
    last = mine.catch(() => {});
    try { return await mine; } finally { waiting--; }
  };
}

async function unpack(req: Request, gzipped: boolean): Promise<unknown> {
  const sent = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  req.body = undefined;
  try {
    return JSON.parse((gzipped ? await unzip(sent, { maxOutputLength: MAX_UNPACKED }) : sent).toString("utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ERR_BUFFER_TOO_LARGE") throw new ApiError(413, "too_big", "That library is too big to blend.");
    throw new ApiError(400, "invalid", "That request couldn't be read.");
  }
}

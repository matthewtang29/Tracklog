import { ImportError, readFiles } from "./read.ts";

self.onmessage = async (e: MessageEvent<File[]>) => {
  try {
    self.postMessage({ result: await readFiles(e.data) });
  } catch (err) {
    self.postMessage({ error: err instanceof ImportError ? err.message : "That file couldn't be read. Try another one." });
  }
};

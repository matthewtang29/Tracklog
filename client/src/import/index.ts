import type { ImportResult } from "./read.ts";

/** Reads the files on another thread, so a big library doesn't freeze the page. */
export function importFiles(files: File[]): Promise<ImportResult> {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  return new Promise<ImportResult>((resolve, reject) => {
    worker.onmessage = (e: MessageEvent<{ result?: ImportResult; error?: string }>) =>
      e.data.result ? resolve(e.data.result) : reject(new Error(e.data.error));
    worker.onerror = () => reject(new Error("That file couldn't be read. Try another one."));
    worker.postMessage(files);
  }).finally(() => worker.terminate());
}

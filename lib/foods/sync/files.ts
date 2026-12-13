import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import { dirname } from "node:path";
import { createInterface } from "node:readline";
import { PassThrough, Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import { createGunzip } from "node:zlib";

/**
 * Files of the Open Food Facts exports: downloaded to disk (resuming a broken download where it
 * stopped) and read back one line at a time, so even the full export (about 14 GB compressed)
 * never sits in memory.
 */

export const OFF_STATIC = "https://static.openfoodfacts.org/data";
export const userAgent = () => process.env.OFF_USER_AGENT || "Scale/1.0 (food diary)";

const exists = async (path: string) => (await stat(path).catch(() => null))?.size ?? null;

export interface Downloaded {
  path: string;
  /** When the server last changed the file (its Last-Modified), if it said. */
  modifiedAt: Date | null;
}

/**
 * Downloads `url` to `dest`, unless it is there already. An interrupted download is kept as
 * `dest.part` and continued with a Range request the next time; given the date the file had
 * (`version`), a file changed since is downloaded again from the start instead of mixed.
 */
export async function download(url: string, dest: string, log: (msg: string) => void = () => {}, onProgress?: () => void, version?: Date | null): Promise<Downloaded> {
  const done = await exists(dest);
  if (done !== null) return { path: dest, modifiedAt: (await stat(dest)).mtime };
  await mkdir(dirname(dest), { recursive: true });
  const part = `${dest}.part`;
  const have = (await exists(part)) ?? 0;
  const resume = have > 0 ? { Range: `bytes=${have}-`, ...(version ? { "If-Range": version.toUTCString() } : {}) } : {};
  const res = await fetch(url, { headers: { "User-Agent": userAgent(), ...resume }, redirect: "follow" });
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status}): ${url}`);
  const resumed = res.status === 206;
  const total = Number(res.headers.get("content-length") ?? NaN) + (resumed ? have : 0);
  log(`Downloading ${url}${resumed ? ` from byte ${have}` : ""}${Number.isFinite(total) ? ` (${(total / 1e6).toFixed(0)} MB)` : ""}`);
  // Says it is alive every half minute: a long download mustn't look like a dead run.
  let last = Date.now();
  const progress = new PassThrough();
  progress.on("data", () => {
    if (onProgress && Date.now() - last > 30_000) {
      last = Date.now();
      onProgress();
    }
  });
  await pipeline(Readable.fromWeb(res.body as WebReadableStream<Uint8Array>), progress, createWriteStream(part, { flags: resumed ? "a" : "w" }));
  const size = (await exists(part)) ?? 0;
  if (Number.isFinite(total) && size !== total) throw new Error(`Download incomplete: ${size} of ${total} bytes`);
  await rename(part, dest);
  const modified = res.headers.get("last-modified");
  return { path: dest, modifiedAt: modified ? new Date(modified) : null };
}

export const removeFile = (path: string) => rm(path, { force: true });

/**
 * The lines of a JSON Lines file (gzipped if it ends in .gz), numbered from 1, each parsed; a line
 * that isn't valid JSON comes back as undefined. `from` skips the lines before it unparsed.
 */
export async function* jsonLines(path: string, from = 1): AsyncGenerator<{ line: number; value: unknown }> {
  const raw = createReadStream(path);
  const input = path.endsWith(".gz") ? raw.pipe(createGunzip()) : raw;
  // A read or decompression error (a truncated file) must end the run, not look like its end.
  let failure: Error | null = null;
  const lines = createInterface({ input, crlfDelay: Infinity });
  const fail = (e: Error) => {
    failure ??= e;
    lines.close();
  };
  raw.on("error", fail);
  input.on("error", fail);
  let line = 0;
  try {
    for await (const text of lines) {
      line++;
      if (line < from || !text) continue;
      let value: unknown;
      try {
        value = JSON.parse(text);
      } catch {
        value = undefined;
      }
      yield { line, value };
    }
    if (failure) throw failure;
  } finally {
    lines.close();
    input.destroy();
  }
}

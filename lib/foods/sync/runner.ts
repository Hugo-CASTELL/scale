import { readFile, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { prisma } from "@/lib/db";
import type { FoodSyncRun } from "@/lib/generated/prisma/client";
import { mapOffProduct, type FoodDraft } from "../off";
import { nameRows, storeDrafts } from "../store";
import { parseCategoryTaxonomy, parseDeltaIndex, planDeltas } from "./feeds";
import { download, jsonLines, OFF_STATIC, removeFile, userAgent } from "./files";

/**
 * Imports Open Food Facts data into the catalogue, apart from searches: the full export once
 * (`importFull`), then the daily deltas (`syncDeltas`) and the category names (`syncTaxonomy`).
 *
 * Every run is recorded (FoodSyncRun). It commits a batch of products at a time, together with
 * how far it got, so an interrupted run resumes at its last batch: started again with the same
 * file, it picks up where it stopped. Foods it adds stay hidden from search until it finishes,
 * then appear all at once; foods it updates change one batch at a time, each one whole. Searches
 * never wait for it: it takes no lock but its own rows'.
 */

export type Log = (message: string) => void;

const BATCH = 1000;
/** A run that hasn't reported for this long is taken as dead: another may take over. */
const STALE_MS = 10 * 60 * 1000;
const TAXONOMY_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface RunOptions {
  log?: Log;
  /** Where downloads go: OFF_DATA_DIR, else .data/off in the working directory. */
  dataDir?: string;
  /** Stop between batches after this time; the run is left to resume. */
  deadline?: number;
  /** Read only this many lines (to try an import on part of a file): nothing is retired then. */
  limit?: number;
}

export class SyncBusyError extends Error {
  constructor(run: FoodSyncRun) {
    super(`Another synchronization is running (${run.kind} ${run.source}, since ${run.startedAt.toISOString()}).`);
  }
}

/**
 * OFF_IMPORT_COUNTRIES (e.g. "en:france,en:poland"): bulk imports keep only the products sold in
 * these countries, to save space. Unset: every country. Lookups by barcode aren't affected.
 */
function countryFilter(): ((raw: unknown) => boolean) | null {
  const wanted = new Set((process.env.OFF_IMPORT_COUNTRIES ?? "").split(",").map((c) => c.trim()).filter(Boolean));
  if (wanted.size === 0) return null;
  return (raw) => {
    const tags = raw && typeof raw === "object" ? (raw as { countries_tags?: unknown }).countries_tags : null;
    return Array.isArray(tags) && tags.some((t) => typeof t === "string" && wanted.has(t));
  };
}

export const dataDir = (opts: RunOptions) => opts.dataDir ?? process.env.OFF_DATA_DIR ?? join(process.cwd(), ".data", "off");

/** Any number, the same in every process: serializes claiming runs. */
const CLAIM_LOCK = 7_310_402;

/**
 * Starts a run of `kind` on `source`, or resumes the last one that didn't finish; with `once`,
 * returns null if that source was already imported (by another process, say). Refuses while
 * another run is alive. Atomic: two processes can't both claim.
 */
async function claimRun(kind: string, source: string, sourceTime: Date | null, once = false): Promise<FoodSyncRun | null> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CLAIM_LOCK})`;
    const alive = await tx.foodSyncRun.findFirst({ where: { status: "running", heartbeatAt: { gt: new Date(Date.now() - STALE_MS) } } });
    if (alive) throw new SyncBusyError(alive);
    if (once && (await tx.foodSyncRun.findFirst({ where: { kind, source, status: "succeeded" }, select: { id: true } }))) return null;
    const unfinished = await tx.foodSyncRun.findFirst({
      where: { kind, source, status: { in: ["running", "paused", "failed"] } },
      orderBy: { startedAt: "desc" },
    });
    if (unfinished) {
      return tx.foodSyncRun.update({ where: { id: unfinished.id }, data: { status: "running", error: null, heartbeatAt: new Date(), sourceTime: sourceTime ?? unfinished.sourceTime } });
    }
    return tx.foodSyncRun.create({ data: { kind, source, sourceTime, status: "running" } });
  });
}

/** Keeps a run alive while it does something long that isn't a batch (a download). */
const heartbeat = (run: FoodSyncRun) => () => {
  void prisma.foodSyncRun.update({ where: { id: run.id }, data: { heartbeatAt: new Date() } }).catch(() => {});
};

/** Records why a run stopped: paused (time budget) or failed. Either way the next run resumes it. */
async function failRun(run: FoodSyncRun, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const status = error instanceof SyncPausedError ? "paused" : "failed";
  await prisma.foodSyncRun.update({ where: { id: run.id }, data: { status, error: message.slice(0, 2000), heartbeatAt: new Date() } });
}

/** Thrown to stop a run between batches when its time is up: it resumes next time. */
export class SyncPausedError extends Error {
  constructor() {
    super("Paused: time limit reached, resumes on the next run.");
  }
}

/**
 * Imports the products of one JSON Lines file into `run`, from its checkpoint on. `complete` is
 * false when it stopped early (`limit`).
 */
async function importFile(run: FoodSyncRun, path: string, opts: RunOptions): Promise<{ complete: boolean }> {
  const log = opts.log ?? (() => {});
  const counts = { added: run.added, updated: run.updated, unchanged: run.unchanged, skipped: run.skipped, retired: run.retired };
  let batch: FoodDraft[] = [];
  let skippedInBatch = 0;
  let lastLine = run.checkpoint;
  const startedAt = Date.now();
  const startLine = run.checkpoint;
  if (run.checkpoint > 0) log(`Resuming at line ${run.checkpoint + 1}`);

  const flush = async () => {
    const drafts = batch;
    const skipped = skippedInBatch;
    batch = [];
    skippedInBatch = 0;
    const stored = await prisma.$transaction(
      async (tx) => {
        const result = await storeDrafts(tx, drafts, { runId: run.id, pending: true });
        await tx.foodSyncRun.update({
          where: { id: run.id },
          data: {
            checkpoint: lastLine,
            added: { increment: result.added },
            updated: { increment: result.updated },
            unchanged: { increment: result.unchanged },
            skipped: { increment: result.skipped + skipped },
            retired: { increment: result.retired },
            heartbeatAt: new Date(),
          },
        });
        return result;
      },
      { timeout: 120_000, maxWait: 30_000 },
    );
    counts.added += stored.added;
    counts.updated += stored.updated;
    counts.unchanged += stored.unchanged;
    counts.skipped += stored.skipped + skipped;
    counts.retired += stored.retired;
    const rate = Math.round(((lastLine - startLine) / Math.max(1, Date.now() - startedAt)) * 1000);
    log(`line ${lastLine}: ${counts.added} added, ${counts.updated} updated, ${counts.unchanged} unchanged, ${counts.retired} retired, ${counts.skipped} skipped (${rate} lines/s)`);
    if (opts.deadline && Date.now() > opts.deadline) throw new SyncPausedError();
  };

  let complete = true;
  const inCountries = countryFilter();
  for await (const { line, value } of jsonLines(path, run.checkpoint + 1)) {
    lastLine = line;
    const draft = !inCountries || inCountries(value) ? mapOffProduct(value) : null;
    if (draft) batch.push(draft);
    else skippedInBatch++;
    if (batch.length + skippedInBatch >= BATCH) await flush();
    if (opts.limit && line - startLine >= opts.limit) {
      complete = false;
      break;
    }
  }
  if (batch.length + skippedInBatch > 0) await flush();
  return { complete };
}

/**
 * Finishes a run: its new foods become searchable, all at once. A full import that read the whole
 * export also retires the products the export no longer has (deleted, or no longer loggable).
 */
async function publishRun(run: FoodSyncRun, retireUnseen: boolean, log: Log): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      const shown = await tx.$executeRaw`UPDATE "Food" SET "pendingRunId" = NULL WHERE "pendingRunId" = ${run.id}::uuid`;
      let retired = 0;
      if (retireUnseen && run.sourceTime) {
        const [{ active, seen }] = await tx.$queryRaw<{ active: number; seen: number }[]>`
          SELECT count(*)::int AS "active", count(*) FILTER (WHERE "syncRunId" = ${run.id}::uuid)::int AS "seen"
          FROM "Food" WHERE "source" = 'off' AND "retiredAt" IS NULL`;
        // A short or broken export must not retire the catalogue: only when it has most of it.
        if (seen >= active * 0.5) {
          retired = await tx.$executeRaw`
            UPDATE "Food" SET "retiredAt" = now()
            WHERE "source" = 'off' AND "retiredAt" IS NULL AND "syncRunId" IS DISTINCT FROM ${run.id}::uuid
              AND ("sourceUpdatedAt" IS NULL OR "sourceUpdatedAt" < ${run.sourceTime})`;
        } else {
          log(`Not retiring anything: the export had ${seen} of ${active} stored products.`);
        }
      }
      await tx.foodSyncRun.update({
        where: { id: run.id },
        data: { status: "succeeded", finishedAt: new Date(), heartbeatAt: new Date(), retired: { increment: retired } },
      });
      log(`Published ${shown} new foods${retired ? `, retired ${retired} the source no longer has` : ""}.`);
    },
    { timeout: 30 * 60_000, maxWait: 30_000 },
  );
}

/** Runs `work` on a claimed run, recording a failure (or a pause) so the next run resumes it. */
async function withRun<T>(run: FoodSyncRun, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    await failRun(run, error);
    throw error;
  }
}

/** The full export to import, with its date: a local file, or where the download goes. */
async function fullExport(opts: RunOptions & { file?: string; url?: string }): Promise<{ path: string; time: Date | null; url: string | null }> {
  if (opts.file) {
    return { path: opts.file, time: (await stat(opts.file)).mtime, url: null };
  }
  const url = opts.url ?? `${OFF_STATIC}/openfoodfacts-products.jsonl.gz`;
  const head = await fetch(url, { method: "HEAD", headers: { "User-Agent": userAgent() }, redirect: "follow" });
  if (!head.ok) throw new Error(`Open Food Facts export unavailable (${head.status})`);
  const modified = head.headers.get("last-modified");
  const time = modified ? new Date(modified) : new Date();
  // Named by date: a resumed run keeps reading the file it started with, even after a newer export.
  const unfinished = await prisma.foodSyncRun.findFirst({ where: { kind: "full", status: { in: ["running", "paused", "failed"] } }, orderBy: { startedAt: "desc" } });
  const path = unfinished?.source.endsWith(".jsonl.gz") ? unfinished.source : join(dataDir(opts), `openfoodfacts-products-${time.toISOString().slice(0, 10)}.jsonl.gz`);
  return { path, time: unfinished?.sourceTime ?? time, url };
}

/** Imports the full Open Food Facts export (or a local copy of it). */
export async function importFull(opts: RunOptions & { file?: string; url?: string } = {}): Promise<FoodSyncRun> {
  const log = opts.log ?? (() => {});
  const { path, time, url } = await fullExport(opts);
  const run = (await claimRun("full", path, time))!;
  log(`Full import of ${path} (run ${run.id})`);
  return withRun(run, async () => {
    if (url) await download(url, path, log, heartbeat(run), run.sourceTime);
    const { complete } = await importFile(run, path, opts);
    await publishRun(run, complete && !opts.limit, log);
    return prisma.foodSyncRun.findUniqueOrThrow({ where: { id: run.id } });
  });
}

/** Where the catalogue stands: the end of the newest data applied (export or delta), if any. */
async function syncCursor(): Promise<Date | null> {
  const last = await prisma.foodSyncRun.findFirst({ where: { kind: { in: ["full", "delta"] }, status: "succeeded", sourceTime: { not: null } }, orderBy: { sourceTime: "desc" } });
  return last?.sourceTime ?? null;
}

/**
 * Applies the daily deltas published since the last sync, oldest first, each as its own run.
 * Without any sync yet, applies all the deltas still published (about two weeks of changes).
 */
export async function syncDeltas(opts: RunOptions = {}): Promise<FoodSyncRun[]> {
  const log = opts.log ?? (() => {});
  const res = await fetch(`${OFF_STATIC}/delta/index.txt`, { headers: { "User-Agent": userAgent() }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Delta index unavailable (${res.status})`);
  const cursor = await syncCursor();
  const plan = planDeltas(parseDeltaIndex(await res.text()), cursor);
  if (plan.gapFrom) log(`Warning: the deltas published don't reach back to ${plan.gapFrom.toISOString()}; changes in between are missing until the next full import.`);
  if (plan.files.length === 0) log("The catalogue is up to date.");
  const runs: FoodSyncRun[] = [];
  for (const file of plan.files) {
    const path = join(dataDir(opts), "delta", file.name);
    const run = await claimRun("delta", file.name, file.end, true);
    if (!run) continue;
    log(`Delta ${file.name} (${file.start.toISOString()} to ${file.end.toISOString()})`);
    runs.push(
      await withRun(run, async () => {
        await download(`${OFF_STATIC}/delta/${file.name}`, path, log, heartbeat(run));
        await importFile(run, path, { ...opts, limit: undefined });
        await publishRun(run, false, log);
        return prisma.foodSyncRun.findUniqueOrThrow({ where: { id: run.id } });
      }),
    );
    await removeFile(path);
  }
  return runs;
}

const TAXONOMY_URL = `${OFF_STATIC}/taxonomies/categories.json`;

/** Replaces the category names with the current taxonomy's, if a week old (or `force`). */
export async function syncTaxonomy(opts: RunOptions & { force?: boolean } = {}): Promise<FoodSyncRun | null> {
  const log = opts.log ?? (() => {});
  const last = await prisma.foodSyncRun.findFirst({ where: { kind: "taxonomy", status: "succeeded" }, orderBy: { startedAt: "desc" } });
  if (!opts.force && last && Date.now() - last.startedAt.getTime() < TAXONOMY_MAX_AGE_MS) return null;
  const run = (await claimRun("taxonomy", TAXONOMY_URL, null))!;
  return withRun(run, async () => {
    const path = join(dataDir(opts), "categories.json");
    await removeFile(path);
    const { modifiedAt } = await download(TAXONOMY_URL, path, log, heartbeat(run));
    const rows = parseCategoryTaxonomy(JSON.parse(await readFile(path, "utf8")));
    if (rows.length < 1000) throw new Error(`The category taxonomy looks wrong (${rows.length} names): kept the current one.`);
    await prisma.$transaction(
      async (tx) => {
        await tx.foodCategoryName.deleteMany();
        for (let i = 0; i < rows.length; i += 5000) await tx.foodCategoryName.createMany({ data: rows.slice(i, i + 5000) });
      },
      { timeout: 120_000 },
    );
    await removeFile(path);
    log(`Category names: ${rows.length}.`);
    return prisma.foodSyncRun.update({ where: { id: run.id }, data: { status: "succeeded", finishedAt: new Date(), sourceTime: modifiedAt, added: rows.length, checkpoint: rows.length } });
  });
}

/**
 * Normalizes the names of foods stored before multilingual search (the migration indexed them
 * roughly, as language "und"): cheap when there is nothing to do.
 */
export async function reindexLegacyNames(log: Log = () => {}): Promise<number> {
  const legacy = await prisma.foodName.findMany({ where: { lang: "und" }, select: { foodId: true, food: { select: { name: true, brand: true, lang: true } } } });
  for (const { foodId, food } of legacy) {
    const rows = nameRows(foodId, { names: [{ lang: food.lang ?? "xx", name: food.name }], brand: food.brand });
    await prisma.$transaction([prisma.foodName.deleteMany({ where: { foodId, lang: "und" } }), prisma.foodName.createMany({ data: rows, skipDuplicates: true })]);
  }
  if (legacy.length > 0) log(`Reindexed ${legacy.length} older foods.`);
  return legacy.length;
}

/** The daily job: category names when stale, then the deltas. */
export async function syncAll(opts: RunOptions = {}) {
  await reindexLegacyNames(opts.log);
  const taxonomy = await syncTaxonomy(opts);
  const deltas = await syncDeltas(opts);
  return { taxonomy, deltas };
}

/** The latest runs, for `foods:status` and monitoring. */
export async function syncStatus() {
  const [runs, foods] = await Promise.all([
    prisma.foodSyncRun.findMany({ orderBy: { startedAt: "desc" }, take: 10 }),
    prisma.$queryRaw<{ visible: number; pending: number; retired: number; names: number }[]>`
      SELECT count(*) FILTER (WHERE "retiredAt" IS NULL AND "pendingRunId" IS NULL)::int AS "visible",
             count(*) FILTER (WHERE "pendingRunId" IS NOT NULL)::int AS "pending",
             count(*) FILTER (WHERE "retiredAt" IS NOT NULL)::int AS "retired",
             (SELECT count(*) FROM "FoodName")::int AS "names"
      FROM "Food"`,
  ]);
  return { foods: foods[0], cursor: await syncCursor(), runs };
}

export const runLabel = (run: FoodSyncRun) => `${run.kind} ${basename(run.source)}`;

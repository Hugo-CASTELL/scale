import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { parseArgs } from "node:util";
import { createGzip } from "node:zlib";
import { prisma } from "@/lib/db";
import { dataDir, importFull, runLabel, syncAll, syncStatus, syncTaxonomy, type Log } from "./runner";

/**
 * pnpm foods:import   the full Open Food Facts export (first time, then now and then)
 * pnpm foods:sync     category names when stale, then the daily deltas (schedule it daily)
 * pnpm foods:status   the catalogue and the latest runs
 * pnpm foods:export   the catalogue's Open Food Facts data, as ODbL asks to offer it
 * pnpm foods:search   try a search as the app runs it
 */

const HELP = `Usage: pnpm foods:<command> [options]

  import [--file <path>] [--url <url>] [--limit <lines>]
      Import the full Open Food Facts export (about 14 GB compressed), downloading it to
      OFF_DATA_DIR (default .data/off) unless --file names a local copy. Interrupted, it resumes
      where it stopped when run again. --limit reads only that many lines (a trial).
  sync
      Refresh the category names (weekly) and apply the daily deltas published since the last
      import. Run it once a day (cron, a scheduler, or GET /api/cron/foods).
  taxonomy
      Refresh the category names now.
  status
      Show the catalogue's size and the latest runs.
  search <query> [--locale <en|fr|pl>]
      Run a search as the app does, with timings.
  export [--out <path>]
      Write the foods imported from Open Food Facts, as stored, to a gzipped JSON Lines file
      (default .data/off/scale-foods-odbl.jsonl.gz), to share under the ODbL.`;

const log: Log = (message) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${message}`);

async function exportCatalogue(out: string) {
  await mkdir(dirname(out), { recursive: true });
  let count = 0;
  async function* rows() {
    let after: string | undefined;
    for (;;) {
      const batch = await prisma.food.findMany({
        where: { source: "off", ...(after ? { id: { gt: after } } : {}) },
        orderBy: { id: "asc" },
        take: 1000,
        include: { names: { select: { lang: true, name: true } } },
        omit: { createdById: true, syncRunId: true, pendingRunId: true },
      });
      if (batch.length === 0) return;
      after = batch.at(-1)!.id;
      for (const food of batch) {
        count++;
        // Our own ids mean nothing outside: the barcode identifies a product.
        yield `${JSON.stringify({ ...food, id: undefined })}\n`;
      }
    }
  }
  await pipeline(Readable.from(rows()), createGzip(), createWriteStream(out));
  log(`Wrote ${count} foods to ${out}. Share it with the notice: "Contains information from Open Food Facts, made available under the Open Database License (ODbL)."`);
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { locale: { type: "string" }, file: { type: "string" }, url: { type: "string" }, limit: { type: "string" }, out: { type: "string" }, help: { type: "boolean", short: "h" } },
  });
  const [command] = positionals;
  const limit = values.limit ? Number(values.limit) : undefined;
  if (limit !== undefined && !(Number.isInteger(limit) && limit > 0)) throw new Error("--limit must be a positive whole number.");

  switch (command) {
    case "import": {
      const run = await importFull({ log, file: values.file && resolve(values.file), url: values.url, limit });
      log(`Done: ${run.added} added, ${run.updated} updated, ${run.unchanged} unchanged, ${run.retired} retired, ${run.skipped} skipped.`);
      break;
    }
    case "sync": {
      const { taxonomy, deltas } = await syncAll({ log });
      log(`Done: ${taxonomy ? "category names refreshed, " : ""}${deltas.length} delta(s) applied.`);
      break;
    }
    case "taxonomy":
      await syncTaxonomy({ log, force: true });
      break;
    case "status": {
      const { foods, cursor, runs } = await syncStatus();
      console.log(`Foods: ${foods.visible} searchable, ${foods.pending} waiting for their import to finish, ${foods.retired} retired; ${foods.names} names.`);
      console.log(`Up to date with Open Food Facts as of: ${cursor?.toISOString() ?? "never synchronized"}`);
      for (const r of runs) {
        console.log(`${r.startedAt.toISOString()}  ${r.status.padEnd(9)} ${runLabel(r)}  +${r.added} ~${r.updated} =${r.unchanged} -${r.retired} skipped ${r.skipped}${r.error ? `  (${r.error})` : ""}`);
      }
      break;
    }
    case "search": {
      const [{ searchFoods }, { searchFoodIds }] = await Promise.all([import("../data"), import("../search")]);
      const query = positionals.slice(1).join(" ");
      const locale = values.locale ?? "en";
      await prisma.$queryRaw`SELECT 1`;
      let started = performance.now();
      const foods = await searchFoods(query, locale);
      const first = performance.now() - started;
      started = performance.now();
      await searchFoodIds(query, locale);
      console.log(`${foods.length} results in ${Math.round(first)} ms (ranking alone, again: ${Math.round(performance.now() - started)} ms)`);
      for (const f of foods) console.log(`  ${f.name}${f.brand ? ` · ${f.brand}` : ""}  ${f.nutrients.kcal ?? "?"} kcal/100${f.basis}  (${f.barcode})`);
      break;
    }
    case "export":
      await exportCatalogue(values.out ? resolve(values.out) : resolve(dataDir({}), "scale-foods-odbl.jsonl.gz"));
      break;
    default:
      console.log(HELP);
      process.exitCode = command && !values.help ? 1 : 0;
  }
}

try {
  await main();
} catch (error) {
  log(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { normalizeSearch } from "./normalize";
import { CORE_NUTRIENTS } from "./nutrients";
import type { FoodDraft } from "./off";

/**
 * Writes Open Food Facts products to the catalogue in batches, for the bulk import, the daily
 * synchronization and single lookups alike. A batch is one transaction: a food is never visible
 * without its names. Products are keyed by barcode, so nothing is ever imported twice, and a
 * stored product is only rewritten when the source changed it since.
 */

/** A Prisma transaction client (what `$transaction` hands its callback). */
export type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

export interface StoreOptions {
  /** The synchronization run writing, if any: it marks what it saw, to retire what it didn't. */
  runId: string | null;
  /** Hide new foods until the run publishes them (bulk and daily imports); false shows them at once. */
  pending: boolean;
  now?: Date;
}

export interface StoreCounts {
  added: number;
  updated: number;
  unchanged: number;
  /** Products the source now marks obsolete. */
  retired: number;
  /** Obsolete products not imported in bulk, and duplicates within the batch. */
  skipped: number;
}

/** A time-ordered UUID (version 7), like the ids Prisma gives the rows it creates. */
export function uuidv7(now = Date.now()): string {
  const bytes = randomBytes(16);
  bytes.writeUIntBE(now, 0, 6);
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Columns written from a draft, with their SQL types (for jsonb_to_recordset). */
const COLUMNS = {
  id: "uuid",
  name: "text",
  lang: "text",
  brand: "text",
  barcode: "text",
  imageUrl: "text",
  basis: "text",
  servingSize: "float8",
  servingLabel: "text",
  packageLabel: "text",
  ...(Object.fromEntries(CORE_NUTRIENTS.map((k) => [k, "float8"])) as Record<(typeof CORE_NUTRIENTS)[number], "float8">),
  micros: "jsonb",
  nutrientCount: "int4",
  ingredients: "jsonb",
  categories: "text[]",
  allergens: "text[]",
  nutriscore: "text",
  novaGroup: "int4",
  popularity: "int4",
  completeness: "float8",
  source: "text",
  sourceId: "text",
  sourceUrl: "text",
  sourceUpdatedAt: "timestamp(3)",
  sourceRevision: "int4",
  syncRunId: "uuid",
  syncedAt: "timestamp(3)",
  pendingRunId: "uuid",
  retiredAt: "timestamp(3)",
  updatedAt: "timestamp(3)",
} as const;
type Column = keyof typeof COLUMNS;
type Row = Record<Column, unknown>;

const q = (c: string) => `"${c}"`;
const NAMES = Object.keys(COLUMNS) as Column[];
const RECORD = NAMES.map((c) => `${q(c)} ${COLUMNS[c]}`).join(", ");
const INSERT_SQL = `INSERT INTO "Food" (${NAMES.map(q).join(", ")})
  SELECT ${NAMES.map(q).join(", ")} FROM jsonb_to_recordset($1::jsonb) AS x(${RECORD})
  ON CONFLICT ("barcode") DO NOTHING
  RETURNING "id", "barcode"`;
const UPDATED = NAMES.filter((c) => c !== "id" && c !== "barcode");
const UPDATE_SQL = `UPDATE "Food" AS f SET ${UPDATED.map((c) => `${q(c)} = x.${q(c)}`).join(", ")}
  FROM jsonb_to_recordset($1::jsonb) AS x(${RECORD})
  WHERE f."id" = x."id"`;
const NAMES_SQL = `INSERT INTO "FoodName" ("foodId", "lang", "name", "norm", "search")
  SELECT "foodId", "lang", "name", "norm", "search" FROM jsonb_to_recordset($1::jsonb) AS x("foodId" uuid, "lang" text, "name" text, "norm" text, "search" text)`;

function toRow(d: FoodDraft, id: string, opts: StoreOptions, now: Date): Row {
  const nutrients = Object.fromEntries(CORE_NUTRIENTS.map((k) => [k, d.nutrients[k]]));
  return {
    id,
    name: d.name,
    lang: d.lang,
    brand: d.brand,
    barcode: d.barcode,
    imageUrl: d.imageUrl,
    basis: d.basis,
    servingSize: d.servingSize,
    servingLabel: d.servingLabel,
    packageLabel: d.packageLabel,
    ...(nutrients as Record<(typeof CORE_NUTRIENTS)[number], number | null>),
    micros: Object.keys(d.nutrients.micros).length > 0 ? d.nutrients.micros : null,
    nutrientCount: d.nutrientCount,
    ingredients: d.ingredients,
    categories: d.categories,
    allergens: d.allergens,
    nutriscore: d.nutriscore,
    novaGroup: d.novaGroup,
    popularity: d.popularity,
    completeness: d.completeness,
    source: d.source,
    sourceId: d.sourceId,
    sourceUrl: d.sourceUrl,
    sourceUpdatedAt: d.sourceUpdatedAt?.toISOString() ?? null,
    sourceRevision: d.sourceRevision,
    syncRunId: opts.runId,
    syncedAt: now.toISOString(),
    pendingRunId: opts.pending ? opts.runId : null,
    retiredAt: d.obsolete ? now.toISOString() : null,
    updatedAt: now.toISOString(),
  };
}

/** The rows indexing a food's names: one per language, each with the brand for matching. */
export function nameRows(foodId: string, d: Pick<FoodDraft, "names" | "brand">) {
  const brand = d.brand ? normalizeSearch(d.brand) : "";
  return d.names.flatMap(({ lang, name }) => {
    const norm = normalizeSearch(name);
    return norm ? [{ foodId, lang, name, norm, search: brand && !norm.includes(brand) ? `${norm} ${brand}` : norm }] : [];
  });
}

interface Existing {
  id: string;
  barcode: string;
  source: string;
  sourceUpdatedAt: Date | null;
  sourceRevision: number | null;
  pendingRunId: string | null;
  retiredAt: Date | null;
}

/** Whether the incoming product is newer than the stored one (by revision, else by date). */
function isNewer(d: FoodDraft, e: Existing): boolean {
  if (d.sourceRevision !== null && e.sourceRevision !== null) return d.sourceRevision > e.sourceRevision;
  if (d.sourceUpdatedAt && e.sourceUpdatedAt) return d.sourceUpdatedAt > e.sourceUpdatedAt;
  return true;
}

/**
 * Stores a batch inside the given transaction and returns what it did, with the id of every
 * product stored (or already there) by barcode.
 */
export async function storeDrafts(tx: Tx, drafts: FoodDraft[], opts: StoreOptions): Promise<StoreCounts & { ids: Map<string, string> }> {
  const now = opts.now ?? new Date();
  const counts: StoreCounts = { added: 0, updated: 0, unchanged: 0, retired: 0, skipped: 0 };
  const ids = new Map<string, string>();

  // One product per barcode: the latest edit wins.
  const byCode = new Map<string, FoodDraft>();
  for (const d of drafts) {
    const seen = byCode.get(d.barcode);
    if (seen) counts.skipped++;
    if (!seen || (d.sourceUpdatedAt?.getTime() ?? 0) >= (seen.sourceUpdatedAt?.getTime() ?? 0)) byCode.set(d.barcode, d);
  }
  if (byCode.size === 0) return { ...counts, ids };

  const existing = await tx.$queryRawUnsafe<Existing[]>(
    `SELECT "id", "barcode", "source", "sourceUpdatedAt", "sourceRevision", "pendingRunId", "retiredAt" FROM "Food" WHERE "barcode" = ANY($1::text[])`,
    [...byCode.keys()],
  );
  const stored = new Map(existing.map((e) => [e.barcode, e]));

  const inserts: Row[] = [];
  const updates: Row[] = [];
  const names: ReturnType<typeof nameRows> = [];
  const seenIds: string[] = [];
  const publishIds: string[] = [];

  for (const d of byCode.values()) {
    const e = stored.get(d.barcode);
    if (!e) {
      // An obsolete product isn't worth importing in bulk; one someone scanned is (stored retired).
      if (d.obsolete && opts.pending) {
        counts.skipped++;
        continue;
      }
      const id = uuidv7(now.getTime());
      inserts.push(toRow(d, id, opts, now));
      continue;
    }
    ids.set(d.barcode, e.id);
    // Someone else's food (a user's own) is never overwritten by the source.
    if (e.source !== "off") {
      counts.unchanged++;
      continue;
    }
    if (isNewer(d, e) || (d.obsolete && !e.retiredAt)) {
      const row = toRow(d, e.id, opts, now);
      // A food already shown stays shown; one waiting for a run waits for this one (or none).
      row.pendingRunId = e.pendingRunId && opts.pending ? opts.runId : null;
      if (d.obsolete && e.retiredAt) row.retiredAt = e.retiredAt.toISOString();
      updates.push(row);
      names.push(...nameRows(e.id, d));
      if (d.obsolete) counts.retired++;
      else counts.updated++;
    } else {
      counts.unchanged++;
      if (opts.runId) seenIds.push(e.id);
      if (e.pendingRunId && !opts.pending) publishIds.push(e.id);
    }
  }

  if (inserts.length > 0) {
    const created = await tx.$queryRawUnsafe<{ id: string; barcode: string }[]>(INSERT_SQL, JSON.stringify(inserts));
    for (const { id, barcode } of created) {
      ids.set(barcode, id);
      names.push(...nameRows(id, byCode.get(barcode)!));
    }
    counts.added += created.length;
    // Stored meanwhile by someone else (a lookup at the same moment): theirs stands.
    counts.unchanged += inserts.length - created.length;
  }
  if (updates.length > 0) {
    await tx.$executeRawUnsafe(UPDATE_SQL, JSON.stringify(updates));
    await tx.$executeRawUnsafe(`DELETE FROM "FoodName" WHERE "foodId" = ANY($1::uuid[])`, updates.map((r) => r.id));
  }
  if (names.length > 0) await tx.$executeRawUnsafe(NAMES_SQL, JSON.stringify(names));
  if (seenIds.length > 0) {
    await tx.$executeRawUnsafe(`UPDATE "Food" SET "syncRunId" = $1::uuid, "syncedAt" = $2::timestamp(3) WHERE "id" = ANY($3::uuid[])`, opts.runId, now.toISOString(), seenIds);
  }
  if (publishIds.length > 0) {
    await tx.$executeRawUnsafe(`UPDATE "Food" SET "pendingRunId" = NULL WHERE "id" = ANY($1::uuid[])`, publishIds);
  }
  return { ...counts, ids };
}

import "server-only";
import { prisma } from "@/lib/db";
import { Prisma } from "@/lib/generated/prisma/client";
import { SEARCH_LIMIT } from "./limits";
import { normalizeSearch, searchTokens } from "./normalize";

/**
 * Food search over our own catalogue, in every language at once. Each name a product has (one per
 * language, never machine translated) is stored normalized (lowercase, no accents) and indexed by
 * trigrams, so any part of a word matches; the category taxonomy, translated by Open Food Facts,
 * adds the products of a category named in any language ("milk", "lait", "mleko", "Milch",
 * "leche" all name en:milks). Ranking: whole name, then name start, then word starts, then any
 * part, then category; names in the reader's language first; popular, complete products first.
 */

export { SEARCH_LIMIT };
/** Products considered at most, for queries so common that ranking them all would be slow. */
const CANDIDATES = 1500;
/** Close spellings are tried when exact parts find fewer than this. */
const FUZZY_BELOW = SEARCH_LIMIT;

export interface SearchHit {
  id: string;
  score: number;
}

/** Words shorter than this can't use the trigram index: they only match the start of a word. */
const MIN_INDEXED = 3;

/** Escapes LIKE's wildcards (normalized text has none, but a query is user input). */
const like = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * The best matches for a query, most relevant first (ids and scores; at most `limit`). Retired
 * products and those of an unfinished import are left out.
 */
export async function searchFoodIds(query: string, locale: string, limit = SEARCH_LIMIT): Promise<SearchHit[]> {
  const q = normalizeSearch(query);
  const tokens = searchTokens(query);
  if (!q || tokens.length === 0) return [];

  const indexed = tokens.filter((t) => t.length >= MIN_INDEXED);
  // Every word must appear: long ones anywhere (indexed), short ones at the start of a word.
  const conditions = [
    ...indexed.map((t) => Prisma.sql`n."search" LIKE ${`%${like(t)}%`}`),
    ...tokens.filter((t) => t.length < MIN_INDEXED).map((t) => Prisma.sql`(' ' || n."search") LIKE ${`% ${like(t)}%`}`),
  ];
  // Without a long word, only names starting with the query are worth the scan. (`search` starts
  // with the name, so its trigram index finds name starts too.)
  const starts = Prisma.sql`n."search" LIKE ${`${like(q)}%`}`;
  const where = indexed.length > 0 ? Prisma.join(conditions, " AND ") : starts;
  const wordStarts = Prisma.join(
    tokens.map((t) => Prisma.sql`(' ' || n."search") LIKE ${`% ${like(t)}%`}`),
    " AND ",
  );

  const nameScore = Prisma.sql`CASE
      WHEN n."norm" = ${q} THEN 100
      WHEN n."norm" LIKE ${`${like(q)}%`} THEN 80
      WHEN (' ' || n."norm") LIKE ${`% ${like(q)}%`} THEN 65
      WHEN ${wordStarts} THEN 55
      ELSE 40 END
    + CASE WHEN n."lang" = ${locale} THEN 8 ELSE 0 END`;

  // Categories named like the query, in any language: the whole name, or the query plus a plural ending.
  const categories =
    q.length >= MIN_INDEXED
      ? Prisma.sql`UNION ALL
        (SELECT f."id" AS "foodId", 30 AS "score"
        FROM "Food" f
        WHERE f."categories" && ARRAY(
          SELECT DISTINCT c."tag" FROM "FoodCategoryName" c
          WHERE c."norm" = ${q} OR (c."norm" LIKE ${`${like(q)}%`} AND length(c."norm") <= ${q.length + 2})
          LIMIT 20)
        ORDER BY f."popularity" DESC
        LIMIT 200)`
      : Prisma.empty;

  const rank = Prisma.sql`best."score" + least(ln(1 + f."popularity"), 10) * 1.5 + f."nutrientCount" * 0.3`;
  const rows = await prisma.$queryRaw<SearchHit[]>`
    WITH hits AS (
      (SELECT n."foodId", ${nameScore} AS "score" FROM "FoodName" n WHERE n."norm" = ${q} LIMIT 200)
      UNION ALL
      (SELECT n."foodId", ${nameScore} AS "score" FROM "FoodName" n WHERE ${starts} LIMIT 500)
      UNION ALL
      (SELECT n."foodId", ${nameScore} AS "score" FROM "FoodName" n WHERE ${where} LIMIT ${CANDIDATES})
      ${categories}
    ), best AS (
      SELECT "foodId", max("score") AS "score" FROM hits GROUP BY "foodId"
    )
    SELECT f."id", (${rank})::float8 AS "score"
    FROM best JOIN "Food" f ON f."id" = best."foodId"
    WHERE f."retiredAt" IS NULL AND f."pendingRunId" IS NULL
    ORDER BY "score" DESC, length(f."name"), f."id"
    LIMIT ${limit}`;
  if (rows.length >= FUZZY_BELOW || q.length < 4) return rows;

  // Few matches: names spelled close to the query ("nutela", "yoghourt"), below the exact ones.
  const found = new Set(rows.map((r) => r.id));
  const fuzzy = await prisma.$queryRaw<SearchHit[]>`
    SELECT f."id", (20 + max(word_similarity(${q}, n."search")) * 10)::float8 AS "score"
    FROM "FoodName" n JOIN "Food" f ON f."id" = n."foodId"
    WHERE ${q} <% n."search" AND f."retiredAt" IS NULL AND f."pendingRunId" IS NULL
    GROUP BY f."id"
    ORDER BY "score" DESC, max(f."popularity") DESC
    LIMIT ${limit}`;
  return [...rows, ...fuzzy.filter((r) => !found.has(r.id))].slice(0, limit);
}

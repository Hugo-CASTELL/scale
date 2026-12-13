import { normalizeSearch } from "../normalize";

/**
 * What the Open Food Facts exports contain, read without touching the network or the database
 * (so it is tested): the list of daily delta files, and the category taxonomy.
 */

/** A delta: every product changed between `start` and `end` (Unix seconds in the file name). */
export interface DeltaFile {
  name: string;
  start: Date;
  end: Date;
}

const DELTA_NAME = /^openfoodfacts_products_(\d{9,11})_(\d{9,11})\.json\.gz$/;

/** The delta files listed in `index.txt`, oldest first; anything else on a line is ignored. */
export function parseDeltaIndex(text: string): DeltaFile[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .flatMap((name) => {
      const m = DELTA_NAME.exec(name);
      return m ? [{ name, start: new Date(Number(m[1]) * 1000), end: new Date(Number(m[2]) * 1000) }] : [];
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

export interface DeltaPlan {
  files: DeltaFile[];
  /** The deltas don't reach back to the last sync: changes in between are missing until a full import. */
  gapFrom: Date | null;
}

/** Deltas are kept about two weeks; one that starts this long after the cursor leaves a gap. */
const GAP_TOLERANCE_MS = 60 * 60 * 1000;

/** The deltas still to apply after `cursor` (the end of the last data applied; null: none yet). */
export function planDeltas(files: DeltaFile[], cursor: Date | null): DeltaPlan {
  const todo = cursor ? files.filter((f) => f.end > cursor) : files;
  const first = todo[0];
  const gapFrom = cursor && first && first.start.getTime() - cursor.getTime() > GAP_TOLERANCE_MS ? cursor : null;
  return { files: todo, gapFrom };
}

export interface CategoryNameRow {
  tag: string;
  lang: string;
  name: string;
  norm: string;
}

const TAG = /^[a-z]{2}:[a-z0-9-]{1,100}$/;
const LANG = /^[a-z]{2}$/;

/**
 * The names of every category in every language (`categories.json` of the taxonomies): one row
 * per category and language, as Open Food Facts' translators wrote them.
 */
export function parseCategoryTaxonomy(json: unknown): CategoryNameRow[] {
  if (!json || typeof json !== "object") return [];
  const rows: CategoryNameRow[] = [];
  for (const [tag, entry] of Object.entries(json as Record<string, unknown>)) {
    if (!TAG.test(tag) || !entry || typeof entry !== "object") continue;
    const names = (entry as { name?: unknown }).name;
    if (!names || typeof names !== "object") continue;
    for (const [lang, name] of Object.entries(names as Record<string, unknown>)) {
      if (!LANG.test(lang) || typeof name !== "string") continue;
      const norm = normalizeSearch(name);
      if (norm) rows.push({ tag, lang, name: name.trim().slice(0, 200), norm });
    }
  }
  return rows;
}

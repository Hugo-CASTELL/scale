# Food catalogue: import, synchronization and search

How Scale's food search works, why it is built this way, and what it takes to run. The code is
in `lib/foods/` (search and storage) and `lib/foods/sync/` (imports).

**Principle:** Open Food Facts supplies and updates the data; our own indexed database serves the
searches. A search never waits for Open Food Facts, and keeps working when it is down.

## What was wrong before

- **Searches waited for Open Food Facts.** Our catalogue only held the products someone had
  already picked, so most searches went to Open Food Facts' search API. That API is slow (often
  several seconds) and rate limited (about 10 searches a minute per server).
- **Searches looked French-only.** Each food kept a single name, chosen once at import: the name in
  the importing user's language if the product had one, else its main-language name. Open Food
  Facts is largely French, so that was often French. Our search matched only that one name, so
  "milk" missed a product stored as "Lait". The API requests also asked for English, French and
  Polish names only.

## How it works now

### Data model

| Table | Holds |
|---|---|
| `Food` | One product per barcode: its name in its own language (`name`, `lang`), brand, values per 100 g or 100 ml (`null` = not given, never 0), serving, package size, ingredients, categories, allergens, Nutri-Score, NOVA group, popularity, and provenance. |
| `FoodName` | One row per product and language, exactly as Open Food Facts gives it (never machine translated), with normalized forms for search. |
| `FoodCategoryName` | The Open Food Facts category taxonomy's names in every language (64,000 names for 15,000 categories). |
| `FoodSyncRun` | One row per import: what file, how far it got, counts, errors. |
| `FoodEntry` (diary) | Unchanged. Each entry keeps a snapshot of the food's values, so catalogue updates never change past entries. |

**Provenance** is kept on every food: `source` and `sourceId` (the barcode), `sourceUrl`,
`importedAt`, `updatedAt` and `sourceUpdatedAt` (the product's last change on Open Food Facts).
Also `sourceRevision` (its revision number), `syncRunId` and `syncedAt` (the last sync that saw
it). Language variants are the `FoodName` rows. Data completeness is `nutrientCount` (how many of
the nine main values are given) and `completeness` (Open Food Facts' own score).

### Search

Search runs in PostgreSQL with the `pg_trgm` extension. It needs no other service.

- **Normalization.** Names and queries are lowercased, stripped of accents and punctuation, and
  letters such as ł, ß and œ are folded (`normalizeSearch`). "Lait demi-écrémé" and "LAIT DEMI
  ECREME" become the same text.
- **Matching.** Every word of the query must appear in a name or the brand, anywhere in a word.
  A trigram index (`FoodName.search`) does this.
- **Close spellings.** When fewer than 10 products match, close spellings are tried too ("nutela"
  finds Nutella).
- **Multilingual.** A product matches through any of its names. "Edelbitterschokolade" finds the
  Lindt bar that is "Extra fine dark chocolate" in English. A query that names a category in any
  language also finds that category's products: "milk", "lait", "mleko", "Milch" and "leche" all
  name `en:milks`. This works even when a product has no name in the reader's language.
- **Ranking.** Whole-name matches come first, then name starts, then word starts, then any part
  of a name, then category matches. Within those, names in the reader's language rank higher, and
  so do popular products and products with more values given.
- **Display.** A result shows its name in the reader's language if the product has one, and
  otherwise its own name.
- **Limits.** At most 10 results come back, with look-alike duplicates removed (same name, brand
  and energy). Retired products, and products from an import that hasn't finished, are left out.
- **Caching.** The server caches answers for 5 minutes. The browser keeps the queries of the
  current visit, and waits until typing pauses for 200 ms. Each keystroke cancels the request
  before it.

The app's language reaches the server as `?locale=` on `/api/foods/search`. It only affects
ranking and which name is shown, never which products can match.

**Measured** on a development machine with 135,823 products and 160,380 names in 92 languages,
while an import was writing:

| Query | Time to rank (warm) |
|---|---|
| milk | 43 ms |
| lait | 28 ms |
| mleko | 21 ms |
| la | 22 ms |
| chocolat noir | 22 ms |
| nutela (close spelling) | 19 ms |
| nabiał (a category of 20,591 products) | 42 ms |

Time grows with the catalogue only up to a point. Matches by whole name, by name start and by
category each use their own index and stop at a fixed count. Matches anywhere in a word are capped
at 1,500 candidates. The first search after a server starts takes about 100 ms more while Prisma
warms up. Check with `pnpm foods:search <query>` after a full import.

**Why not Meilisearch or Typesense:** PostgreSQL with trigrams already gives partial-word,
accent-insensitive and typo-tolerant matching at the speed above. A search engine would add a
service to run, back up and keep in sync, for no need we have measured. Reconsider if ranking
time on the full catalogue goes past about 100 ms.

### Open Food Facts, as a secondary source

The Open Food Facts API is only used in two cases:

- **A barcode the catalogue doesn't have** (scanned or typed). The product is fetched whole, in
  every language, imported, and returned. The barcode is unique, so concurrent lookups can't
  create a duplicate.
- **A search the user asks for**, with "Not in the list? Search Open Food Facts" under the
  results. It is never automatic and never runs per keystroke. A hit is imported when picked.

When the API is slow or down, those two cases show a message. Searching the catalogue is not
affected.

## Importing and synchronizing

### Which export

| Export | Size | Per-language names | Fits |
|---|---|---|---|
| **JSON Lines** (`openfoodfacts-products.jsonl.gz`) | 14 GB compressed | Yes, every `product_name_xx` | **Chosen** |
| CSV (`en.openfoodfacts.org.products.csv.gz`) | 1.6 GB compressed | Main language only | No: the multilingual names are missing. |
| Parquet (Hugging Face) | smaller | Yes | Needs a Parquet reader dependency. |
| Daily deltas (`/data/delta/`) | ~5–40 MB a day | Yes, same format as JSON Lines | **Chosen** for daily updates |

The JSON Lines export and the deltas share one format, so one streaming reader
(`lib/foods/sync/files.ts`, Node's own gzip and readline, no dependency) handles both. The
reader never holds more than one batch of 1,000 products in memory.

The exports are moving to a newer product format (schema version 1004). In it, values sit under
`nutrition.aggregated_set`, each with its unit and origin. Older records still use `nutriments`.
The mapper (`mapOffProduct`) reads both. It keeps only values from the packaging or the
manufacturer: estimates computed from ingredients and values for the product as prepared are
dropped, so no value is ever invented.

### What gets imported

A product is imported when it meets all of these conditions:

- it is food;
- it has a valid barcode (8, 12, 13 or 14 digits);
- it has a name;
- it gives energy or at least one macronutrient per 100 g or 100 ml;
- it isn't marked obsolete.

Implausible values are dropped rather than stored, for example more than 100 g of fat in 100 g.

Measured on real data:

| Sample | Products | Imported | Speed |
|---|---|---|---|
| First 40,000 products of the export (US-heavy) | 40,000 | 37,886 (95%) | ~1,500 products/s |
| 7 daily deltas (worldwide) | 132,427 changes | 94,774 added, 5,195 updated (about 76%) | 1,000–2,600 products/s |

### Storage, and full catalogue or subset

- **Database.** About 1.6 KB per product, indexes included (measured on 83,570 and again on
  135,823 products). The
  export holds an estimated 2.5 to 4 million products. Counting about 2.5 KB per product to allow
  for bloat and larger European records, the full catalogue takes roughly **4 to 10 GB**.
- **Disk during an import.** Another 14 GB for the downloaded export. It is deleted by hand once
  the import succeeds.
- **Time.** A few hours for the first import, mostly the download from Open Food Facts' file
  server (about 150 KB/s here). A daily delta takes under a minute to apply.

**Decision:** import everything that passes the filter above. A country filter would defeat the
goal: people buy imported products and travel, and the multilingual search needs the names
products carry abroad. A server short on space can still set `OFF_IMPORT_COUNTRIES` (for example
`en:france,en:poland`). Bulk imports then keep only those countries' products, while barcode
lookups still import anything scanned.

### Runs: resumable, staged, safe for searches

- **Batches.** Each batch of 1,000 products is one transaction. It writes the products, their
  names, and the run's progress (`checkpoint` = lines read) together.
- **Resuming.** Interrupted by a crash, a kill or a time limit, the same command resumes after the
  last committed batch. An interrupted download resumes too, with an HTTP Range request.
- **Staging.** Products a run adds carry its id in `pendingRunId` and stay out of search until the
  run finishes. They then appear all at once. Updates to products already searchable apply batch
  by batch, each product whole: it is never visible without its names. Nothing is locked but the
  rows being written, so searches carry on during an import.
- **No duplicates.** Products are keyed by barcode. A stored product is only rewritten when the
  source's revision is newer, so re-running a file changes nothing.
- **One run at a time.** Claiming a run is atomic, using a PostgreSQL advisory lock. A run that
  hasn't reported for 10 minutes is taken as dead.
- **Failures.** A failed run is recorded with its error (`pnpm foods:status`). Running the command
  again retries it from its checkpoint.

### Daily synchronization

`pnpm foods:sync` does three things:

1. It refreshes the category names when they are a week old.
2. It reads Open Food Facts' list of deltas (`/data/delta/index.txt`). Each delta file holds every
   product changed during one period of about a day, and files are kept about two weeks.
3. It applies, oldest first, every delta that ends after the newest data already applied. That
   point is the export's date or the last delta's end, and it records the last successful sync.

Each delta is its own run. New products are inserted, changed products updated, and unchanged
ones skipped. A product the source now marks obsolete is retired: kept for history and diary
links, but not searchable.

- **Deleted products** don't appear in deltas. A full import that reads the whole export retires
  the products it no longer contains, unless they changed after the export was made. As a
  safeguard, it retires nothing unless the export holds at least half the catalogue.
- **Gaps.** If the sync hasn't run for more than about two weeks, the deltas no longer reach back.
  The sync warns, applies what it can, and a new `pnpm foods:import` closes the gap.
- **Scheduling.** Nothing in the app schedules jobs yet. There are two ways to run the sync daily:
  - A system cron job: `30 7 * * * cd /app && pnpm foods:sync >> /var/log/scale-foods.log 2>&1`.
  - A scheduler that calls a URL: set `CRON_SECRET` and call `GET /api/cron/foods` with
    `Authorization: Bearer <CRON_SECRET>`. The route works within a 4-minute budget. A longer
    backlog pauses and resumes on the next call. Without `CRON_SECRET` the route returns 404.
- **The first full import** is too long for a web request. Run `pnpm foods:import` on a machine
  with the disk space.
- **Why not a job queue.** Next.js recommends the Workflow SDK for durable jobs. These runs are
  already durable: progress is committed with every batch, and a run resumes from it. A queue
  would add a dependency and changes to the build, without adding anything here.

## Licence obligations (Open Food Facts)

Open Food Facts data comes under three licences:

- **The database** is under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- **Individual contents** are under the [Database Contents License](https://opendatacommons.org/licenses/dbcl/1-0/).
- **Product photos** are under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

Importing the data doesn't make it ours. The ODbL asks for three things.

1. **Attribution.** Wherever the data is shown or used publicly, say it comes from Open Food Facts
   under the ODbL. The food logger shows "Food data from Open Food Facts, available under the
   Open Database License", with both links, under the search results. Each food's details link to
   its Open Food Facts page.
2. **Share-alike.** Our catalogue is a derivative of their database: their data, normalized and
   filtered. If it is used publicly, which a public website does, the derivative must be offered
   under the ODbL too. `pnpm foods:export` writes our Open Food Facts data, as stored, to a
   gzipped JSON Lines file. Publish it, or provide it on request with the notice that the command
   prints. Point to it from the site's terms or about page.
3. **Keep it separate.** User data is not part of that obligation and is never exported: diary
   entries, and foods a user might create (`source = "user"`, none yet). The export contains only
   `source = "off"` rows.

Product photos are shown from Open Food Facts' own image server and never copied. The attribution
line covers them.

## Operations checklist

1. Run `pnpm db:deploy`. The migration enables `pg_trgm`. It ships with PostgreSQL (contrib), and
   managed services such as Neon, Supabase and RDS allow it.
2. Run `pnpm foods:import` once, with 15 GB free disk in `OFF_DATA_DIR` and the database room
   described above. Then delete the downloaded export.
3. Schedule `pnpm foods:sync` daily, or `GET /api/cron/foods` with `CRON_SECRET`.
4. Check health with `pnpm foods:status`. The "Up to date with Open Food Facts as of" date should
   be recent.
5. Publish the `pnpm foods:export` file, or say on the site how to get it.

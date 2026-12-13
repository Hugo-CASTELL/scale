"use client";

import { useOffline } from "next/offline";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useState, useSyncExternalStore, useTransition } from "react";
import { SearchIcon } from "@/components/layout/CommandPalette";
import { Link, useRouter } from "@/i18n/navigation";
import { logFoodAction, type EntryError } from "@/lib/diary/actions";
import { parsePortion, parseWhen } from "@/lib/diary/input";
import { portionUnits, resolveAmount, scaleProfile, type PortionUnit } from "@/lib/foods/nutrients";
import { BARCODE } from "@/lib/foods/off";
import { SEARCH_LIMIT } from "@/lib/foods/limits";
import type { ExternalHit, ExternalStatus, FoodDTO, FoodLookupResponse, FoodSearchResponse } from "@/lib/foods/types";
import { BarcodeScanner } from "./BarcodeScanner";
import { dayHref } from "./DayNav";
import { FormError, PortionFields, primaryButton, TotalsPreview, WhenFields } from "./fields";
import { FoodThumb } from "./FoodThumb";
import { useDiaryFormat } from "./format";
import { BarcodeIcon, ChevronLeftIcon, CloseIcon } from "./icons";
import { NutritionTable } from "./NutritionTable";
import { useTimeZoneCookie } from "./useTimeZoneCookie";

/** Open Food Facts' own search needs this many characters (it is slow and rate limited). */
const MIN_EXTERNAL_QUERY = 3;
/** Typing pauses this long before a search goes out; each keystroke cancels the one before. */
const DEBOUNCE_MS = 200;

type LookupError = Exclude<FoodLookupResponse, { ok: true }>["error"] | "network";
const LOOKUP_MESSAGES: Record<LookupError, "logger.notFound" | "logger.invalidBarcode" | "logger.externalBusy" | "logger.externalDown" | "errors.unauthenticated" | "logger.lookupError"> = {
  not_found: "logger.notFound",
  invalid: "logger.invalidBarcode",
  rate_limited: "logger.externalBusy",
  unavailable: "logger.externalDown",
  unauthenticated: "errors.unauthenticated",
  network: "logger.lookupError",
};

const noop = () => () => {};
/** A camera worth offering: a touch device (phone, tablet) with camera access. */
const canScanNow = () => typeof navigator.mediaDevices?.getUserMedia === "function" && window.matchMedia("(pointer: coarse)").matches;

/** Searches already answered in this tab, by locale and query: going back over a query is instant. */
const resultCache = new Map<string, FoodDTO[]>();
const CACHE_SIZE = 60;
const cacheKey = (locale: string, q: string) => `${locale}\u0000${q.toLowerCase()}`;
function remember(key: string, foods: FoodDTO[]) {
  resultCache.delete(key);
  resultCache.set(key, foods);
  if (resultCache.size > CACHE_SIZE) resultCache.delete(resultCache.keys().next().value!);
}

/**
 * The full-screen food logger: search our catalogue (in any language, at most ten results in a
 * list that scrolls on its own), pick a recent food, or scan a barcode (typing its digits works
 * everywhere, the camera on phones and tablets); then the portion and the time, and it's in the
 * diary. Open Food Facts is only searched when asked, for what our catalogue doesn't have.
 */
export function FoodLogger({
  recent,
  today,
  defaultDate,
  defaultTime,
  timeZone,
}: {
  recent: FoodDTO[];
  today: string;
  defaultDate: string;
  defaultTime: string;
  /** The zone the server used, null when it didn't know it yet. */
  timeZone: string | null;
}) {
  useTimeZoneCookie(timeZone);
  const t = useTranslations("Diary");
  const locale = useLocale();
  const offline = useOffline();
  const canScan = useSyncExternalStore(noop, canScanNow, () => false);
  const searchId = useId();
  const resultsId = useId();

  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState(defaultTime);
  const [query, setQuery] = useState("");
  const [externalFor, setExternalFor] = useState<string | null>(null);
  const [internal, setInternal] = useState<{ q: string; foods: FoodDTO[] | null }>({ q: "", foods: [] });
  const [attempt, setAttempt] = useState(0);
  const [external, setExternal] = useState<{ q: string; hits: ExternalHit[]; status: ExternalStatus | "error" }>({ q: "", hits: [], status: "skipped" });
  const [lookup, setLookup] = useState<{ code: string; error: LookupError | null } | null>(null);
  const [selected, setSelected] = useState<{ food: FoodDTO; clientId: string } | null>(null);
  const [scanning, setScanning] = useState(false);

  const q = query.trim();
  const isBarcode = BARCODE.test(q);
  const key = cacheKey(locale, q);
  const cached = q ? resultCache.get(key) : undefined;

  // Our catalogue, once typing pauses; a newer query cancels an older one still on its way.
  useEffect(() => {
    if (!q || resultCache.has(key)) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/foods/search?${new URLSearchParams({ q, locale, scope: "internal" })}`, { signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as FoodSearchResponse;
        remember(key, body.internal);
        setInternal({ q, foods: body.internal });
      } catch {
        if (!controller.signal.aborted) setInternal({ q, foods: null });
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, key, locale, attempt]);

  // Open Food Facts' own search, only when asked for this query.
  const showExternal = externalFor !== null && externalFor === q;
  useEffect(() => {
    if (!showExternal) return;
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(`/api/foods/search?${new URLSearchParams({ q, locale, scope: "external" })}`, { signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as FoodSearchResponse;
        setExternal({ q, hits: body.external, status: body.externalStatus });
      } catch {
        if (!controller.signal.aborted) setExternal({ q, hits: [], status: "error" });
      }
    })();
    return () => controller.abort();
  }, [showExternal, q, locale]);

  async function lookUp(code: string) {
    setLookup({ code, error: null });
    try {
      const res = await fetch(`/api/foods/barcode/${encodeURIComponent(code)}?${new URLSearchParams({ locale })}`);
      const body = (await res.json()) as FoodLookupResponse;
      if (body.ok) {
        setLookup(null);
        select(body.food);
      } else {
        setLookup({ code, error: body.error });
      }
    } catch {
      setLookup({ code, error: "network" });
    }
  }

  function select(food: FoodDTO) {
    setSelected({ food, clientId: crypto.randomUUID() });
    window.scrollTo({ top: 0 });
  }

  if (selected) {
    return (
      <PortionStep
        key={selected.clientId}
        food={selected.food}
        clientId={selected.clientId}
        today={today}
        date={date}
        time={time}
        onDate={setDate}
        onTime={setTime}
        onBack={() => setSelected(null)}
      />
    );
  }

  // This query's results; while they load, the previous query's stay (dimmed) so the list doesn't jump.
  const foods = cached ?? (internal.q === q ? internal.foods : undefined);
  const searching = q !== "" && foods === undefined;
  const shownFoods = foods ?? (internal.q && internal.foods ? internal.foods : []);
  const externalLoading = showExternal && external.q !== q;
  const known = new Set(shownFoods.map((f) => f.barcode));
  const externalHits = showExternal && external.q === q ? external.hits.filter((h) => !known.has(h.barcode)).slice(0, SEARCH_LIMIT) : [];

  let title = t("logger.recent");
  if (showExternal) title = t("logger.external");
  else if (q) title = t("logger.internal");

  return (
    <div className="grid gap-5">
      <LoggerHeader />

      <div className="sticky top-[calc(env(safe-area-inset-top)+3.5rem)] z-20 -mx-5 bg-paper/90 px-5 py-3 backdrop-blur-md sm:-mx-8 sm:px-8">
        <form role="search" onSubmit={(e) => e.preventDefault()} className="flex items-center gap-2">
          <label htmlFor={searchId} className="sr-only">
            {t("logger.search")}
          </label>
          <div className="relative min-w-0 flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-2" />
            <input
              id={searchId}
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-controls={resultsId}
              // A page opened to search: the field is what it is for.
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("logger.placeholder")}
              className="input h-12 rounded-full pr-11 pl-10 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="focus-ring absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-2 hover:text-ink"
              >
                <CloseIcon className="size-4" />
                <span className="sr-only">{t("logger.clear")}</span>
              </button>
            )}
          </div>
          {canScan && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setScanning(true)}
              className="focus-ring inline-flex h-12 flex-none items-center gap-2 rounded-full bg-ink px-4 font-medium text-paper"
            >
              <BarcodeIcon />
              <span className="sr-only sm:not-sr-only">{t("logger.scan")}</span>
              <span className="sr-only sm:hidden">{t("logger.scanLabel")}</span>
            </button>
          )}
        </form>
        {!canScan && !q && <p className="mt-2 text-sm text-ink-2">{t("logger.barcodeHint")}</p>}
      </div>

      {offline && (
        <p role="status" className="rounded-2xl bg-field px-4 py-3 text-sm text-ink-2">
          {t("logger.offline")}
        </p>
      )}

      {lookup?.error && (
        <p role="alert" className="rounded-2xl bg-alert-soft px-4 py-3 text-sm text-alert">
          {t(LOOKUP_MESSAGES[lookup.error])}
        </p>
      )}

      <div aria-live="polite" className="sr-only">
        {searching || externalLoading ? t("logger.searching") : q && foods ? t("logger.resultCount", { count: foods.length }) : ""}
      </div>

      <section aria-labelledby={`${resultsId}-title`} className="overflow-hidden rounded-[20px] border border-line">
        <div className="flex min-h-11 items-center justify-between gap-3 border-b border-line px-4">
          <h2 id={`${resultsId}-title`} className="caps text-ink-2">
            {title}
          </h2>
          {(searching || externalLoading) && <span className="text-xs text-ink-2 motion-safe:animate-pulse">{t("logger.searching")}</span>}
        </div>

        {/* A fixed height: results scroll here, the page around them doesn't move or grow. */}
        <div
          id={resultsId}
          aria-busy={searching || externalLoading}
          className="h-[clamp(13rem,calc(100dvh-22rem),28rem)] overflow-y-auto overscroll-contain px-2 py-1"
        >
          {isBarcode && !showExternal && (
            <button
              type="button"
              onClick={() => lookUp(q)}
              disabled={lookup?.code === q && !lookup.error}
              className="focus-ring flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left hover:bg-field disabled:opacity-60"
            >
              <span aria-hidden="true" className="flex size-11 flex-none items-center justify-center rounded-xl bg-field text-ink-2">
                <BarcodeIcon />
              </span>
              <span className="font-medium tabular-nums">{lookup?.code === q && !lookup.error ? t("logger.lookingUp") : t("logger.barcodeHit", { code: q })}</span>
            </button>
          )}

          {!q ? (
            recent.length === 0 ? (
              <p className="px-2 py-3 text-ink-2">{t("logger.recentEmpty")}</p>
            ) : (
              recent.slice(0, SEARCH_LIMIT).map((food) => <FoodRow key={food.id} food={food} onPick={() => select(food)} />)
            )
          ) : showExternal ? (
            <>
              {externalHits.map((hit) => (
                <FoodRow key={hit.barcode} food={hit} busy={lookup?.code === hit.barcode && !lookup.error} onPick={() => lookUp(hit.barcode)} />
              ))}
              {externalLoading && externalHits.length === 0 && <ResultSkeleton />}
              {!externalLoading && external.status === "rate_limited" && <p className="px-2 py-3 text-sm text-ink-2">{t("logger.externalBusy")}</p>}
              {!externalLoading && (external.status === "unavailable" || external.status === "error") && <p className="px-2 py-3 text-sm text-ink-2">{t("logger.externalDown")}</p>}
              {!externalLoading && external.status === "ok" && externalHits.length === 0 && <p className="px-2 py-3 text-ink-2">{t("logger.externalEmpty", { query: q })}</p>}
            </>
          ) : foods === null ? (
            <div className="px-2 py-3">
              <p className="text-sm text-alert">{t("logger.searchError")}</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="focus-ring mt-2 rounded font-medium underline underline-offset-4 hover:text-accent">
                {t("logger.retry")}
              </button>
            </div>
          ) : (
            <>
              <div className={searching ? "opacity-60 transition-opacity" : undefined}>
                {shownFoods.map((food) => (
                  <FoodRow key={food.id} food={food} onPick={() => select(food)} />
                ))}
              </div>
              {searching && shownFoods.length === 0 && !isBarcode && <ResultSkeleton />}
              {!searching && shownFoods.length === 0 && !isBarcode && <p className="px-2 py-3 text-ink-2">{t("logger.noResults", { query: q })}</p>}
            </>
          )}
        </div>

        {q && !isBarcode && (
          <div className="flex min-h-11 items-center border-t border-line px-4 text-sm">
            {showExternal ? (
              <button type="button" onClick={() => setExternalFor(null)} className="focus-ring rounded font-medium underline underline-offset-4 hover:text-accent">
                {t("logger.backToResults")}
              </button>
            ) : q.length < MIN_EXTERNAL_QUERY ? (
              <span className="text-ink-2">{t("logger.minChars")}</span>
            ) : (
              <button type="button" onClick={() => setExternalFor(q)} disabled={offline} className="focus-ring rounded font-medium underline underline-offset-4 hover:text-accent disabled:opacity-50">
                {t("logger.searchExternal")}
              </button>
            )}
          </div>
        )}
      </section>

      <p className="-mt-2 px-1 text-xs text-ink-2">
        {t.rich("logger.attribution", {
          off: (chunks) => (
            <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-ink">
              {chunks}
            </a>
          ),
          odbl: (chunks) => (
            <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-ink">
              {chunks}
            </a>
          ),
        })}
      </p>

      <WhenSummary date={date} time={time} today={today} onDate={setDate} onTime={setTime} />

      {scanning && (
        <BarcodeScanner
          onDetected={(code) => {
            setQuery(code);
            void lookUp(code);
          }}
          onClosed={() => setScanning(false)}
        />
      )}
    </div>
  );
}

function LoggerHeader() {
  const t = useTranslations("Diary.logger");
  return (
    <header className="pt-6 sm:pt-10">
      <Link href="/diary" className="focus-ring -ml-1 inline-flex min-h-10 items-center gap-1 rounded-full pr-3 text-ink-2 hover:text-ink">
        <ChevronLeftIcon className="size-5" />
        {t("back")}
      </Link>
      <h1 className="mt-2 font-display text-[clamp(2.25rem,5vw,3.25rem)] leading-[0.95] font-semibold tracking-[-0.045em]">
        {t("title")}
        <span className="text-accent">.</span>
      </h1>
    </header>
  );
}

/** Placeholder rows while the first results load. */
function ResultSkeleton() {
  return (
    <div aria-hidden="true" className="grid">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 px-2 py-2.5">
          <span className="size-11 flex-none rounded-xl bg-field motion-safe:animate-pulse" />
          <span className="grid flex-1 gap-2">
            <span className="h-3.5 w-2/3 rounded-full bg-field motion-safe:animate-pulse" />
            <span className="h-3 w-1/3 rounded-full bg-field motion-safe:animate-pulse" />
          </span>
        </div>
      ))}
    </div>
  );
}

/** A food in a list: our own (FoodDTO) or an Open Food Facts hit, with its values per 100. */
function FoodRow({ food, onPick, busy = false }: { food: FoodDTO | ExternalHit; onPick: () => void; busy?: boolean }) {
  const t = useTranslations("Diary");
  const f = useDiaryFormat();
  const v = "nutrients" in food ? food.nutrients : food;
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={busy}
      className="focus-ring flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition-colors hover:bg-field disabled:opacity-60"
    >
      <FoodThumb imageUrl={food.imageUrl} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{food.name}</span>
        <span className="block truncate text-sm text-ink-2">{busy ? t("logger.lookingUp") : [food.brand, t("units.per100", { unit: t(`units.${food.basis}`) })].filter(Boolean).join(" · ")}</span>
      </span>
      <span className="flex-none text-right tabular-nums">
        <span className="block font-medium">
          {v.kcal === null ? t("overview.unknown") : f.kcal(v.kcal)}
          <span className="ml-1 text-sm font-normal text-ink-2">{t("units.kcal")}</span>
        </span>
        <span className="block text-xs text-ink-2">{f.macroLine(v)}</span>
      </span>
    </button>
  );
}

/** When the food is logged: now by default, changeable before picking it. */
function WhenSummary(props: { date: string; time: string; today: string; onDate: (v: string) => void; onTime: (v: string) => void }) {
  const t = useTranslations("Diary.logger");
  return (
    <section aria-label={t("when")} className="rounded-[20px] border border-line p-4">
      <WhenFields {...props} />
    </section>
  );
}

/** The chosen food: how much, when, and what it adds. Confirming logs it and goes back to that day. */
function PortionStep({
  food,
  clientId,
  today,
  date,
  time,
  onDate,
  onTime,
  onBack,
}: {
  food: FoodDTO;
  clientId: string;
  today: string;
  date: string;
  time: string;
  onDate: (v: string) => void;
  onTime: (v: string) => void;
  onBack: () => void;
}) {
  const t = useTranslations("Diary");
  const f = useDiaryFormat();
  const router = useRouter();
  const errorId = useId();
  const units = portionUnits(food.basis, food.servingSize);
  const [unit, setUnit] = useState<PortionUnit>(food.servingSize ? "serving" : food.basis);
  const [quantity, setQuantity] = useState(food.servingSize ? "1" : "100");
  const [error, setError] = useState<EntryError | "generic" | null>(null);
  const [pending, startTransition] = useTransition();

  const portion = parsePortion({ quantity, unit });
  const amount = portion.ok ? resolveAmount(portion.quantity, portion.unit, food.servingSize) : null;
  const scaled = amount === null ? null : scaleProfile(food.nutrients, amount);
  const basisUnit = t(`units.${food.basis}`);

  function add() {
    const when = parseWhen({ date, time }, new Date());
    if (!when.ok) return setError(when.error);
    if (amount === null) return setError("quantity");
    setError(null);
    startTransition(async () => {
      try {
        const result = await logFoodAction({ clientId, foodId: food.id, date, time, quantity, unit });
        if (result.ok) router.push(dayHref(result.entry.day, today));
        else setError(result.error);
      } catch {
        setError("generic");
      }
    });
  }

  return (
    <div className="grid gap-6 pb-28 sm:pb-0">
      <header className="pt-6 sm:pt-10">
        <button type="button" onClick={onBack} disabled={pending} className="focus-ring -ml-1 inline-flex min-h-10 items-center gap-1 rounded-full pr-3 text-ink-2 hover:text-ink">
          <ChevronLeftIcon className="size-5" />
          {t("logger.change")}
        </button>
        <div className="mt-3 flex items-center gap-4">
          <FoodThumb imageUrl={food.imageUrl} size="lg" />
          <div className="min-w-0">
            <h1 className="font-display text-3xl leading-tight font-semibold tracking-[-0.03em] break-words">{food.name}</h1>
            {food.brand && <p className="text-ink-2">{food.brand}</p>}
          </div>
        </div>
        <p className="mt-3 text-sm text-ink-2 tabular-nums">
          {t("logger.per100", { unit: basisUnit })}: {food.nutrients.kcal === null ? t("overview.unknown") : `${f.kcal(food.nutrients.kcal)} ${t("units.kcal")}`} · {f.macroLine(food.nutrients)}
        </p>
      </header>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="grid gap-5"
      >
        <PortionFields
          quantity={quantity}
          unit={unit}
          units={units}
          servingHint={
            food.servingSize ? [t("editor.serving", { size: f.quantity(food.servingSize), unit: basisUnit }), food.servingLabel].filter(Boolean).join(" · ") : null
          }
          onQuantity={setQuantity}
          onUnit={(u) => {
            // Keep the amount when switching: 1 serving of 30 g becomes 30 g, and back.
            if (portion.ok && amount !== null && food.servingSize) {
              setQuantity(String(u === "serving" ? Math.round((amount / food.servingSize) * 100) / 100 : amount));
            }
            setUnit(u);
          }}
          invalid={error === "quantity"}
          errorId={errorId}
        />

        <TotalsPreview totals={scaled ?? { kcal: null, protein: null, carbs: null, fat: null }} label={t("editor.portion")} />

        <WhenFields date={date} time={time} today={today} onDate={onDate} onTime={onTime} invalid={error === "date" || error === "time" ? error : null} errorId={errorId} />

        <FormError id={errorId} message={error ? t(`errors.${error}`) : null} />

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/85 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
          <button type="submit" disabled={pending} className={`${primaryButton} w-full sm:w-auto`}>
            {pending ? t("logger.adding") : t("logger.add")}
          </button>
        </div>
      </form>

      <section aria-labelledby="nutrition-heading" className="rounded-[20px] border border-line p-4">
        <h2 id="nutrition-heading" className="caps mb-3 text-ink-2">
          {t("editor.nutrition")}
        </h2>
        <NutritionTable per100={food.nutrients} portion={scaled} basis={food.basis} />
        {food.source === "off" && (
          <p className="mt-3 text-xs text-ink-2">
            {t("editor.source")}:{" "}
            {food.sourceUrl ? (
              <a href={food.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-ink">
                {t("editor.openFoodFacts")}
              </a>
            ) : (
              t("editor.openFoodFacts")
            )}
          </p>
        )}
      </section>
    </div>
  );
}

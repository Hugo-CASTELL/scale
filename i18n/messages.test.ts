import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LOCALE_NAMES, routing } from "./routing";

/*
 * Every language's messages must match the English ones (the source of the app's message types):
 * same keys, same {placeholders}, and plurals with every form the language uses.
 * Adding a language is then: list it in routing.ts, add messages/<code>.json, run this test.
 */

type Json = string | Json[] | { [key: string]: Json };
const SOURCE = routing.defaultLocale;

const load = (locale: string): Json => JSON.parse(readFileSync(join(__dirname, "..", "messages", `${locale}.json`), "utf8"));

/** Flattens to `a.b.c` → leaf; arrays (read with t.raw) are kept whole. */
function flatten(node: Json, prefix = "", out = new Map<string, Json>()): Map<string, Json> {
  if (typeof node === "string" || Array.isArray(node)) out.set(prefix, node);
  else for (const [key, value] of Object.entries(node)) flatten(value, prefix ? `${prefix}.${key}` : key, out);
  return out;
}

type Arg = { name: string; type: string; selectors: string[] };

/** Index of the `}` closing the `{` at `open`. */
function closing(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return i;
  }
  throw new Error(`Unbalanced braces in: ${text}`);
}

/** The ICU arguments of a message, nested ones included: `{name}`, `{count, plural, one {…} other {…}}`. */
function icuArgs(text: string, out: Arg[] = []): Arg[] {
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== "{") continue;
    const end = closing(text, i);
    const inner = text.slice(i + 1, end);
    const head = /^\s*([\w]+)\s*(?:,\s*(\w+)\s*(?:,([\s\S]*))?)?$/.exec(inner);
    if (!head) throw new Error(`Not an ICU argument: {${inner}}`);
    const [, name, type = "simple", body = ""] = head;
    const selectors: string[] = [];
    if (type === "plural" || type === "select" || type === "selectordinal") {
      let j = 0;
      while (j < body.length) {
        const m = /^\s*(?:offset:\d+\s*)?(=?[\w-]+)\s*\{/.exec(body.slice(j));
        if (!m) break;
        const open = j + m[0].length - 1;
        const close = closing(body, open);
        selectors.push(m[1]);
        icuArgs(body.slice(open + 1, close), out);
        j = close + 1;
      }
      if (body.slice(j).trim()) throw new Error(`Malformed ${type} in: ${text}`);
    }
    out.push({ name, type, selectors });
    i = end;
  }
  return out;
}

/** The plural forms a language actually uses for whole numbers (counts in this app are integers). */
function pluralForms(locale: string): string[] {
  const rules = new Intl.PluralRules(locale);
  const forms = new Set<string>(["other"]);
  for (let n = 0; n <= 1000; n++) forms.add(rules.select(n));
  return [...forms];
}

const signature = (args: Arg[]) => [...new Set(args.map((a) => `${a.name}:${a.type}`))].sort();

const source = flatten(load(SOURCE));

describe.each(routing.locales)("messages/%s.json", (locale) => {
  it("exists and has a name in the switcher", () => {
    expect(existsSync(join(__dirname, "..", "messages", `${locale}.json`))).toBe(true);
    expect(LOCALE_NAMES[locale]).toBeTruthy();
  });

  const messages = flatten(load(locale));

  it(`has exactly the keys of ${SOURCE}.json`, () => {
    expect([...messages.keys()].filter((k) => !source.has(k))).toEqual([]);
    expect([...source.keys()].filter((k) => !messages.has(k))).toEqual([]);
  });

  it("keeps the placeholders of each message, with complete plurals", () => {
    const forms = pluralForms(locale);
    const problems: string[] = [];
    for (const [key, value] of messages) {
      const original = source.get(key);
      if (original === undefined) continue;
      if (Array.isArray(original) !== Array.isArray(value)) {
        problems.push(`${key}: ${Array.isArray(original) ? "should" : "should not"} be a list`);
        continue;
      }
      const texts = Array.isArray(value) ? value : [value];
      if (texts.some((t) => typeof t !== "string" || t.trim() === "")) problems.push(`${key}: empty text`);
      const strings = texts.filter((t): t is string => typeof t === "string");
      const originals = (Array.isArray(original) ? original : [original]).filter((t): t is string => typeof t === "string");
      let args: Arg[];
      try {
        args = strings.flatMap((t) => icuArgs(t));
      } catch (error) {
        problems.push(`${key}: ${(error as Error).message}`);
        continue;
      }
      const expected = signature(originals.flatMap((t) => icuArgs(t)));
      if (signature(args).join() !== expected.join()) problems.push(`${key}: placeholders ${signature(args)} instead of ${expected}`);
      for (const arg of args.filter((a) => a.type === "plural")) {
        const missing = forms.filter((f) => !arg.selectors.includes(f));
        if (missing.length) problems.push(`${key}: plural {${arg.name}} lacks ${missing.join(", ")}`);
      }
    }
    expect(problems).toEqual([]);
  });
});

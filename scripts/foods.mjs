// Runs the food catalogue's command-line tasks (lib/foods/sync/cli.ts) with plain Node: it strips
// TypeScript types itself; these hooks add what the app's bundler otherwise provides (the "@/"
// alias, imports without extensions, and "server-only", which only matters in a bundle).
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const isFile = (path) => existsSync(path) && statSync(path).isFile();

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    let target = null;
    if (specifier.startsWith("@/")) target = resolve(root, specifier.slice(2));
    else if (/^\.\.?\//.test(specifier) && context.parentURL?.startsWith("file:")) target = resolve(dirname(fileURLToPath(context.parentURL)), specifier);
    if (target) {
      const found = [target, `${target}.ts`, `${target}.tsx`, `${target}/index.ts`].find(isFile);
      if (found) return next(pathToFileURL(found).href, context);
    }
    return next(specifier, context);
  },
  // The project's .ts files are ES modules (package.json has no "type" to say so).
  load(url, context, next) {
    if (url.startsWith(pathToFileURL(root).href) && /\.tsx?$/.test(url) && !url.includes("/node_modules/")) {
      return next(url, { ...context, format: "module-typescript" });
    }
    return next(url, context);
  },
});

if (existsSync(resolve(root, ".env"))) process.loadEnvFile(resolve(root, ".env"));
await import("../lib/foods/sync/cli.ts");

/** A JSON value persisted in localStorage (in memory when storage is blocked), shared across tabs. */
export function createStore<T>(key: string, fallback: T, hydrate: (raw: unknown) => T) {
  const listeners = new Set<() => void>();
  let memory: string | null = null;
  let cache: { raw: string | null; value: T } | null = null;

  function read(): string | null {
    try {
      return window.localStorage.getItem(key) ?? memory;
    } catch {
      return memory; // Storage blocked (private mode, policies).
    }
  }

  function get(): T {
    const raw = read();
    if (cache && cache.raw === raw) return cache.value;
    let value = fallback;
    if (raw) {
      try {
        value = hydrate(JSON.parse(raw));
      } catch {
        value = fallback;
      }
    }
    cache = { raw, value };
    return value;
  }

  /** Writes without notifying, so several stores can change before one re-render. */
  function set(value: T) {
    const raw = JSON.stringify(value);
    memory = raw;
    try {
      window.localStorage.setItem(key, raw);
    } catch {
      /* ignore */
    }
  }

  function notify() {
    listeners.forEach((l) => l());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  /** Whether a value was ever saved (in this browser, or in memory this visit). */
  const hasSaved = () => read() !== null;

  return { get, set, notify, subscribe, hasSaved, getServer: () => fallback };
}

// The one way a client store persists (ADR-F11 rule 3, F24b): a versioned key (`drop.<name>.v1`), the value
// shape-checked on read, the defaults on any failure, and never a throw — a WebView can refuse storage outright
// (private mode, blocked site data), run out of quota, or hold a value an older build wrote. Nothing secret or
// personal goes through it (rule 2): no token, idempotency key, phone number or handle.

/** The part of `Storage` the wrapper uses: a fake in tests. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

/** The browser's storage, or nothing (the exported HTML; a WebView where touching it throws). */
export function browserStorage(): KeyValueStorage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/** `key`'s value if it parses and `parse` accepts its shape, else `fallback`. Never throws. */
export function readJson<T>(
  key: string,
  parse: (value: unknown) => T | null,
  fallback: T,
  getStorage: () => KeyValueStorage | undefined = browserStorage,
): T {
  try {
    const raw = getStorage()?.getItem(key);
    if (raw == null) return fallback;
    return parse(JSON.parse(raw)) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Saves `value` under `key` if the storage lets us. Never throws: the screen already shows the change. */
export function writeJson(
  key: string,
  value: unknown,
  getStorage: () => KeyValueStorage | undefined = browserStorage,
): void {
  try {
    getStorage()?.setItem(key, JSON.stringify(value));
  } catch {
    // Refused or full: the change holds for this visit; the next first paint has the defaults.
  }
}

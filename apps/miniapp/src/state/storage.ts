// The one way a client store persists (ADR-F11 rule 3, F24b): a versioned key (`drop.<name>.v1`), the value
// shape-checked on read, the defaults on any failure, and never a throw — a WebView can refuse storage outright
// (private mode, blocked site data), run out of quota, or hold a value an older build wrote. Nothing secret or
// personal goes through it (rule 2): no token, idempotency key, phone number or handle.

/** The part of `Storage` the wrapper uses: a fake in tests. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

/**
 * Every key a store persists, listed here: a new one shows in this file's diff, the only file the lint lets touch
 * `localStorage` (F24b security review SEC1).
 */
export type StoreKey = "drop.devicePrefs.v1" | "drop.practiceDone.v1";

/** The browser's storage, or nothing (the exported HTML; a WebView where touching it throws). Not exported: the
 * stores reach it only through `readJson`/`writeJson`. */
function browserStorage(): KeyValueStorage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/** `key`'s value if it parses and `parse` accepts its shape, else `fallback`. Never throws. */
export function readJson<T>(
  key: StoreKey,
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
  key: StoreKey,
  value: unknown,
  getStorage: () => KeyValueStorage | undefined = browserStorage,
): void {
  try {
    getStorage()?.setItem(key, JSON.stringify(value));
  } catch {
    // Refused or full: the change holds for this visit; the next first paint has the defaults.
  }
}

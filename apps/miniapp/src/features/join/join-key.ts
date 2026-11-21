import { isIdempotencyKey, type IdempotencyKey } from "@drop/api";

const PREFIX = "drop.join.";

/**
 * A join's Idempotency-Key, kept by drop id so it outlives the sheet, the page and a reload on the way back from
 * telebirr (CLAUDE.md rule 5): the re-join after a top-up, "Try again" and every resend use it. Only the key is kept
 * — a UUID, never a token or an amount. Storage that refuses (a WebView in private mode, prerendering) keeps nothing
 * and never throws; the key then lives in the mutation only.
 */
export interface JoinKeyStore {
  get(dropId: string): IdempotencyKey | null;
  set(dropId: string, key: IdempotencyKey): void;
  clear(dropId: string): void;
}

export function createJoinKeyStore(storage: () => Storage | undefined): JoinKeyStore {
  const attempt = <T>(run: (store: Storage) => T): T | undefined => {
    const store = storage();
    if (!store) return undefined;
    try {
      return run(store);
    } catch {
      return undefined;
    }
  };
  return {
    get(dropId) {
      const value = attempt((store) => store.getItem(PREFIX + dropId));
      if (value === undefined || value === null) return null;
      if (isIdempotencyKey(value)) return value;
      attempt((store) => store.removeItem(PREFIX + dropId)); // never send what isn't one of our keys
      return null;
    },
    set(dropId, key) {
      attempt((store) => store.setItem(PREFIX + dropId, key));
    },
    clear(dropId) {
      attempt((store) => store.removeItem(PREFIX + dropId));
    },
  };
}

/** The app's store: this tab's sessionStorage (none while prerendering). */
export const joinKeys = createJoinKeyStore(() =>
  typeof window === "undefined" ? undefined : window.sessionStorage,
);

import { isIdempotencyKey, type IdempotencyKey } from "@drop/api";

const PREFIX = "drop.join.";
const SENT = "drop.join.sent.";

/**
 * A join's Idempotency-Key, kept by drop id so it outlives the sheet, the page and a reload on the way back from
 * telebirr (CLAUDE.md rule 5): the re-join after a top-up, "Try again" and every resend use it. Next to it, the last
 * send that may have charged (F04c K5), for the same reasons. Only those two are kept — UUIDs, never a token or an
 * amount. Storage that refuses (a WebView in private mode, prerendering) keeps nothing and never throws; both then
 * live in the mutation only.
 */
export interface JoinKeyStore {
  get(dropId: string): IdempotencyKey | null;
  set(dropId: string, key: IdempotencyKey): void;
  /** The last send that may have charged: its id, or null when none may have. */
  sent(dropId: string): string | null;
  /** A send is leaving with this key: from here until its answer, it may have charged. */
  markSent(dropId: string, key: IdempotencyKey, send: string): void;
  /** This send's answer says it charged nothing. A newer send's mark stays. */
  unmarkSent(dropId: string, send: string): void;
  /** The join is over: the key and the mark. */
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
  const sent = (dropId: string) => attempt((store) => store.getItem(SENT + dropId)) ?? null;
  const set = (dropId: string, key: IdempotencyKey) => {
    attempt((store) => store.setItem(PREFIX + dropId, key));
  };
  return {
    get(dropId) {
      const value = attempt((store) => store.getItem(PREFIX + dropId));
      if (value === undefined || value === null) return null;
      if (isIdempotencyKey(value)) return value;
      attempt((store) => store.removeItem(PREFIX + dropId)); // never send what isn't one of our keys
      return null;
    },
    set,
    sent,
    markSent(dropId, key, send) {
      set(dropId, key); // an older send's answer may have cleared it while this one waited for its token
      attempt((store) => store.setItem(SENT + dropId, send));
    },
    unmarkSent(dropId, send) {
      if (sent(dropId) === send) attempt((store) => store.removeItem(SENT + dropId));
    },
    clear(dropId) {
      attempt((store) => store.removeItem(PREFIX + dropId));
      attempt((store) => store.removeItem(SENT + dropId));
    },
  };
}

/** The app's store: this tab's sessionStorage (none while prerendering). */
export const joinKeys = createJoinKeyStore(() =>
  typeof window === "undefined" ? undefined : window.sessionStorage,
);

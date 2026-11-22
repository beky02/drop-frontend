import { isIdempotencyKey, type IdempotencyKey } from "@drop/api";

const PREFIX = "drop.join.";
const SENT = "drop.join.sent.";

/**
 * A join's Idempotency-Key, kept by drop id so it outlives the sheet, the page and a reload on the way back from
 * telebirr (CLAUDE.md rule 5): the re-join after a top-up, "Try again" and every resend use it. Next to it, the open
 * sends: each one that left and hasn't been answered "nothing was charged", so it may have charged (F04c K5). Only
 * those are kept — UUIDs, never a token or an amount. Storage that refuses (a WebView in private mode, prerendering)
 * keeps nothing and never throws; both then live in the mutation only.
 */
export interface JoinKeyStore {
  get(dropId: string): IdempotencyKey | null;
  set(dropId: string, key: IdempotencyKey): void;
  /** The open sends' ids: while there is one, the join may have charged. */
  openSends(dropId: string): string[];
  /** A send is leaving with this key: it is open from here. */
  markSent(dropId: string, key: IdempotencyKey, send: string): void;
  /** This send was answered. The others stay open. */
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
  const openSends = (dropId: string) =>
    (attempt((store) => store.getItem(SENT + dropId)) ?? "").split(",").filter(Boolean);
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
    openSends,
    markSent(dropId, key, send) {
      set(dropId, key); // an older send's answer may have cleared it while this one waited for its token
      const open = [...openSends(dropId), send].join(",");
      attempt((store) => store.setItem(SENT + dropId, open));
    },
    unmarkSent(dropId, send) {
      const others = openSends(dropId).filter((id) => id !== send);
      attempt((store) =>
        others.length
          ? store.setItem(SENT + dropId, others.join(","))
          : store.removeItem(SENT + dropId),
      );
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

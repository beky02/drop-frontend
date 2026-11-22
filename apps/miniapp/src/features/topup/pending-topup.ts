/** One for the whole wallet: a top-up credits the balance every drop pays from (money re-check of M1). */
const KEY = "drop.topup.pending";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A top-up order telebirr may still pay: kept from before its sheet opens (F04c K3). */
export interface PendingTopup {
  orderId: string;
  amountSantim: number;
}

/**
 * The order telebirr may still pay, kept for the whole wallet (not per drop: every drop pays from the same balance) so a second
 * tap — on this drop or another, or after a reload — checks it instead of paying a second order (review M1):
 * `GET /wallet/topups/{orderId}` first; only FAILED, EXPIRED or an unknown order allows a new one. Only the id and the
 * amount are kept, never the payload. Storage that refuses never throws: the order then lives in memory, until a
 * reload (F04c K3).
 */
export interface PendingTopups {
  get(): PendingTopup | null;
  set(topup: PendingTopup): void;
  clear(): void;
  /** Forget this order, and only it: a late answer about it mustn't forget a newer one. */
  release(orderId: string): void;
}

function parse(raw: string): PendingTopup | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const { orderId, amountSantim } = value as Record<string, unknown>;
    if (typeof orderId !== "string" || !UUID.test(orderId)) return null;
    if (
      typeof amountSantim !== "number" ||
      !Number.isSafeInteger(amountSantim) ||
      amountSantim <= 0
    ) {
      return null;
    }
    return { orderId, amountSantim };
  } catch {
    return null;
  }
}

export function createPendingTopups(storage: () => Storage | undefined): PendingTopups {
  const attempt = <T>(run: (store: Storage) => T): T | undefined => {
    const store = storage();
    if (!store) return undefined;
    try {
      return run(store);
    } catch {
      return undefined;
    }
  };
  /** The last order set, and whether storage took it. */
  let last: { topup: PendingTopup; stored: boolean } | null = null;
  const get = () => {
    if (last && !last.stored) return last.topup; // what storage holds, if anything, is older
    const raw = attempt((store) => store.getItem(KEY));
    if (raw === undefined) return last?.topup ?? null; // unreadable
    if (raw === null) return null;
    const topup = parse(raw);
    if (!topup) attempt((store) => store.removeItem(KEY));
    return topup;
  };
  const clear = () => {
    last = null;
    attempt((store) => store.removeItem(KEY));
  };
  return {
    get,
    set(topup) {
      const stored = attempt((store) => {
        store.setItem(KEY, JSON.stringify(topup));
        return true;
      });
      last = { topup, stored: stored === true };
    },
    clear,
    release(orderId) {
      if (get()?.orderId === orderId) clear();
    },
  };
}

/** The app's store: this tab's sessionStorage (none while prerendering). */
export const pendingTopups = createPendingTopups(() =>
  typeof window === "undefined" ? undefined : window.sessionStorage,
);

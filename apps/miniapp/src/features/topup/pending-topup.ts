/** One for the whole wallet: a top-up credits the balance every drop pays from (money re-check of M1). */
const KEY = "drop.topup.pending";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A top-up order telebirr may still pay: the server said PENDING when the polling stopped. */
export interface PendingTopup {
  orderId: string;
  amountSantim: number;
}

/**
 * The order A4b left PENDING, kept for the whole wallet (not per drop: every drop pays from the same balance) so a second
 * tap — on this drop or another, or after a reload — checks it instead of paying a second order (review M1):
 * `GET /wallet/topups/{orderId}` first; only FAILED, EXPIRED or an unknown order allows a new one. Only the id and the
 * amount are kept, never the payload. Storage that refuses keeps nothing and never throws.
 */
export interface PendingTopups {
  get(): PendingTopup | null;
  set(topup: PendingTopup): void;
  clear(): void;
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
  return {
    get() {
      const raw = attempt((store) => store.getItem(KEY));
      if (raw === undefined || raw === null) return null;
      const topup = parse(raw);
      if (!topup) attempt((store) => store.removeItem(KEY));
      return topup;
    },
    set(topup) {
      attempt((store) => store.setItem(KEY, JSON.stringify(topup)));
    },
    clear() {
      attempt((store) => store.removeItem(KEY));
    },
  };
}

/** The app's store: this tab's sessionStorage (none while prerendering). */
export const pendingTopups = createPendingTopups(() =>
  typeof window === "undefined" ? undefined : window.sessionStorage,
);

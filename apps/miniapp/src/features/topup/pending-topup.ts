import { isIdempotencyKey, newIdempotencyKey, type IdempotencyKey } from "@drop/api";
import { createTabStore, tabStorage } from "../../lib/tab-store";

/** Per owner (`Me.userId`), for the whole wallet: a top-up credits the balance every drop pays from (review M1). */
const PREFIX = "drop.topup.pending.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An order id we can keep: one that a reload reads back. */
export const isOrderId = (value: unknown): value is string =>
  typeof value === "string" && UUID.test(value);
const isAmount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;

/** An order telebirr may take: written down before its payload goes to `bridge.pay`. */
export interface PendingTopup {
  orderId: string;
  amountSantim: number;
}

/** A create on its way, or one that got no usable answer. Its payload never reached telebirr, so it isn't payable. */
export interface OpeningTopup {
  key: IdempotencyKey;
  amountSantim: number;
}

export type TopupRecord = PendingTopup | OpeningTopup;

/**
 * One owner's one record (F04d D1): a create or an order, so two orders telebirr may take can't both be there. Only
 * ids and the amount are kept, never the payload. Nothing here throws.
 */
export interface OwnerTopups {
  get(): PendingTopup | null;
  opening(): OpeningTopup | null;
  /** Either of them. The same object until it changes. */
  record(): TopupRecord | null;
  /**
   * Writes a create down and answers its key, or null and then nothing may be sent: an order is there, or storage
   * can't say or can't save it (plan Q5). The same amount again is the same action and key (R19). Another amount is
   * a new action: the replaced create can't be opened any more.
   */
  begin(amountSantim: number, key?: IdempotencyKey): IdempotencyKey | null;
  /** Turns that create into its order. False: not that create, or not saved. Then no sheet may open. */
  open(key: IdempotencyKey, orderId: string): boolean;
  /** Forgets that order, and only it: a late answer about it mustn't forget a newer one. */
  release(orderId: string): void;
  /** Forgets that create, and only it. */
  abandon(key: IdempotencyKey): void;
  /** Whether that order is no longer kept, as far as storage can say: false when it can't (F04e A6). */
  released(orderId: string): boolean;
}

export interface PendingTopups {
  of(owner: string): OwnerTopups;
  subscribe(listener: () => void): () => void;
}

function parse(raw: string): TopupRecord | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const { orderId, key, amountSantim } = value as Record<string, unknown>;
    if (!isAmount(amountSantim)) return null;
    if (isOrderId(orderId)) return { orderId, amountSantim };
    return isIdempotencyKey(key) ? { key, amountSantim } : null;
  } catch {
    return null;
  }
}

const orderIn = (record: TopupRecord | null | undefined) =>
  record && "orderId" in record ? record : null;
const createIn = (record: TopupRecord | null | undefined) =>
  record && "key" in record ? record : null;

export function createPendingTopups(storage: () => Storage | undefined): PendingTopups {
  const tab = createTabStore(storage);
  const last = new Map<string, { raw: string; record: TopupRecord }>();

  function of(owner: string): OwnerTopups {
    const name = PREFIX + owner;
    /** `undefined`: storage can't say, so there may be an order. */
    const read = (): TopupRecord | null | undefined => {
      const raw = tab.get(name);
      if (raw === null || raw === undefined) return raw;
      const known = last.get(name);
      if (known?.raw === raw) return known.record;
      const record = parse(raw);
      if (record) last.set(name, { raw, record });
      else tab.discard(name);
      return record;
    };
    const write = (record: TopupRecord | null) => tab.set(name, record && JSON.stringify(record));

    return {
      get: () => orderIn(read()),
      opening: () => createIn(read()),
      record: () => read() ?? null,
      begin(amountSantim, key = newIdempotencyKey()) {
        const was = read();
        if (was === undefined || orderIn(was) || !isAmount(amountSantim)) return null;
        const kept = createIn(was);
        const next = {
          key: kept?.amountSantim === amountSantim ? kept.key : key,
          amountSantim,
        };
        if (write(next)) return next.key;
        write(was); // not saved: as if never tapped
        return null;
      },
      open(key, orderId) {
        const create = createIn(read());
        if (create?.key !== key || !isOrderId(orderId)) return false;
        if (write({ orderId, amountSantim: create.amountSantim })) return true;
        write(create); // not saved: no sheet opens, so nothing is payable
        return false;
      },
      release(orderId) {
        if (orderIn(read())?.orderId === orderId) write(null);
      },
      abandon(key) {
        if (createIn(read())?.key === key) write(null);
      },
      released(orderId) {
        const record = read();
        return record !== undefined && orderIn(record)?.orderId !== orderId;
      },
    };
  }

  return { of, subscribe: tab.subscribe };
}

/** The app's store. */
export const pendingTopups = createPendingTopups(tabStorage);

import { newIdempotencyKey } from "@drop/api";
import { describe, expect, it, vi } from "vitest";
import { memoryStorage } from "../../test/app";
import { createPendingTopups } from "./pending-topup";

const ORDER = "f0000000-0000-4000-8000-000000000001";
const OTHER_ORDER = "f0000000-0000-4000-8000-000000000002";
const USER = "a0000000-0000-4000-8000-000000000042";
const B_USER = "b0000000-0000-4000-8000-00000000000b";
const NAME = `drop.topup.pending.${USER}`;
const refuse = () => {
  throw new DOMException("refused", "SecurityError");
};
const topupsOf = (storage: () => Storage | undefined, user = USER) =>
  createPendingTopups(storage).of(user);

/** A create and then its order: the only way an order gets in. */
function withOrder(storage: Storage, amountSantim = 5000) {
  const topups = topupsOf(() => storage);
  const key = topups.begin(amountSantim)!;
  expect(topups.open(key, ORDER)).toBe(true);
  return topups;
}

describe("pending top-ups: an order telebirr may still pay, kept for its owner's whole wallet (review M1, F04d D1)", () => {
  it("keeps the order id and amount across a reload, and forgets it on release", () => {
    const storage = memoryStorage();
    withOrder(storage);
    const afterReload = topupsOf(() => storage);
    expect(afterReload.get()).toEqual({ orderId: ORDER, amountSantim: 5000 });
    afterReload.release(ORDER);
    expect(afterReload.get()).toBeNull();
    expect(storage.getItem(NAME)).toBeNull();
  });

  it("a stored value that isn't an order id and a whole positive amount is dropped and read as none", () => {
    for (const bad of [
      "not json",
      JSON.stringify({ orderId: "x", amountSantim: 5000 }),
      JSON.stringify({ orderId: ORDER, amountSantim: 50.5 }),
      JSON.stringify({ orderId: ORDER, amountSantim: -100 }),
      JSON.stringify({ orderId: ORDER }),
      JSON.stringify({ key: "not-a-key", amountSantim: 5000 }),
      "null",
    ]) {
      const storage = memoryStorage();
      storage.setItem(NAME, bad);
      expect(topupsOf(() => storage).get()).toBeNull();
      expect(storage.getItem(NAME)).toBeNull();
    }
  });

  it("without storage (or one that throws) no top-up begins, and nothing throws (Q5)", () => {
    const none = topupsOf(() => undefined);
    expect(none.begin(5000)).toBeNull();
    expect(none.get()).toBeNull();
    const unreadable = memoryStorage();
    unreadable.getItem = refuse;
    for (const storage of [() => unreadable, refuse]) {
      const topups = topupsOf(storage);
      expect(() => topups.get()).not.toThrow();
      expect(topups.begin(5000)).toBeNull();
    }
  });

  it("a read that fails once doesn't let a create replace the order it couldn't see (Q5)", () => {
    const storage = memoryStorage();
    const topups = withOrder(storage);
    const getItem = storage.getItem.bind(storage);
    let failing = true;
    storage.getItem = (name) => {
      if (failing) {
        failing = false;
        refuse();
      }
      return getItem(name);
    };
    expect(topups.begin(20000)).toBeNull();
    expect(topups.get()).toEqual({ orderId: ORDER, amountSantim: 5000 });
  });

  it.each([
    ["throws", refuse],
    ["drops it silently", () => {}],
  ])("a write that %s: no top-up begins, and no create is left behind (Q5)", (_, setItem) => {
    const storage = memoryStorage();
    storage.setItem = setItem;
    const topups = topupsOf(() => storage);
    expect(topups.begin(5000)).toBeNull();
    expect(topups.opening()).toBeNull();
  });

  it.each([
    ["throws", refuse],
    ["drops it silently", () => {}],
  ])("an order whose write %s isn't opened: the create stays, nothing is payable", (_, setItem) => {
    const storage = memoryStorage();
    const topups = topupsOf(() => storage);
    const key = topups.begin(5000)!;
    storage.setItem = setItem;
    expect(topups.open(key, ORDER)).toBe(false);
    expect(topups.get()).toBeNull();
    expect(topups.opening()).toEqual({ key, amountSantim: 5000 });
  });

  it("while there is an order nothing begins: not the same amount, not another", () => {
    const topups = withOrder(memoryStorage());
    expect(topups.begin(5000)).toBeNull();
    expect(topups.begin(20000, newIdempotencyKey())).toBeNull();
    expect(topups.get()).toEqual({ orderId: ORDER, amountSantim: 5000 });
  });

  it("R19: the same amount again is the same key, also after a reload; another amount is a new action", () => {
    const storage = memoryStorage();
    const key = topupsOf(() => storage).begin(5000)!;
    const afterReload = topupsOf(() => storage);
    expect(afterReload.begin(5000)).toBe(key);
    const other = afterReload.begin(20000)!;
    expect(other).not.toBe(key);
    expect(afterReload.opening()).toEqual({ key: other, amountSantim: 20000 });
  });

  it.each([0, -100, 50.5, Number.NaN])("an amount of %s never begins", (amountSantim) => {
    expect(topupsOf(memoryStorage).begin(amountSantim)).toBeNull();
  });

  it("only the create's own key opens an order, with the create's amount", () => {
    const topups = topupsOf(memoryStorage);
    const storage = memoryStorage();
    const own = topupsOf(() => storage);
    expect(topups.open(newIdempotencyKey(), ORDER)).toBe(false);
    const replaced = own.begin(5000)!;
    const key = own.begin(20000)!;
    expect(own.open(replaced, ORDER)).toBe(false);
    expect(own.open(key, ORDER)).toBe(true);
    expect(own.get()).toEqual({ orderId: ORDER, amountSantim: 20000 });
  });

  it("an order id that a reload would drop as invalid is never opened", () => {
    const storage = memoryStorage();
    const topups = topupsOf(() => storage);
    const key = topups.begin(5000)!;
    expect(topups.open(key, "order-1")).toBe(false);
    expect(topups.get()).toBeNull();
  });

  it("release forgets that order only; abandon that create only", () => {
    const storage = memoryStorage();
    const topups = topupsOf(() => storage);
    const key = topups.begin(5000)!;
    topups.abandon(newIdempotencyKey());
    topups.release(ORDER);
    expect(topups.opening()).toEqual({ key, amountSantim: 5000 });
    topups.open(key, ORDER);
    topups.release(OTHER_ORDER);
    topups.abandon(key);
    expect(topups.get()).toEqual({ orderId: ORDER, amountSantim: 5000 });
    topups.release(ORDER);
    const next = topups.begin(5000)!;
    expect(next).not.toBe(key);
    topups.abandon(next);
    expect(topups.record()).toBeNull();
  });

  it("released: only when storage says the order is gone — never when it can't say (F04e A6)", () => {
    const storage = memoryStorage();
    let broken = false;
    const topups = topupsOf(() => {
      if (broken) refuse();
      return storage;
    });
    const key = topups.begin(5000)!;
    topups.open(key, ORDER);
    expect(topups.released(ORDER)).toBe(false);
    broken = true;
    expect(topups.released(ORDER)).toBe(false);
    broken = false;
    topups.release(ORDER);
    expect(topups.released(ORDER)).toBe(true);
    topups.open(topups.begin(10000)!, OTHER_ORDER);
    expect(topups.released(ORDER)).toBe(true);
    expect(topups.released(OTHER_ORDER)).toBe(false);
  });

  it("removeItem refused: a released order stays released after a reload", () => {
    const storage = memoryStorage();
    const topups = withOrder(storage);
    storage.removeItem = refuse;
    topups.release(ORDER);
    expect(topups.get()).toBeNull();
    expect(topupsOf(() => storage).get()).toBeNull();
  });

  it("is its owner's: another user neither sees, releases nor waits for it (AC 4)", () => {
    const storage = memoryStorage();
    const all = createPendingTopups(() => storage);
    const key = all.of(USER).begin(20000)!;
    all.of(USER).open(key, ORDER);
    expect(all.of(B_USER).record()).toBeNull();
    all.of(B_USER).release(ORDER);
    expect(all.of(B_USER).begin(5000)).not.toBeNull();
    expect(all.of(USER).get()).toEqual({ orderId: ORDER, amountSantim: 20000 });
  });

  it("reads as the same object until it changes, and says when it does (useSyncExternalStore)", () => {
    const storage = memoryStorage();
    const all = createPendingTopups(() => storage);
    const changed = vi.fn();
    all.subscribe(changed);
    const key = all.of(USER).begin(5000)!;
    expect(all.of(USER).record()).toBe(all.of(USER).record());
    all.of(USER).open(key, ORDER);
    expect(all.of(USER).record()).toEqual({ orderId: ORDER, amountSantim: 5000 });
    expect(all.of(USER).record()).toBe(all.of(USER).record());
    expect(changed).toHaveBeenCalledTimes(2);
  });
});

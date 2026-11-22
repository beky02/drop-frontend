import { describe, expect, it } from "vitest";
import { memoryStorage } from "../../test/app";
import { createPendingTopups } from "./pending-topup";

const ORDER = "f0000000-0000-4000-8000-000000000001";

describe("pending top-ups: an order telebirr may still pay, kept for the whole wallet (review M1)", () => {
  it("keeps the order id and amount across a reload, and forgets it on clear", () => {
    const storage = memoryStorage();
    createPendingTopups(() => storage).set({ orderId: ORDER, amountSantim: 5000 });
    const afterReload = createPendingTopups(() => storage);
    expect(afterReload.get()).toEqual({ orderId: ORDER, amountSantim: 5000 });
    afterReload.clear();
    expect(afterReload.get()).toBeNull();
  });

  it("a stored value that isn't an order id and a whole positive amount is dropped and read as none", () => {
    for (const bad of [
      "not json",
      JSON.stringify({ orderId: "x", amountSantim: 5000 }),
      JSON.stringify({ orderId: ORDER, amountSantim: 50.5 }),
      JSON.stringify({ orderId: ORDER, amountSantim: -100 }),
      JSON.stringify({ orderId: ORDER }),
    ]) {
      const storage = memoryStorage();
      storage.setItem("drop.topup.pending", bad);
      expect(createPendingTopups(() => storage).get()).toBeNull();
      expect(storage.getItem("drop.topup.pending")).toBeNull();
    }
  });

  it("without storage (or one that throws) the order is kept until a reload, and nothing throws (F04c K3)", () => {
    const order = { orderId: ORDER, amountSantim: 5000 };
    const unreadable = memoryStorage();
    unreadable.getItem = () => {
      throw new DOMException("denied", "SecurityError");
    };
    const unwritable = memoryStorage();
    unwritable.setItem("drop.topup.pending", JSON.stringify({ ...order, amountSantim: 10000 })); // an older one
    unwritable.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    for (const storage of [() => undefined, () => unreadable, () => unwritable]) {
      const pending = createPendingTopups(storage);
      expect(() => pending.get()).not.toThrow();
      pending.set(order);
      expect(pending.get()).toEqual(order);
    }
    const none = createPendingTopups(() => undefined);
    none.set(order);
    expect(createPendingTopups(() => undefined).get()).toBeNull(); // a reload
    none.clear();
    expect(none.get()).toBeNull();
  });
});

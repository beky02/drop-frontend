import { describe, expect, it } from "vitest";
import { memoryStorage } from "../../test/app";
import { createPendingTopups } from "./pending-topup";

const DROP = "d0000000-0000-4000-8000-000000055000";
const ORDER = "f0000000-0000-4000-8000-000000000001";

describe("pending top-ups: an order telebirr may still pay, kept by drop id (review M1)", () => {
  it("keeps the order id and amount across a reload, and forgets it on clear", () => {
    const storage = memoryStorage();
    createPendingTopups(() => storage).set(DROP, { orderId: ORDER, amountSantim: 5000 });
    const afterReload = createPendingTopups(() => storage);
    expect(afterReload.get(DROP)).toEqual({ orderId: ORDER, amountSantim: 5000 });
    afterReload.clear(DROP);
    expect(afterReload.get(DROP)).toBeNull();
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
      storage.setItem(`drop.topup.${DROP}`, bad);
      expect(createPendingTopups(() => storage).get(DROP)).toBeNull();
      expect(storage.getItem(`drop.topup.${DROP}`)).toBeNull();
    }
  });

  it("without storage (or one that throws) nothing is kept and nothing throws", () => {
    const none = createPendingTopups(() => undefined);
    none.set(DROP, { orderId: ORDER, amountSantim: 5000 });
    expect(none.get(DROP)).toBeNull();
    const refusing = memoryStorage();
    refusing.getItem = () => {
      throw new DOMException("denied", "SecurityError");
    };
    expect(() => createPendingTopups(() => refusing).get(DROP)).not.toThrow();
  });
});

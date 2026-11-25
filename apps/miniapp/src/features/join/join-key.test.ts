import { newIdempotencyKey } from "@drop/api";
import { describe, expect, it } from "vitest";
import { memoryStorage } from "../../test/app";
import { createJoinKeys } from "./join-key";

const USER = "a0000000-0000-4000-8000-000000000042";
const B_USER = "b0000000-0000-4000-8000-00000000000b";
const createJoinKeyStore = (storage: () => Storage | undefined) => createJoinKeys(storage).of(USER);

const DROP = "d0000000-0000-4000-8000-000000055000";
const OTHER = "d0000000-0000-4000-8000-0000000a1700";

describe("the join key store: one Idempotency-Key per join, kept in sessionStorage by owner and drop id", () => {
  it("keeps a key per drop across a reload (a new store on the same storage)", () => {
    const storage = memoryStorage();
    const key = newIdempotencyKey();
    createJoinKeyStore(() => storage).set(DROP, key);
    const afterReload = createJoinKeyStore(() => storage);
    expect(afterReload.get(DROP)).toBe(key);
    expect(afterReload.get(OTHER)).toBeNull();
    expect(storage.getItem(`drop.join.${USER}.${DROP}`)).toBe(key);
  });

  it("clear forgets only that drop's key", () => {
    const storage = memoryStorage();
    const keys = createJoinKeyStore(() => storage);
    const [a, b] = [newIdempotencyKey(), newIdempotencyKey()];
    keys.set(DROP, a);
    keys.set(OTHER, b);
    keys.clear(DROP);
    expect(keys.get(DROP)).toBeNull();
    expect(keys.get(OTHER)).toBe(b);
  });

  it("a stored value that isn't a UUID v4 is never sent: dropped, and read as none", () => {
    const storage = memoryStorage();
    storage.setItem(`drop.join.${USER}.${DROP}`, "not-a-key");
    const keys = createJoinKeyStore(() => storage);
    expect(keys.get(DROP)).toBeNull();
    expect(storage.getItem(`drop.join.${USER}.${DROP}`)).toBeNull();
  });

  it("without storage (prerendering, a WebView that refuses it) a key lasts until a reload and nothing throws", () => {
    const none = createJoinKeyStore(() => undefined);
    const key = newIdempotencyKey();
    none.set(DROP, key);
    expect(none.get(DROP)).toBe(key);
    expect(createJoinKeyStore(() => undefined).get(DROP)).toBeNull(); // a reload
    const refusing = memoryStorage();
    refusing.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    refusing.getItem = () => {
      throw new DOMException("denied", "SecurityError");
    };
    const keys = createJoinKeyStore(() => refusing);
    expect(() => keys.set(DROP, newIdempotencyKey())).not.toThrow();
    expect(keys.get(DROP)).not.toBeNull();
    expect(() => keys.clear(DROP)).not.toThrow();
    expect(keys.get(DROP)).toBeNull();
  });

  it("is its owner's: another user neither reads, marks nor clears it (F04d D5)", () => {
    const storage = memoryStorage();
    const all = createJoinKeys(() => storage);
    const key = newIdempotencyKey();
    all.of(USER).markSent(DROP, key, "send-1");
    expect(all.of(B_USER).get(DROP)).toBeNull();
    expect(all.of(B_USER).openSends(DROP)).toEqual([]);
    all.of(B_USER).unmarkSent(DROP, "send-1");
    all.of(B_USER).clear(DROP);
    expect(all.of(USER).get(DROP)).toBe(key);
    expect(all.of(USER).openSends(DROP)).toEqual(["send-1"]);
  });

  it("a read that fails once forgets no open send and no key (review Q4)", () => {
    const storage = memoryStorage();
    const keys = createJoinKeys(() => storage).of(USER);
    const key = newIdempotencyKey();
    keys.markSent(DROP, key, "older");
    const getItem = storage.getItem.bind(storage);
    let failing = true;
    storage.getItem = (name) => {
      if (failing && name.includes(".sent.")) {
        failing = false;
        throw new DOMException("denied", "SecurityError");
      }
      return getItem(name);
    };
    keys.markSent(DROP, key, "newer");
    expect(keys.openSends(DROP)).toEqual(["older", "newer"]);
    storage.getItem = () => {
      throw new DOMException("denied", "SecurityError");
    };
    expect(keys.get(DROP)).toBe(key);
  });

  it("a read that fails after a reload is can't say: nothing is written over the kept key or its open sends (F04e A1)", () => {
    const storage = memoryStorage();
    const key = newIdempotencyKey();
    createJoinKeys(() => storage)
      .of(USER)
      .markSent(DROP, key, "older");
    const getItem = storage.getItem.bind(storage);
    let failing = true;
    storage.getItem = (name) => {
      if (failing) throw new DOMException("denied", "SecurityError");
      return getItem(name);
    };
    const keys = createJoinKeys(() => storage).of(USER); // a reload
    keys.set(DROP, newIdempotencyKey());
    keys.markSent(DROP, newIdempotencyKey(), "newer");
    failing = false;
    expect(keys.get(DROP)).toBe(key);
    expect(keys.openSends(DROP)).toEqual(["older"]);
  });

  it("readable: whether the key and the open sends can be read, or are known in this page (F04e A1)", () => {
    const storage = memoryStorage();
    const getItem = storage.getItem.bind(storage);
    let failing = true;
    storage.getItem = (name) => {
      if (failing) throw new DOMException("denied", "SecurityError");
      return getItem(name);
    };
    const keys = createJoinKeyStore(() => storage);
    expect(keys.readable(DROP)).toBe(false);
    failing = false;
    expect(keys.readable(DROP)).toBe(true);
    failing = true;
    expect(keys.readable(DROP)).toBe(true); // known in this page now
    expect(keys.readable(OTHER)).toBe(false);
    // No storage at all can't have kept anything: nothing kept, and the join works from memory.
    expect(createJoinKeyStore(() => undefined).readable(DROP)).toBe(true);
    const throwingGetter = createJoinKeyStore(() => {
      throw new DOMException("denied", "SecurityError");
    });
    expect(throwingGetter.readable(DROP)).toBe(true);
  });

  it("every key a 200/201 ended stays ended, not only the last one (F04e review Q5)", () => {
    const storage = memoryStorage();
    const keys = createJoinKeyStore(() => storage);
    const [first, second] = [newIdempotencyKey(), newIdempotencyKey()];
    keys.joined(DROP, first);
    keys.joined(DROP, second); // a 200 ALREADY_JOINED for another key
    keys.markSent(DROP, first, "late");
    expect(keys.openSends(DROP)).toEqual([]);
    expect(keys.get(DROP)).toBeNull();
  });
});

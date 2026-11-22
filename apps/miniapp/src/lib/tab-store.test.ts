// F04d: what a money action must not forget. A write counts as saved only when storage reads it back.
import { describe, expect, it, vi } from "vitest";
import { memoryStorage } from "../test/app";
import { createTabStore } from "./tab-store";

function refuse(): never {
  throw new DOMException("refused", "SecurityError");
}

describe("the tab's store (F04d D1)", () => {
  it("says a write is saved, and a reload reads it", () => {
    const storage = memoryStorage();
    expect(createTabStore(() => storage).set("a", "1")).toBe(true);
    expect(createTabStore(() => storage).get("a")).toBe("1");
  });

  it.each([
    ["throws", refuse],
    ["drops the write silently", () => {}],
    ["keeps something else", null],
  ] as const)("a setItem that %s isn't saved: this page still has it", (_, setItem) => {
    const storage = memoryStorage();
    const { setItem: write } = storage;
    write("a", "older");
    storage.setItem = setItem ?? ((name) => write(name, "cut"));
    const tab = createTabStore(() => storage);
    expect(tab.set("a", "newer")).toBe(false);
    expect(tab.get("a")).toBe("newer");
    expect(createTabStore(() => storage).get("a")).not.toBe("newer");
  });

  it("a write that can't be read back isn't saved", () => {
    const storage = memoryStorage();
    storage.getItem = refuse;
    expect(createTabStore(() => storage).set("a", "1")).toBe(false);
  });

  const unsayable: [string, () => Storage | undefined][] = [
    ["no storage", () => undefined],
    ["storage that can't be reached", refuse],
    ["storage that can't be read", () => Object.assign(memoryStorage(), { getItem: refuse })],
  ];
  it.each(unsayable)("%s: can't say, which is not the same as none", (_, storage) => {
    const tab = createTabStore(storage);
    expect(tab.get("a")).toBeUndefined();
    expect(tab.set("a", "1")).toBe(false);
    expect(tab.get("a")).toBe("1");
  });

  it("none reads as null", () => {
    expect(createTabStore(memoryStorage).get("a")).toBeNull();
  });

  it("a saved write replaces what memory kept for a refused one", () => {
    const storage = memoryStorage();
    const { setItem } = storage;
    storage.setItem = refuse;
    const tab = createTabStore(() => storage);
    tab.set("a", "1");
    storage.setItem = setItem;
    expect(tab.set("a", "2")).toBe(true);
    storage.setItem("a", "3");
    expect(tab.get("a")).toBe("3");
  });

  it("removeItem refused: forgotten through setItem, also after a reload", () => {
    const storage = memoryStorage();
    storage.setItem("a", "1");
    storage.removeItem = refuse;
    const tab = createTabStore(() => storage);
    expect(tab.set("a", null)).toBe(true);
    expect(tab.get("a")).toBeNull();
    expect(createTabStore(() => storage).get("a")).toBeNull();
  });

  it("nothing can be written: this page has forgotten it", () => {
    const storage = memoryStorage();
    storage.setItem("a", "1");
    storage.removeItem = refuse;
    storage.setItem = refuse;
    const tab = createTabStore(() => storage);
    expect(tab.set("a", null)).toBe(false);
    expect(tab.get("a")).toBeNull();
  });

  it("tells subscribers of every change, saved or not; not after they leave", () => {
    const storage = memoryStorage();
    const tab = createTabStore(() => storage);
    const listener = vi.fn();
    const stop = tab.subscribe(listener);
    tab.set("a", "1");
    storage.setItem = refuse;
    tab.set("a", "2");
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    tab.set("a", "3");
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("discard removes what isn't ours and tells nobody (a render may be reading it)", () => {
    const storage = memoryStorage();
    storage.setItem("a", "not ours");
    const tab = createTabStore(() => storage);
    const listener = vi.fn();
    tab.subscribe(listener);
    tab.discard("a");
    expect(storage.getItem("a")).toBeNull();
    expect(listener).not.toHaveBeenCalled();
    storage.removeItem = refuse;
    expect(() => tab.discard("a")).not.toThrow();
  });
});

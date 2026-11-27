import { describe, expect, it } from "vitest";
import { DEVICE_PREFS_KEY, createDevicePrefs } from "./device-prefs";
import type { KeyValueStorage } from "./storage";

function memory(
  initial: Record<string, string> = {},
): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

const throwing: KeyValueStorage = {
  getItem: () => {
    throw new Error("SecurityError: storage is disabled");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
};

describe("device preferences (F24b, ADR-F11: persisted through the storage wrapper)", () => {
  it("defaults: sound on, balance shown", () => {
    const prefs = createDevicePrefs(() => memory());
    expect(prefs.getState()).toMatchObject({ sound: true, hideBalance: false });
  });

  it("the first render has the defaults (the exported HTML's): the saved value only after hydrate()", () => {
    const storage = memory({
      [DEVICE_PREFS_KEY]: JSON.stringify({ sound: false, hideBalance: true }),
    });
    const prefs = createDevicePrefs(() => storage);
    expect(prefs.getState()).toMatchObject({ sound: true, hideBalance: false });
    prefs.getState().hydrate();
    expect(prefs.getState()).toMatchObject({ sound: false, hideBalance: true });
  });

  it("a change before hydrate() reads the saved value first: the other preference keeps its saved value", () => {
    const storage = memory({
      [DEVICE_PREFS_KEY]: JSON.stringify({ sound: false, hideBalance: true }),
    });
    const prefs = createDevicePrefs(() => storage);
    prefs.getState().setSound(true);
    expect(prefs.getState()).toMatchObject({ sound: true, hideBalance: true });
    expect(JSON.parse(storage.data.get(DEVICE_PREFS_KEY)!)).toEqual({
      sound: true,
      hideBalance: true,
    });
  });

  it("restores a saved value and saves each change under the versioned key", () => {
    const storage = memory({
      [DEVICE_PREFS_KEY]: JSON.stringify({ sound: false, hideBalance: true }),
    });
    const prefs = createDevicePrefs(() => storage);
    prefs.getState().hydrate();
    expect(prefs.getState()).toMatchObject({ sound: false, hideBalance: true });
    prefs.getState().setHideBalance(false);
    prefs.getState().setSound(true);
    expect(JSON.parse(storage.data.get(DEVICE_PREFS_KEY)!)).toEqual({
      sound: true,
      hideBalance: false,
    });
    expect(DEVICE_PREFS_KEY).toBe("drop.devicePrefs.v1");
  });

  it("a storage that throws on read and write: defaults, the change still applies, never a throw", () => {
    const prefs = createDevicePrefs(() => throwing);
    expect(() => prefs.getState().hydrate()).not.toThrow();
    expect(prefs.getState()).toMatchObject({ sound: true, hideBalance: false });
    expect(() => prefs.getState().setHideBalance(true)).not.toThrow();
    expect(prefs.getState().hideBalance).toBe(true);
  });

  it("no storage at all (the exported HTML, a refused WebView): defaults", () => {
    const prefs = createDevicePrefs(() => undefined);
    prefs.getState().hydrate();
    expect(prefs.getState()).toMatchObject({ sound: true, hideBalance: false });
    expect(() => prefs.getState().setSound(false)).not.toThrow();
  });

  it.each([
    [
      "an old version's key only",
      { "drop.devicePrefs": JSON.stringify({ sound: false, hideBalance: true }) },
    ],
    ["not JSON", { [DEVICE_PREFS_KEY]: "{sound:" }],
    ["the wrong shape", { [DEVICE_PREFS_KEY]: JSON.stringify({ sound: "no", hideBalance: 1 }) }],
    ["a field missing", { [DEVICE_PREFS_KEY]: JSON.stringify({ sound: false }) }],
    ["an array", { [DEVICE_PREFS_KEY]: "[true,false]" }],
    ["null", { [DEVICE_PREFS_KEY]: "null" }],
  ])("%s → the defaults, never a throw", (_, initial) => {
    const prefs = createDevicePrefs(() => memory(initial));
    expect(() => prefs.getState().hydrate()).not.toThrow();
    expect(prefs.getState()).toMatchObject({ sound: true, hideBalance: false });
  });

  it("stores only the two preferences: nothing personal, no extra field kept", () => {
    const storage = memory({
      [DEVICE_PREFS_KEY]: JSON.stringify({
        sound: false,
        hideBalance: true,
        phone: "+251912345142",
      }),
    });
    const prefs = createDevicePrefs(() => storage);
    prefs.getState().setSound(true);
    expect(JSON.parse(storage.data.get(DEVICE_PREFS_KEY)!)).toEqual({
      sound: true,
      hideBalance: true,
    });
  });
});

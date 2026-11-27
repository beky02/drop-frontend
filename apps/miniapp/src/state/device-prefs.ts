"use client";

// This phone's preferences (ADR-F11): sound and "hide balance". PERSISTED through ./storage.ts under
// `drop.devicePrefs.v1` — per device, not per user, and nothing personal. Me's toggles write them (F30); the shell's
// WalletChip reads `hideBalance` (F24b). The store starts with the defaults, the exported HTML's values, so a reader
// hydrates without a mismatch; the saved value is read once after mount (`hydrate()`, the shell's effect) or before
// the first change, whichever comes first.
import { create } from "zustand";
import { readJson, writeJson, type KeyValueStorage, type StoreKey } from "./storage";

export const DEVICE_PREFS_KEY: StoreKey = "drop.devicePrefs.v1";

type Prefs = { sound: boolean; hideBalance: boolean };

const DEFAULTS: Prefs = { sound: true, hideBalance: false };

/** The saved value, only when it is exactly the two booleans (an older or broken value reads as the defaults). */
function parsePrefs(value: unknown): Prefs | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { sound, hideBalance } = value as Record<string, unknown>;
  return typeof sound === "boolean" && typeof hideBalance === "boolean"
    ? { sound, hideBalance }
    : null;
}

export type DevicePrefsState = Prefs & {
  /** The saved value has been read (a reset with `getInitialState()` clears it, so a test can read again). */
  hydrated: boolean;
  /** Reads the saved value into the store, once; later calls do nothing. */
  hydrate: () => void;
  setSound: (sound: boolean) => void;
  setHideBalance: (hideBalance: boolean) => void;
};

/** A prefs store over `getStorage` (a fake in tests; the browser's storage by default). */
export function createDevicePrefs(getStorage?: () => KeyValueStorage | undefined) {
  return create<DevicePrefsState>()((set, get) => {
    const load = () => {
      if (get().hydrated) return;
      set({ ...readJson(DEVICE_PREFS_KEY, parsePrefs, DEFAULTS, getStorage), hydrated: true });
    };
    const save = () => {
      const { sound, hideBalance } = get();
      writeJson(DEVICE_PREFS_KEY, { sound, hideBalance }, getStorage);
    };
    return {
      ...DEFAULTS,
      hydrated: false,
      hydrate: load,
      // A change before the read would save the other preference's default over its saved value: read first.
      setSound(sound) {
        load();
        set({ sound });
        save();
      },
      setHideBalance(hideBalance) {
        load();
        set({ hideBalance });
        save();
      },
    };
  });
}

/** The app's prefs: read through selectors (`useDevicePrefs((s) => s.hideBalance)`). */
export const useDevicePrefs = createDevicePrefs();

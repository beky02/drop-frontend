"use client";

// This phone's preferences (ADR-F11): sound and "hide balance". PERSISTED through ./storage.ts under
// `drop.devicePrefs.v1` — per device, not per user, and nothing personal. Me's toggles write them (F30); the shell's
// WalletChip reads `hideBalance` (F24b). Read once when the store is made: the exported HTML has the defaults, and the
// chip that reads it only renders once a session is signed in, after hydration.
import { create } from "zustand";
import { browserStorage, readJson, writeJson, type KeyValueStorage } from "./storage";

export const DEVICE_PREFS_KEY = "drop.devicePrefs.v1";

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
  setSound: (sound: boolean) => void;
  setHideBalance: (hideBalance: boolean) => void;
};

/** A prefs store over `getStorage` (a fake in tests). */
export function createDevicePrefs(getStorage: () => KeyValueStorage | undefined) {
  return create<DevicePrefsState>()((set, get) => {
    const save = () => {
      const { sound, hideBalance } = get();
      writeJson(DEVICE_PREFS_KEY, { sound, hideBalance }, getStorage);
    };
    return {
      ...readJson(DEVICE_PREFS_KEY, parsePrefs, DEFAULTS, getStorage),
      setSound(sound) {
        set({ sound });
        save();
      },
      setHideBalance(hideBalance) {
        set({ hideBalance });
        save();
      },
    };
  });
}

/** The app's prefs: read through selectors (`useDevicePrefs((s) => s.hideBalance)`). */
export const useDevicePrefs = createDevicePrefs(browserStorage);

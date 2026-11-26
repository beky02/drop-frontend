// The user's own record as a preset can set it, and as it survives a browser reload (F02b).
import type { components } from "../../../schema";
import type { MockDb } from "../../store";
import { consentRequiredOf } from "./fixtures";

type S = components["schemas"];

export const createStore = () => ({});

export const createCounters = () => ({});

/** The user's own record that a preset can set and that survives a browser reload (F02b): consent and preferences. */
export interface MockUser {
  consentVersion?: S["Me"]["consentVersion"];
  preferences?: Partial<S["Preferences"]>;
}

const LOCALES: readonly S["Preferences"]["locale"][] = ["am", "en", "om"];
const BOOLEAN_PREFERENCES = [
  "showMaskedPhone",
  "remindersEnabled",
  "smsReminders",
  "newDropAlerts",
] as const;

/**
 * A preset as the contract allows it, else throws: sessionStorage and Playwright bypass the types, and the mock
 * must never hold a user the contract can't describe.
 */
export function checkMockUser(value: unknown): MockUser {
  const fail = (why: string): never => {
    throw new Error(`Mock user preset: ${why}.`);
  };
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("must be an object");
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key !== "consentVersion" && key !== "preferences") {
      fail(`"${key}" isn't one it takes (consentVersion, preferences)`);
    }
  }
  const { consentVersion, preferences } = record;
  if (
    consentVersion !== undefined &&
    consentVersion !== null &&
    typeof consentVersion !== "string"
  ) {
    fail("consentVersion must be a string or null");
  }
  if (preferences !== undefined) {
    if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) {
      fail("preferences must be an object");
    }
    for (const [key, field] of Object.entries(preferences as Record<string, unknown>)) {
      if (key === "locale") {
        if (!LOCALES.includes(field as S["Preferences"]["locale"])) {
          fail(`preferences.locale must be one of ${LOCALES.join(", ")}`);
        }
      } else if ((BOOLEAN_PREFERENCES as readonly string[]).includes(key)) {
        if (typeof field !== "boolean") fail(`preferences.${key} must be true or false`);
      } else {
        fail(`preferences.${key} isn't a preference`);
      }
    }
  }
  return record as MockUser;
}

/** Applies a preset to fresh sample data. */
export function applyMockUser(db: MockDb, user: MockUser | undefined): MockDb {
  if (!user) return db;
  const { consentVersion, preferences } = checkMockUser(user);
  if (consentVersion !== undefined) {
    db.me.consentVersion = consentVersion;
    db.me.consentRequired = consentRequiredOf(db.me);
  }
  if (preferences) Object.assign(db.me.preferences, preferences);
  return db;
}

/** The user's own record as it is now (a copy). */
export function mockUserOf(db: MockDb): Required<MockUser> {
  return { consentVersion: db.me.consentVersion, preferences: { ...db.me.preferences } };
}

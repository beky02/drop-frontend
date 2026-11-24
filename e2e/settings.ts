import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import type { Schemas } from "../packages/api/src";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F2 Settings and F5 My limits with G6 (F10a), in a mock build: how screens (e2e/screens.spec.ts) and axe
// (e2e/a11y.spec.ts) reach each row of the plan's Screens and states. Data a state needs is set on the mock's db while
// `/me` is held, so the page loads with it. (Outside telebirr has no session, which a mock build can't show: it is
// covered by settings.test.tsx and limits.test.tsx.)

export const SETTINGS_STATES = [
  "default",
  "number-on",
  "saving",
  "save-failed",
  "offline",
] as const;
export type SettingsState = (typeof SETTINGS_STATES)[number];

export const LIMITS_STATES = [
  "default",
  "near",
  "at",
  "pending",
  "sheet-lower",
  "sheet-raise",
  "sheet-restarts",
  "sheet-invalid",
  "sheet-failed",
  "break-sheet",
  "exclude-sheet",
  "break-taken",
  "on-break",
  "excluded",
] as const;
export type LimitsState = (typeof LIMITS_STATES)[number];

type Copy = (typeof MESSAGES)[Locale];
type Me = Schemas["Me"];
type Limits = Partial<Me["limits"]>;

/** Set on the mock's `/me` before it answers. */
async function withMe(page: Page, change: { limits?: Limits; me?: Partial<Me> }) {
  const held = await holdRequests(page, "/me");
  return async () => {
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate((change) => {
      const me = window.__dropMocks!.db.me;
      Object.assign(me.limits, change.limits ?? {});
      Object.assign(me, change.me ?? {});
    }, change);
    await held.release();
  };
}

async function scenarios(page: Page, list: string[]) {
  await page.addInitScript(
    (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
    list,
  );
}

export async function reachSettingsState(page: Page, locale: Locale, state: SettingsState) {
  const copy = MESSAGES[locale];
  await presetLocale(page, locale);
  if (state === "save-failed") await scenarios(page, ["preferences:NETWORK"]);
  if (state === "offline") await scenarios(page, ["me:NETWORK"]);
  const saving = state === "saving" ? await holdRequests(page, "/me/preferences") : null;
  await page.goto("/settings/");
  await expect(page.getByRole("heading", { level: 1, name: copy.settings.title })).toBeVisible();
  if (state === "offline") {
    await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
    return;
  }
  const phone = page.getByRole("switch", { name: copy.settings.showPhone });
  await expect(phone).toHaveAttribute("aria-checked", "false");
  if (state === "default") return;
  await phone.click();
  if (state === "number-on") {
    await expect(phone).toHaveAttribute("aria-checked", "true");
    await expect(phone).not.toHaveAttribute("aria-busy", "true");
    return;
  }
  if (state === "saving") {
    await saving!.held();
    await expect(phone).toHaveAttribute("aria-busy", "true");
    return;
  }
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toHaveText(copy.settings.saveFailed);
  // Seen where it happened, not under the floating bottom nav (review D1).
  await expect(alert).toBeInViewport({ ratio: 1 });
  const nav = await page.getByRole("navigation").boundingBox();
  const box = await alert.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(nav!.y);
}

const SETUPS: Partial<Record<LimitsState, { limits?: Limits; me?: Partial<Me> }>> = {
  near: { limits: { todaySpentSantim: 24600 } },
  at: { limits: { todaySpentSantim: 30000 } },
  pending: {
    limits: {
      dailyLimitSantim: 20000,
      pendingDailyLimitSantim: 30000,
      pendingEffectiveAt: "2026-11-25T17:00:00.000Z",
    },
  },
  "sheet-raise": { limits: { dailyLimitSantim: 20000, todaySpentSantim: 0 } },
  "sheet-restarts": {
    limits: {
      dailyLimitSantim: 20000,
      monthlyLimitSantim: 150000,
      pendingMonthlyLimitSantim: 200000,
      pendingEffectiveAt: "2026-11-25T17:00:00.000Z",
    },
  },
  "on-break": { me: { breakUntil: "2026-12-01T17:00:00.000Z" } },
  excluded: { me: { excludedUntil: "2027-01-15T17:00:00.000Z" } },
};

/** The amount typed in a change sheet. */
const TYPED: Partial<Record<LimitsState, string>> = {
  "sheet-lower": "200",
  "sheet-raise": "300",
  "sheet-restarts": "250",
  "sheet-invalid": "400",
  "sheet-failed": "200",
};

export async function reachLimitsState(page: Page, locale: Locale, state: LimitsState) {
  const copy: Copy = MESSAGES[locale];
  await presetLocale(page, locale);
  if (state === "sheet-failed") await scenarios(page, ["limits:NETWORK"]);
  const setup = SETUPS[state];
  const apply = setup ? await withMe(page, setup) : null;
  await page.goto("/settings/limits/");
  await apply?.();
  await expect(page.getByRole("heading", { level: 1, name: copy.limits.title })).toBeVisible();
  const daily = page.getByRole("heading", { name: copy.limits.dailyTitle });
  await expect(daily).toBeVisible();

  if (state === "on-break") {
    await expect(page.getByRole("heading", { name: copy.states.breakTitle })).toBeVisible();
    return;
  }
  if (state === "excluded") {
    await expect(page.getByRole("heading", { name: copy.states.excludedTitle })).toBeVisible();
    return;
  }
  if (state === "break-sheet") {
    await page.getByRole("button", { name: copy.limits.break7d, exact: true }).click();
    await expect(page.getByRole("dialog", { name: copy.limits.breakSheet7d })).toBeVisible();
    return;
  }
  if (state === "break-taken") {
    // Tapped, as a finger focuses it; confirmed; then G6's title has focus, not "7 days" (review A1).
    await page.getByRole("button", { name: copy.limits.break7d, exact: true }).click();
    const sheet = page.getByRole("dialog", { name: copy.limits.breakSheet7d });
    await sheet.getByRole("button", { name: copy.limits.breakStart }).click();
    const g6 = page.getByRole("heading", { name: copy.states.breakTitle });
    await expect(sheet).toBeHidden();
    await expect(g6).toBeFocused();
    await page.waitForTimeout(300); // past the dialog's queued close event
    await expect(g6).toBeFocused();
    return;
  }
  if (state === "exclude-sheet") {
    await page.getByRole("button", { name: copy.limits.excludeBtn }).click();
    await expect(page.getByRole("dialog", { name: copy.limits.excludeSheetTitle })).toBeVisible();
    return;
  }
  const typed = TYPED[state];
  if (!typed) return;
  await page
    .locator("section", { has: daily })
    .getByRole("button", { name: copy.limits.change })
    .click();
  const sheet = page.getByRole("dialog", { name: copy.limits.sheetDaily });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("textbox", { name: copy.limits.inputLabel }).fill(typed);
  if (state === "sheet-invalid") {
    await expect(sheet.getByRole("alert")).not.toBeEmpty();
    return;
  }
  if (state === "sheet-failed") {
    await sheet.getByRole("button").first().click();
    await expect(sheet.getByRole("alert")).toHaveText(copy.settings.saveFailed);
  }
}

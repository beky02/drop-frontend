import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F30a AC2: Me (V2Me, V2MeStates, V2MeLanguage) at 360 × 800 in en and am — the smart button's four states (claim,
// live outbid, demo low, find a drop), verified with telebirr (telebirr login on), the language sheet, loading, error
// and offline; the Account group scrolled into view, a switch saving and a failed save (review D6/Q1) — each ending in
// checkScreen() (its phone check: only the user's own mask); AC6: /settings is gone.

const STATES = [
  "claim",
  "outbid",
  "demo-low",
  "find",
  "telebirr",
  "language",
  "loading",
  "error",
  "offline",
  "account",
  "saving",
  "save-failed",
] as const;
type State = (typeof STATES)[number];

/** The test's own fake live scope: the outbid drop's lobby, for the smart button's clock. */
async function liveLobby(page: Page, request: APIRequestContext, testInfo: TestInfo) {
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const fake = fakeLive(request, scope);
  await fake.reset();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: Date.now() - 2_200_000 });
  await fake.reply(FIXTURE_IDS.galaxy, [story.lobby(100, 2200)]);
}

async function reach(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: State,
) {
  const copy = MESSAGES[locale];
  await liveLobby(page, request, testInfo);
  await presetLocale(page, locale);
  if (state === "account" || state === "saving" || state === "save-failed") {
    if (state === "save-failed") {
      await page.addInitScript(
        (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
        "preferences:NETWORK",
      );
    }
    const saving = state === "saving" ? await holdRequests(page, "/me/preferences") : null;
    await page.goto("/me/");
    const alerts = page.getByRole("switch", { name: copy.me.alerts });
    await alerts.scrollIntoViewIfNeeded();
    await expect(alerts).toBeVisible();
    if (state === "account") return;
    await alerts.click();
    if (saving) {
      await saving.held();
      await expect(alerts).toHaveAttribute("aria-busy", "true");
      return;
    }
    await expect(page.getByText(copy.me.saveFailed)).toBeVisible();
    await expect(alerts).not.toHaveAttribute("aria-busy", "true");
    return;
  }
  if (state === "offline" || state === "error") {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      state === "offline" ? "me:NETWORK" : "me:FORBIDDEN",
    );
  }
  // Telebirr login is a /config flag, read once at boot: hold every request ("" ends every path) until both the flag
  // and the account's verification are set; the other states need only /me held.
  const held = await holdRequests(page, state === "telebirr" ? "" : "/me");
  await page.goto(state === "language" ? "/me/?sheet=language" : "/me/");
  await held.held();
  if (state === "loading") return;
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(
    ({ state, ids }) => {
      const db = window.__dropMocks!.db;
      if (state !== "claim" && state !== "telebirr" && state !== "language") {
        db.me.pendingClaim = null;
      }
      // No live drop to go back to: the phase-1 buttons.
      if (state === "demo-low" || state === "find") delete db.myDrops[ids.galaxy];
      if (state === "demo-low") db.wallet.balanceSantim = 0;
      if (state === "telebirr") {
        db.me.verification = "TELEBIRR_KYC";
        db.config.flags.telebirrLogin = true;
      }
    },
    { state, ids: FIXTURE_IDS },
  );
  await held.release();
  if (state === "offline") {
    await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
    return;
  }
  if (state === "error") {
    await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
    return;
  }
  if (state === "language") {
    await expect(
      page.getByRole("dialog").getByRole("heading", { name: copy.me.langTitle }),
    ).toBeVisible();
    return;
  }
  const smart = {
    claim: copy.meSmartButton.claim,
    outbid: copy.meSmartButton.outbid,
    "demo-low": copy.meSmartButton.demoLow,
    find: copy.meSmartButton.find,
    telebirr: copy.meSmartButton.claim,
  }[state];
  await expect(page.getByRole("link", { name: new RegExp(smart) })).toBeVisible();
  if (state === "telebirr") await expect(page.getByText(copy.me.verified)).toBeVisible();
  if (state === "outbid") {
    // The time left from the followed drop's first message.
    await expect(page.locator("[data-smart='mint']")).toContainText(/\d:\d\d/, { timeout: 10_000 });
  }
}

for (const locale of LOCALES) {
  test.describe(`Me in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of STATES) {
      test(`me-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await reach(page, request, testInfo, locale, state);
        await checkScreen(page, testInfo, { name: `me-${state}`, locale });
      });
    }
  });
}

test("AC6: /settings is gone — the not-found page", async ({ page }) => {
  await presetLocale(page, "en");
  const response = await page.goto("/settings/");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: MESSAGES.en.notFound.title })).toBeVisible();
});

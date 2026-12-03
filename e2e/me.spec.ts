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
  // 0.13.26 (F30e): the claim waiting on DROP, named by H6's step, without the badge.
  "claim-calling",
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
  // and the account's verification are set. The demo-low balance likewise: the shell reads the wallet at boot, and
  // within its lifetime Me reads the same answer (F57). The other states need only /me held.
  const held = await holdRequests(page, state === "telebirr" || state === "demo-low" ? "" : "/me");
  await page.goto(state === "language" ? "/me/?sheet=language" : "/me/");
  await held.held();
  if (state === "loading") return;
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(
    ({ state, ids }) => {
      const db = window.__dropMocks!.db;
      if (state === "claim-calling") db.claims[ids.won]!.status = "CALLING";
      if (!state.startsWith("claim") && state !== "telebirr" && state !== "language") {
        for (const id of Object.keys(db.claims)) delete db.claims[id]; // no prize (Me.pendingClaim is derived, 0.13.26)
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
    "claim-calling": copy.claimStatus.c2,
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

// F47 (0.13.29, B22e): the tiles are the server's `Me.stats`, counts the sample wouldn't give (7 joined, 3 wins).
for (const locale of LOCALES) {
  test.describe(`Me's tiles from the server in ${locale} (F47)`, () => {
    test.use(screenUse(locale));
    test(`me-stats-${locale}`, async ({ page, request }, testInfo) => {
      await liveLobby(page, request, testInfo);
      await presetLocale(page, locale);
      const held = await holdRequests(page, "/me");
      await page.goto("/me/");
      await held.held();
      await page.waitForFunction(() => window.__dropMocks?.ready === true);
      await page.evaluate(() => {
        window.__dropMocks!.db.me.stats = { dropsJoined: 7, wins: 3, monthWins: 1 };
      });
      await held.release();
      const tile = (href: string) => page.locator(`a[href="${href}"]:has(.tabular-nums)`);
      // Exact values and labels (review Q4): "17" or "37" wouldn't pass.
      await expect(tile("/me/drops/").locator(".tabular-nums")).toHaveText("7");
      await expect(tile("/me/drops/")).toContainText(MESSAGES[locale].me.sDrops);
      await expect(tile("/me/drops/?tab=finished").locator(".tabular-nums")).toHaveText("3");
      const wins =
        locale === "en"
          ? "Wins"
          : MESSAGES[locale].me.sWins.replace(/^.*other \{([^}]*)\}.*$/, "$1");
      await expect(tile("/me/drops/?tab=finished")).toContainText(wins);
      await checkScreen(page, testInfo, { name: "me-stats", locale });
    });
  });
}

// F30c AC2: the rename sheet (`/me/?sheet=handle`, not drawn: V2MeLanguage's Sheet with V2AuthProfile's field) in each
// state, en and am at 360 × 800, each ending in checkScreen(). The sample's user is in the live Galaxy drop, which locks
// a rename: every state but `locked` leaves it first. A held request is the only one its state needs held.
const HANDLE_STATES = [
  "idle",
  "checking",
  "free",
  "taken",
  "short",
  "bad",
  "mixed",
  "notallowed",
  "saving",
  "toosoon",
  "locked",
  "busy",
  "failed",
  "saved",
] as const;
type HandleState = (typeof HANDLE_STATES)[number];

/** What each state types, and the line the field then says (`auth`), filled with `config.handle`'s lengths. */
const TYPED: Partial<Record<HandleState, [value: string, line: (c: Copy) => string]>> = {
  free: ["Lidya_7", (c) => c.auth.nickFree],
  taken: ["Meron_19", (c) => c.auth.nickTaken],
  short: ["Li", (c) => c.auth.nickTooShort.replace("{min}", "3")],
  bad: ["Selam-42", (c) => c.auth.nickBadChars],
  mixed: ["Selamሰላም", (c) => c.auth.nickMixed],
  notallowed: ["Selam123456", (c) => c.auth.nickNotAllowed],
};
type Copy = (typeof MESSAGES)[Locale];

async function reachHandle(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: HandleState,
) {
  const copy = MESSAGES[locale];
  await liveLobby(page, request, testInfo);
  await presetLocale(page, locale);
  const held =
    state === "checking"
      ? await holdRequests(page, "/handles/check")
      : state === "saving"
        ? await holdRequests(page, "/me/handle")
        : null;
  await page.goto("/me/?sheet=handle");
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  const sheet = page.getByRole("dialog", { name: copy.me.nickTitle });
  const field = sheet.getByRole("textbox", { name: copy.auth.nickL });
  await expect(field).toHaveValue("Selam_42");
  await page.evaluate(
    ({ state, ids, at }) => {
      const mocks = window.__dropMocks!;
      if (state !== "locked") delete mocks.db.myDrops[ids.galaxy];
      if (state === "toosoon")
        mocks.use("handle:HANDLE_CHANGE_TOO_SOON", { once: true, nextChangeAt: at });
      // Too long a wait to resend on its own: the line, and Try again with the same key.
      if (state === "busy") mocks.use("handle:RATE_LIMITED", { retryAfterS: 30 });
      if (state === "failed") mocks.use("handle:NETWORK");
    },
    { state, ids: FIXTURE_IDS, at: "2026-12-28T17:41:00.000Z" },
  );
  if (state === "idle") {
    await expect(field).toHaveAccessibleDescription(copy.me.nickSame);
    return;
  }
  const typed = TYPED[state];
  if (typed) {
    await field.fill(typed[0]);
    // The line the input is described by (the visible one; a polite status says free and checking too).
    await expect(field).toHaveAccessibleDescription(typed[1](copy));
    return;
  }
  await field.fill("Lidya_7");
  if (state === "checking") {
    await held!.held();
    await expect(field).toHaveAccessibleDescription(copy.auth.nickChecking);
    return;
  }
  await expect(field).toHaveAccessibleDescription(copy.auth.nickFree);
  await sheet.getByRole("button", { name: copy.me.nickSave }).click();
  if (state === "saving") {
    await held!.held();
    await expect(sheet.getByRole("button", { name: new RegExp(copy.me.nickSave) })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    return;
  }
  if (state === "saved") {
    await expect(page.getByText(copy.me.nickSaved)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Lidya_7", { exact: true })).toBeVisible();
    return;
  }
  const alert = sheet.getByRole("alert");
  const line = {
    toosoon: copy.me.nickTooSoon.split("{when}")[0]!,
    locked: copy.me.nickLocked,
    busy: copy.me.nickBusy,
    failed: copy.me.saveFailed,
  }[state];
  await expect(alert).toContainText(line, { timeout: 10_000 });
  if (state === "busy" || state === "failed") {
    await expect(sheet.getByRole("button", { name: copy.common.tryAgain })).toBeVisible();
  }
}

for (const locale of LOCALES) {
  test.describe(`The rename sheet in ${locale} (F30c)`, () => {
    test.use(screenUse(locale));
    for (const state of HANDLE_STATES) {
      test(`me-handle-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await reachHandle(page, request, testInfo, locale, state);
        await checkScreen(page, testInfo, { name: `me-handle-${state}`, locale });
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

import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { expectMeLinks, liveLobby, reach, STATES } from "./me-states";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F30a AC2: Me (V2Me, V2MeStates, V2MeLanguage; F104 the owner's row 11) at 360 × 800 in en and am — the smart button's
// four states (claim, live outbid, demo low, find a drop; mint at each, F104 AC4), verified with telebirr (telebirr login
// on), the language sheet, loading, error and offline; the Account group scrolled into view, a switch saving and a
// failed save (review D6/Q1); Play safe with safer play on (F104) — each ending in checkScreen() (its phone check: only
// the user's own mask); AC6: /settings is gone. The states are reached by e2e/me-states.ts (shared with desktop-me).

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

test.describe("Me's links (F104 AC6)", () => {
  test.use(screenUse("en"));
  test("every row and the smart button go where Decided says", async ({
    page,
    request,
  }, testInfo) => {
    await reach(page, request, testInfo, "en", "claim");
    await expectMeLinks(page, "en", page.locator("[data-me-phone]"));
  });
});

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

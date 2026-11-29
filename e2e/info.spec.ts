import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// I1 How it works, I2 Fairness (F34b; F34 AC 7) and I5 Help (F34c AC 2): every state in en and am at 360×800, each
// ending in checkScreen(), in a mock build; and the `/settings/*` pages they replace are gone (F34b AC 3).

const HOW = ["default", "loading", "offline"] as const;
const FAIRNESS = ["found", "pending", "failed"] as const;
type HowState = (typeof HOW)[number];
type FairnessState = (typeof FAIRNESS)[number];
const HELP = ["default", "chat", "filled", "sent", "error"] as const;
type HelpState = (typeof HELP)[number];

async function prepare(page: Page, locale: Locale, scenario: string | null) {
  await presetLocale(page, locale);
  if (scenario)
    await page.addInitScript(
      (name) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([name])),
      scenario,
    );
}

async function reachHow(page: Page, locale: Locale, state: HowState) {
  const copy = MESSAGES[locale];
  await prepare(page, locale, state === "offline" ? "config:NETWORK" : null);
  const held = await holdRequests(page, "");
  await page.goto("/how-it-works/");
  await held.held();
  if (state === "loading") {
    await expect(page.locator("[aria-busy=true]").first()).toBeVisible();
    return;
  }
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await held.release();
  if (state === "offline") {
    await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
    return;
  }
  await expect(page.getByText(copy.howItWorks.costMax)).toBeVisible();
}

async function reachFairness(page: Page, locale: Locale, state: FairnessState) {
  const copy = MESSAGES[locale];
  await prepare(
    page,
    locale,
    state === "pending" ? "dailyHash:NOT_FOUND" : state === "failed" ? "dailyHash:NETWORK" : null,
  );
  await page.goto("/fairness/");
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.getByRole("button", { name: copy.fairness.experts }).click();
  if (state === "found") {
    await expect(page.getByText(/^([0-9a-f]{8} ){7}[0-9a-f]{8}$/)).toBeVisible();
    return;
  }
  if (state === "pending") {
    await expect(page.getByText(copy.fairness.dayPending)).toBeVisible();
    return;
  }
  // Its own alert (Next's route announcer is another, empty one).
  await expect(page.getByRole("alert").filter({ hasText: copy.fairness.dayFailed })).toBeVisible({
    timeout: 15_000,
  });
}

/** The sample drop's code, read from the mock's fixtures in Node (the browser's db has the same). */
async function galaxyCode(): Promise<string> {
  const { createMockApi } = await import("../packages/api/src/mocks/index");
  return createMockApi().db.drops[FIXTURE_IDS.galaxy]!.code;
}

async function reachHelp(page: Page, locale: Locale, state: HelpState) {
  const copy = MESSAGES[locale];
  // Busy twice: the automatic resend after Retry-After is busy too, so the line shows (F34c, contract 0.13.22).
  await prepare(page, locale, state === "error" ? "support:INTERNAL" : null);
  // Chat with us next to Call us (the board's two-up row): an https: chat link in the mock's `/config` (review D4).
  const held = state === "chat" ? await holdRequests(page, "/config") : null;
  await page.goto(
    state === "default" || state === "chat" ? "/help/" : `/help/?code=${await galaxyCode()}`,
  );
  if (held) {
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(() => {
      window.__dropMocks!.db.config.support.chatUrl = "https://chat.drop.et/help";
    });
    await held.release();
  }
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await expect(page.getByRole("link", { name: copy.help.call })).toBeVisible();
  if (state === "chat") {
    await expect(page.getByRole("link", { name: copy.help.chat })).toBeVisible();
    return;
  }
  if (state === "default") {
    await expect(page.getByText(copy.help.reportNone)).toBeVisible();
    return;
  }
  await expect(page.getByRole("button", { name: new RegExp(copy.help.report) })).toContainText(
    "Galaxy A17",
  );
  await page.getByRole("button", { name: new RegExp(copy.help.report) }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByText(copy.help.cat.BID, { exact: true }).click();
  // A question of the board's, as a player might type it.
  await sheet.getByRole("textbox", { name: copy.help.message }).fill(copy.help.q["1"]);
  if (state === "filled") return;
  await sheet.getByRole("button", { name: copy.help.send }).click();
  if (state === "sent") {
    await expect(sheet.getByRole("heading", { name: copy.help.sentTitle })).toBeVisible();
    return;
  }
  await expect(sheet.getByRole("alert")).toHaveText(copy.help.eBusy, { timeout: 10_000 });
}

for (const locale of LOCALES) {
  test.describe(`Help & support in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of HELP) {
      test(`help-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachHelp(page, locale, state);
        await checkScreen(page, testInfo, { name: `help-${state}`, locale });
      });
    }
  });
}

for (const locale of LOCALES) {
  test.describe(`How it works and Fairness in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of HOW) {
      test(`how-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachHow(page, locale, state);
        await checkScreen(page, testInfo, { name: `how-${state}`, locale });
      });
    }
    for (const state of FAIRNESS) {
      test(`fairness-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachFairness(page, locale, state);
        await checkScreen(page, testInfo, { name: `fairness-${state}`, locale });
      });
    }
  });
}

test.describe("/settings is gone", () => {
  test.use(screenUse("en"));
  for (const path of [
    "/settings/how/",
    "/settings/fairness/",
    "/settings/help/",
    "/settings/limits/",
  ]) {
    test(`${path} is the not-found page (F34b AC 3)`, async ({ page }) => {
      await presetLocale(page, "en");
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.notFound.title);
    });
  }
});

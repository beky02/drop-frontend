import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// I1 How it works and I2 Fairness (F34b; F34 AC 7): every state in en and am at 360×800, each ending in checkScreen(),
// in a mock build; and the `/settings/*` pages they replace are gone (F34b AC 3). I5 Help joins with F34c.

const HOW = ["default", "loading", "offline"] as const;
const FAIRNESS = ["found", "pending", "failed"] as const;
type HowState = (typeof HOW)[number];
type FairnessState = (typeof FAIRNESS)[number];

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

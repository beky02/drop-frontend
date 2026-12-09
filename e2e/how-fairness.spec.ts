import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { codeOf } from "./codes";
import { screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// How it works and Fairness on the phone, the owner's new mix (F101; the boards "Final · How it works (new mix)" and
// "Final · Fairness (new mix)"): every state in en and am at 360×800, each ending in checkScreen(), in a mock build
// (phase 1: safer play off, so no Limits rule); and the 3 latest results' bid logs (AC4). The desktop pages are
// desktop-info.spec.ts's.

const HOW = ["default", "loading", "offline"] as const;
const FAIRNESS = ["default", "found", "pending", "failed"] as const;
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
    await expect(page.locator("[data-info-loading]")).toHaveAttribute("aria-busy", "true");
    return;
  }
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await held.release();
  if (state === "offline") {
    await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
    return;
  }
  // The default drop's numbers: 11 bars, the box's last line, the clock bar's 5 phases.
  await expect(page.locator("[data-chart] [data-bar]")).toHaveCount(11);
  await expect(page.getByText(copy.howItWorks.costMaxThis)).toBeVisible();
  await expect(page.locator("[data-phases] li")).toHaveCount(5);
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
  // The 3 latest results and the rules (phase 1: the cap and the cancelled drop, no Limits).
  await expect(page.locator("[data-recent-row]")).toHaveCount(3);
  await expect(page.locator("[data-rule]")).toHaveCount(2);
  if (state === "default") return;
  const experts = page.getByRole("button", { name: copy.fairness.experts });
  await experts.click();
  if (state === "found") {
    await expect(page.getByText(/^([0-9a-f]{8} ){7}[0-9a-f]{8}$/)).toBeVisible();
  } else if (state === "pending") {
    await expect(page.getByText(copy.fairness.dayPending)).toBeVisible();
  } else {
    // Its own alert (Next's route announcer is another, empty one).
    await expect(page.getByRole("alert").filter({ hasText: copy.fairness.dayFailed })).toBeVisible({
      timeout: 15_000,
    });
  }
  // The code's section at the top of the screen (it's below the fold on a 360 × 800 phone).
  await experts.evaluate((el) => el.scrollIntoView({ block: "start" }));
}

for (const locale of LOCALES) {
  test.describe(`How it works and Fairness in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of HOW) {
      test(`how-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachHow(page, locale, state);
        await checkScreen(page, testInfo, {
          name: `how-${state}`,
          locale,
          fullPage: state === "default",
        });
      });
    }
    for (const state of FAIRNESS) {
      test(`fairness-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachFairness(page, locale, state);
        await checkScreen(page, testInfo, {
          name: `fairness-${state}`,
          locale,
          fullPage: state === "default",
        });
      });
    }
  });
}

test.describe("Fairness's bid logs", () => {
  test.use(screenUse("en"));

  test("AC4: the 3 latest finished drops, each with its bid log; the cancelled one all refunded", async ({
    page,
  }) => {
    const copy = MESSAGES.en.fairness;
    await reachFairness(page, "en", "default");
    const rows = page.locator("[data-recent-row]");
    // The mock's results page, newest first: nobody bid (left out), cancelled, then two won.
    await expect(rows.nth(0)).toHaveAttribute("data-recent-row", "cancelled");
    await expect(rows.nth(0)).toContainText(copy.logCancelled);
    await expect(rows.nth(1)).toContainText("won by Abel_77");
    await expect(rows.nth(2)).toContainText("won by Selam_42");
    const codes = [FIXTURE_IDS.cancelled, FIXTURE_IDS.lost, FIXTURE_IDS.won].map(codeOf);
    for (const [i, code] of codes.entries()) {
      await expect(rows.nth(i).getByRole("link", { name: copy.open })).toHaveAttribute(
        "href",
        `/winner/?code=${code}`, // F103: the Winner page, its log in it
      );
    }
    // The lost drop's Winner page: its log, newest first.
    await rows.nth(1).getByRole("link", { name: copy.open }).click();
    await expect(page).toHaveURL(new RegExp(`/winner/\\?code=${codes[1]}$`));
    await expect(page.locator("li[data-seq]").first()).toBeVisible();
  });
});

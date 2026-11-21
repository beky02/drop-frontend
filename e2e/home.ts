import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// A2 Home and its edge states (F04a) in a mock build: how screens (e2e/screens.spec.ts) and axe (e2e/a11y.spec.ts)
// reach each state.

export const HOME_STATES = [
  "live",
  "upcoming",
  "upcoming-joined",
  "results",
  "results-winners",
  "free",
  "postponed",
  "loading",
  "empty",
  "empty-alerts-on",
  "offline",
  "error",
] as const;
export type HomeState = (typeof HOME_STATES)[number];

/** The mock data a state needs, set before the first list leaves the page (the lists are held until then). */
type Setup = "none" | "joined" | "free" | "empty" | "postponed";
const SETUP: Record<HomeState, Setup> = {
  live: "none",
  upcoming: "none",
  "upcoming-joined": "joined",
  results: "none",
  "results-winners": "none",
  free: "free",
  postponed: "postponed",
  loading: "none",
  empty: "empty",
  "empty-alerts-on": "empty",
  offline: "none",
  error: "none",
};

const SCENARIOS: Partial<Record<HomeState, string>> = {
  offline: "drops:NETWORK",
  error: "drops:FORBIDDEN",
};

/** Opens `/` as Selam_42 in `locale` and brings Home to `state`. */
export async function reachHomeState(page: Page, locale: Locale, state: HomeState) {
  const copy = MESSAGES[locale];
  await presetLocale(page, locale);
  const scenario = SCENARIOS[state];
  if (scenario) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      scenario,
    );
  }
  const lists = await holdRequests(page, "/drops");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.home.title);
  await lists.held();
  if (state === "loading") return; // the lists never answer: G1
  await page.evaluate(
    ({ setup, ids }) => {
      const db = window.__dropMocks!.db;
      if (setup === "joined") {
        db.myDrops[ids.lgTv] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: 1000,
          bidsUsed: 0,
          spentSantim: 1000,
        };
      } else if (setup === "free") {
        db.drops[ids.lgTv]!.entryFeeSantim = 0;
      } else if (setup === "postponed") {
        db.drops[ids.lgTv]!.status = "POSTPONED";
      } else if (setup === "empty") {
        for (const id of Object.keys(db.drops)) delete db.drops[id];
      }
    },
    { setup: SETUP[state], ids: FIXTURE_IDS },
  );
  await lists.release();

  const tabs = copy.home.tabs;
  if (state === "upcoming" || state === "upcoming-joined" || state === "free") {
    await page.getByRole("tab", { name: tabs.upcoming }).click();
  } else if (state === "results" || state === "results-winners" || state === "postponed") {
    // 0.5.0: a postponed drop is listed with the results.
    await page.getByRole("tab", { name: tabs.results }).click();
  }

  if (state === "live") {
    await expect(page.getByRole("link", { name: copy.home.enter })).toBeVisible();
  } else if (state === "upcoming") {
    await expect(page.getByRole("link", { name: /ETB 10$/ })).toBeVisible();
  } else if (state === "upcoming-joined") {
    await expect(page.getByRole("link", { name: copy.home.joinedBtn })).toBeVisible();
  } else if (state === "free") {
    await expect(page.getByRole("link", { name: copy.home.joinFree })).toBeVisible();
  } else if (state === "postponed") {
    await expect(page.getByRole("link", { name: copy.home.details })).toBeVisible();
  } else if (state === "results" || state === "results-winners") {
    await expect(page.getByRole("link", { name: copy.home.result }).first()).toBeVisible();
    const winners = page.getByRole("heading", { name: copy.home.winnersTitle });
    await expect(winners).toBeAttached();
    // Scrolled down to the strip and the awarded cards above it (review D5).
    if (state === "results-winners") await winners.scrollIntoViewIfNeeded();
  } else if (state === "empty" || state === "empty-alerts-on") {
    await expect(page.getByRole("heading", { name: copy.states.emptyTitle })).toBeVisible();
    if (state === "empty-alerts-on") {
      await page.getByRole("button", { name: copy.states.emptyBtn }).click();
      await expect(page.getByText(copy.home.alertsOn)).toBeVisible();
    }
  } else if (state === "offline") {
    await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
  } else if (state === "error") {
    await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
  }
  // Photos come from the mock worker: wait until every one in the viewport has loaded (lazy ones below wait).
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight)
      .every((image) => image.complete && image.naturalWidth > 0),
  );
}

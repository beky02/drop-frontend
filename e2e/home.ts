import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { DEMO_PILL, demoOn, openDemoPanel, type DemoPanelState } from "./live-room";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// A2 Home and its edge states (F04a), and the mock build's demo panel on Home (F06h): how e2e/home.spec.ts reaches each
// state for `checkScreen()`.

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

/** The states whose results list has winners: every one with drops that answered. */
const WITH_WINNERS: readonly HomeState[] = HOME_STATES.filter(
  (state) => !["loading", "empty", "empty-alerts-on", "offline", "error"].includes(state),
);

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
  if (state === "loading") return homeSettled(page, locale); // the lists never answer: G1 (no photos yet)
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
  // The winners strip is its own list (the results), released with the tab's: on screen under every state that has
  // drops, so the photo check waits for its rows too (review Q1).
  if (WITH_WINNERS.includes(state)) {
    await expect(page.getByRole("heading", { name: copy.home.winnersTitle })).toBeAttached();
  }
  await homeSettled(page, locale);
}

/**
 * Home as it comes to rest (F20b D1): the shell's wallet chip (F24b; the wallet's own read, never held) and every photo in the
 * viewport (they come from the mock worker; lazy ones below the fold wait). Run it once the state's cards are on screen:
 * over an empty list the photo check passes at once.
 */
export async function homeSettled(page: Page, locale: Locale) {
  // The AppHeader's WalletChip: "Wallet" and the amount while top-ups are off (phase 1).
  await expect(
    page.getByRole("link", { name: new RegExp(`^${MESSAGES[locale].common.nav.wallet} ETB`) }),
  ).toBeVisible();
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight)
      .every((image) => image.complete && image.naturalWidth > 0),
  );
}

/**
 * F06h: `/` with the mock build's demo panel, collapsed (the right-edge tab) or open ("Run a drop" only), once the
 * live list, the winners strip, the chip and the photos are in (F20b D1).
 */
export async function reachHomeDemo(page: Page, locale: Locale, state: DemoPanelState) {
  const copy = MESSAGES[locale];
  await presetLocale(page, locale);
  await demoOn(page);
  await page.goto("/");
  await expect(page.getByRole("link", { name: copy.home.enter })).toBeVisible();
  await expect(page.getByRole("heading", { name: copy.home.winnersTitle })).toBeAttached();
  await homeSettled(page, locale);
  await expect(page.getByRole("button", { name: DEMO_PILL })).toBeVisible();
  if (state === "open") await openDemoPanel(page);
}

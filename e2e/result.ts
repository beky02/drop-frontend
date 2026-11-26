import { expect, type Page } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// D1–D4, the result screen (F08a), in a mock build: how e2e/result.spec.ts reaches each row of the plan's Screens and
// states for `checkScreen()`. The sample results are the browser mock's (FIXTURE_IDS.won/lost/cancelled/noWinner); a
// state only this screen needs is set on the mock's db while the result's read is held, so the page loads with it.

export const RESULT_STATES = [
  "won",
  "celebration",
  "delivered",
  "lost",
  "lost-watcher",
  "cancelled",
  "cancelled-watcher",
  "postponed",
  "no-winner",
  "no-winner-mine",
  "pending",
  "offline",
  "not-found",
  "loading",
] as const;
export type ResultState = (typeof RESULT_STATES)[number];

type Ids = typeof FIXTURE_IDS;
interface Setup {
  id: (ids: Ids) => string;
  /** Run in the page on the mock's db before the result is answered. */
  db?: (ids: Ids) => void;
  /** Mock scenarios set before the page loads. */
  scenarios?: string[];
  /** The outcome's headline, or the state's own h2. */
  heading: (copy: (typeof MESSAGES)[Locale]) => string | RegExp;
}

const SETUPS: Record<ResultState, Setup> = {
  won: {
    id: (ids) => ids.won,
    heading: (c) => c.result.wonTitle.replace("{product}", "Galaxy A17"),
  },
  celebration: {
    id: (ids) => ids.won,
    heading: (c) => c.result.wonTitle.replace("{product}", "Galaxy A17"),
  },
  delivered: {
    id: (ids) => ids.won,
    db: (ids) => {
      const db = window.__dropMocks!.db;
      db.drops[ids.won]!.status = "FULFILLED";
      db.results[ids.won]!.status = "FULFILLED";
    },
    heading: (c) => c.result.wonTitle.replace("{product}", "Galaxy A17"),
  },
  lost: {
    id: (ids) => ids.lost,
    heading: (c) =>
      c.result.lostTitle.replace("{handle}", "Abel_77").replace("{product}", 'LG 55" TV'),
  },
  "lost-watcher": {
    id: (ids) => ids.lost,
    db: (ids) => {
      window.__dropMocks!.db.results[ids.lost]!.mine = null;
    },
    heading: (c) =>
      c.result.lostTitle.replace("{handle}", "Abel_77").replace("{product}", 'LG 55" TV'),
  },
  cancelled: {
    id: (ids) => ids.cancelled,
    db: (ids) => {
      const result = window.__dropMocks!.db.results[ids.cancelled]!;
      result.refundedSantim = 1500;
      result.mine = { won: false, bidsUsed: 2, spentSantim: 1500 };
    },
    heading: (c) => c.result.cancelledTitle,
  },
  "cancelled-watcher": { id: (ids) => ids.cancelled, heading: (c) => c.result.cancelledTitle },
  postponed: {
    id: (ids) => ids.cancelled,
    db: (ids) => {
      const db = window.__dropMocks!.db;
      db.drops[ids.cancelled]!.status = "POSTPONED";
      Object.assign(db.results[ids.cancelled]!, {
        status: "POSTPONED",
        cancelReason: null,
        totalBids: 0,
        refundedSantim: 1000,
        mine: { won: false, bidsUsed: 0, spentSantim: 1000 },
      });
    },
    heading: (c) => c.result.postponedTitle,
  },
  "no-winner": { id: (ids) => ids.noWinner, heading: (c) => c.result.noWinnerTitle },
  "no-winner-mine": {
    id: (ids) => ids.noWinner,
    db: (ids) => {
      window.__dropMocks!.db.results[ids.noWinner]!.mine = {
        won: false,
        bidsUsed: 0,
        spentSantim: 1000,
      };
    },
    heading: (c) => c.result.noWinnerTitle,
  },
  pending: { id: (ids) => ids.galaxy, heading: (c) => c.result.pendingTitle },
  offline: {
    id: (ids) => ids.lost,
    scenarios: ["result:NETWORK"],
    heading: (c) => c.states.offTitle,
  },
  "not-found": { id: () => "demo-drop", heading: (c) => c.detail.notFound },
  // G1: the result's read held for good; the page's h1 over the skeleton.
  loading: { id: (ids) => ids.lost, heading: (c) => c.result.title },
};

/** Every photo in the viewport has loaded (they come from the mock worker). */
async function photosLoaded(page: Page) {
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight)
      .every((image) => image.complete && image.naturalWidth > 0),
  );
}

export async function reachResultState(page: Page, locale: Locale, state: ResultState) {
  const copy = MESSAGES[locale];
  const setup = SETUPS[state];
  await presetLocale(page, locale);
  if (setup.scenarios) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
      setup.scenarios,
    );
  }
  const held = setup.db || state === "loading" ? await holdRequests(page, "/result") : null;
  await page.goto(`/drop/result/?id=${setup.id(FIXTURE_IDS)}`);
  if (state === "loading") {
    await held!.held();
    await expect(page.getByRole("heading", { level: 1, name: copy.result.title })).toBeVisible();
    await expect(page.locator("[data-outcome]")).toBeEmpty();
    return;
  }
  if (held && setup.db) {
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(setup.db, FIXTURE_IDS);
    await held.release();
  }
  await expect(page.getByRole("heading", { level: 1, name: copy.result.title })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(setup.heading(copy));
  if (state === "lost") {
    // The next drop's card (its own read) is part of D2.
    await expect(
      page.getByRole("heading", { level: 2, name: copy.result.nextTitle }),
    ).toBeVisible();
  }
  await photosLoaded(page);
  if (state === "celebration") {
    // Under reduced motion (every am test, F20e) D1 has no confetti. With motion on it mounts in the same render as the
    // outcome and photo shown above (useReducedMotion is a sync store), so one count now reads that render; a retrying
    // assertion would also pass once the pieces had landed and the layer had removed itself.
    const reduced = await page.evaluate(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    if (reduced) {
      expect(await page.locator("[data-confetti]").count()).toBe(0);
      return;
    }
    // D1's confetti caught mid-fall: every piece 0.9 s into its own timeline (its stagger kept), held still.
    await page.locator("[data-confetti]").waitFor({ state: "attached" });
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = 900;
      }
    });
  }
}

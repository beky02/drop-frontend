import { codeOf } from "./codes";
import { expect, type Page } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// G4, the result V2 (F29a), in a mock build: how e2e/result.spec.ts reaches each row of the plan's Screens and states
// for `checkScreen()`. The sample results are the browser mock's (FIXTURE_IDS.won/lost/cancelled/noWinner); a state
// only this screen needs is set on the mock's db while the result's read is held, so the page loads with it.

export const RESULT_STATES = [
  "lost",
  "lost-end",
  "lost-mask",
  "won-claim",
  "won-claimed",
  "won-forfeited",
  "lost-forfeited",
  "cancelled",
  "postponed",
  "no-winner",
  "pending",
  "paused",
  "loading",
  "error",
  "offline",
] as const;
export type ResultState = (typeof RESULT_STATES)[number];

type Ids = typeof FIXTURE_IDS;
type Copy = (typeof MESSAGES)[Locale];
interface Setup {
  id: (ids: Ids) => string;
  /** Run in the page on the mock's db before the result is answered. */
  db?: (ids: Ids) => void;
  /** Mock scenarios set before the page loads. */
  scenarios?: string[];
  /** The request held while `db` runs (default the result's read). */
  hold?: (ids: Ids) => string;
  /** What shows once the state is reached: everything the screenshot holds, so the page has stopped changing. */
  ready: (page: Page, copy: Copy) => Promise<void>;
  /** Then, before the screenshot (the lost view's lower half: Your result and the support row). */
  scroll?: string;
}

const visible = (page: Page, selector: string) => expect(page.locator(selector)).toBeVisible();
const heading = (page: Page, name: string) =>
  expect(page.getByRole("heading", { name, exact: true }).first()).toBeVisible();

/** The lost view whole: the card, the three beats once the latest bids arrived, Your result. */
const lostReady = async (page: Page, c: Copy) => {
  await visible(page, "[data-winner]");
  await heading(page, c.result.howWon);
  await expect(page.locator("[data-beat]")).toHaveCount(1); // the winning one…
  await expect(page.locator("ol > li")).toHaveCount(3); // …between the bid before it and 0:00
  await visible(page, "[data-your-result]");
};

const SETUPS: Record<ResultState, Setup> = {
  lost: {
    id: (ids) => ids.lost,
    // Selam_42 played it: 3 bids (ETB 20 + 2 + 3 + 5). (Each `db` runs in the page: no helper of this file.)
    db: (ids) => {
      window.__dropMocks!.db.results[ids.lost]!.mine = {
        won: false,
        bidsUsed: 3,
        spentSantim: 3000,
      };
    },
    ready: lostReady,
  },
  "lost-end": {
    id: (ids) => ids.lost,
    db: (ids) => {
      window.__dropMocks!.db.results[ids.lost]!.mine = {
        won: false,
        bidsUsed: 3,
        spentSantim: 3000,
      };
    },
    ready: lostReady,
    scroll: "[data-your-result]",
  },
  "lost-mask": {
    id: (ids) => ids.lost,
    db: (ids) => {
      const db = window.__dropMocks!.db;
      db.results[ids.lost]!.mine = { won: false, bidsUsed: 3, spentSantim: 3000 };
      db.results[ids.lost]!.winnerPhoneMask = "+251 9•• ••• •21"; // the winner opted in
    },
    ready: async (page) => {
      await expect(page.getByText("+251 9•• ••• •21")).toBeVisible();
    },
  },
  "won-claim": {
    id: (ids) => ids.won,
    ready: async (page, c) => {
      await expect(page.getByRole("link", { name: c.resultStates.claim })).toBeVisible();
    },
  },
  "won-claimed": {
    id: (ids) => ids.won,
    db: (ids) => {
      const db = window.__dropMocks!.db;
      db.drops[ids.won]!.status = "FULFILLED";
      db.results[ids.won]!.status = "FULFILLED";
    },
    ready: async (page, c) => {
      await expect(page.getByRole("link", { name: c.claim.status })).toBeVisible();
    },
  },
  "won-forfeited": {
    id: (ids) => ids.won,
    db: (ids) => {
      const db = window.__dropMocks!.db;
      db.drops[ids.won]!.status = "FORFEITED";
      db.results[ids.won]!.status = "FORFEITED";
    },
    ready: async (page, c) => {
      await expect(page.getByRole("link", { name: c.claim.status })).toBeVisible();
    },
  },
  "lost-forfeited": {
    id: (ids) => ids.lost,
    db: (ids) => {
      const db = window.__dropMocks!.db;
      db.results[ids.lost]!.mine = { won: false, bidsUsed: 3, spentSantim: 3000 };
      db.drops[ids.lost]!.status = "FORFEITED";
      db.results[ids.lost]!.status = "FORFEITED";
    },
    ready: async (page) => {
      await visible(page, "[data-winner]");
    },
  },
  cancelled: {
    id: (ids) => ids.cancelled,
    // Selam_42 was in it: ETB 10 entry + 4 bids (2 + 3 + 5 + 8) back, on top of the ETB 85 (the board's ETB 113).
    db: (ids) => {
      const db = window.__dropMocks!.db;
      Object.assign(db.results[ids.cancelled]!, {
        refundedSantim: 2800,
        mine: { won: false, bidsUsed: 4, spentSantim: 2800 },
      });
      db.wallet.balanceSantim += 2800;
    },
    ready: async (page, c) => {
      await heading(page, c.resultStates.cancelTitle);
      await visible(page, "[data-refund]");
      await visible(page, "[data-balance-now]");
    },
  },
  postponed: {
    id: (ids) => ids.cancelled,
    db: (ids) => {
      const db = window.__dropMocks!.db;
      // Never started (the funding gate, until B25): no end, no bids; Selam_42's entry back.
      db.drops[ids.cancelled]!.status = "POSTPONED";
      Object.assign(db.results[ids.cancelled]!, {
        status: "POSTPONED",
        cancelReason: null,
        refundedSantim: 1000,
        endedAt: null,
        closedAt: null,
        finalHash: null,
        totalBids: 0,
        bidderCount: 0,
        mine: { won: false, bidsUsed: 0, spentSantim: 1000 },
      });
      db.wallet.balanceSantim += 1000;
    },
    ready: async (page, c) => {
      await heading(page, c.resultStates.cancelTitle);
      await visible(page, "[data-refund]");
      await visible(page, "[data-balance-now]");
    },
  },
  "no-winner": {
    id: (ids) => ids.noWinner,
    ready: async (page, c) => {
      await heading(page, c.resultStates.noTitle);
    },
  },
  pending: {
    id: (ids) => ids.galaxy, // LIVE: no result yet (409)
    ready: async (page, c) => {
      await heading(page, c.result.pendingTitle);
      await expect(page.getByText(c.result.pendingLive)).toBeVisible();
    },
  },
  paused: {
    id: (ids) => ids.galaxy,
    hold: (ids) => `/drops/${ids.galaxy}`, // the drop's read says PAUSED
    db: (ids) => {
      window.__dropMocks!.db.drops[ids.galaxy]!.status = "PAUSED";
    },
    ready: async (page, c) => {
      await heading(page, c.result.pendingTitle);
      await expect(page.getByText(c.live.pausedStatus)).toBeVisible();
    },
  },
  loading: { id: (ids) => ids.lost, ready: async () => {} },
  error: {
    id: (ids) => ids.lost,
    scenarios: ["dropByCode:FORBIDDEN", "drop:FORBIDDEN"],
    ready: async (page, c) => {
      await heading(page, c.common.errorTitle);
    },
  },
  offline: {
    id: (ids) => ids.lost,
    scenarios: ["result:NETWORK"],
    ready: async (page, c) => {
      await heading(page, c.states.offTitle);
    },
  },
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
  const held =
    setup.db || state === "loading"
      ? await holdRequests(page, setup.hold?.(FIXTURE_IDS) ?? "/result")
      : null;
  await page.goto(`/drop/result/?code=${codeOf(setup.id(FIXTURE_IDS))}`);
  if (state === "loading") {
    await held!.held();
    await expect(page.getByRole("heading", { level: 1, name: copy.result.title })).toBeVisible();
    await expect(page.locator('[aria-busy="true"]').first()).toBeVisible();
    return;
  }
  if (held && setup.db) {
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(setup.db, FIXTURE_IDS);
    await held.release();
  }
  await expect(page.getByRole("heading", { level: 1, name: copy.result.title })).toBeVisible();
  await setup.ready(page, copy);
  if (setup.scroll) await page.locator(setup.scroll).scrollIntoViewIfNeeded();
  await photosLoaded(page);
}

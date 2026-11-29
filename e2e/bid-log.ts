import { expect, type Page } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// G5, the bid log (F31a), in a mock build: how e2e/bid-log.spec.ts reaches each row of the plan's Screens and states for
// `checkScreen()`. The sample drops are the browser mock's (D2 lost: 412 bids; cancelled: no winner; no-winner: no
// bids; the live Galaxy A17); a state only this screen needs is set on the mock's db while the log's read is held.

export const BID_LOG_STATES = [
  "ended",
  "page-2",
  "no-winner",
  "live-gate",
  "empty",
  "end",
  "loading",
  "error",
  "offline",
  "not-found",
] as const;
export type BidLogState = (typeof BID_LOG_STATES)[number];

type Ids = typeof FIXTURE_IDS;
type Copy = (typeof MESSAGES)[Locale];
interface Setup {
  /** The drop, or a code that names none. */
  drop: (ids: Ids) => { id: string } | { code: string };
  /** Run in the page on the mock's db before the log is answered (no helper of this file: it runs in the page). */
  db?: (ids: Ids) => void;
  scenarios?: string[];
  ready: (page: Page, copy: Copy) => Promise<void>;
}

const rows = (page: Page) => page.locator("li[data-seq]");

const SETUPS: Record<BidLogState, Setup> = {
  ended: {
    drop: (ids) => ({ id: ids.lost }),
    ready: async (page) => {
      await expect(rows(page)).toHaveCount(50);
      await expect(page.locator("li[data-winner]")).toBeVisible();
    },
  },
  "page-2": {
    drop: (ids) => ({ id: ids.lost }),
    ready: async (page, c) => {
      await expect(rows(page)).toHaveCount(50);
      await page.getByRole("button", { name: c.bidLog.more }).click();
      await expect(rows(page)).toHaveCount(100);
      // The second page's end and the button under it, below the fold (review D1).
      await page.getByRole("button", { name: c.bidLog.more }).scrollIntoViewIfNeeded();
    },
  },
  "no-winner": {
    drop: (ids) => ({ id: ids.cancelled }),
    ready: async (page) => {
      await expect(rows(page).first()).toBeVisible();
      await expect(page.locator("li[data-winner]")).toHaveCount(0);
    },
  },
  "live-gate": {
    drop: (ids) => ({ id: ids.galaxy }),
    db: (ids) => {
      delete window.__dropMocks!.db.myDrops[ids.galaxy]; // signed in, not in the drop: 403 NOT_REGISTERED
    },
    ready: async (page) => {
      await expect(page.locator("[data-live-gate]")).toBeVisible();
    },
  },
  empty: {
    drop: (ids) => ({ id: ids.noWinner }),
    ready: async (page, c) => {
      await expect(page.getByText(c.fairness.noBids)).toBeVisible();
    },
  },
  end: {
    drop: (ids) => ({ id: ids.lost }),
    db: (ids) => {
      const db = window.__dropMocks!.db;
      db.bids[ids.lost] = db.bids[ids.lost]!.slice(-30);
      db.results[ids.lost]!.totalBids = 30;
    },
    ready: async (page, c) => {
      await expect(rows(page)).toHaveCount(30);
      await expect(page.getByRole("button", { name: c.bidLog.more })).toHaveCount(0);
      // The log's real end: the last row and the fairness link, no button (review D1).
      await page.locator('a[href="/fairness/"]').scrollIntoViewIfNeeded();
    },
  },
  loading: { drop: (ids) => ({ id: ids.lost }), ready: async () => {} },
  error: {
    drop: (ids) => ({ id: ids.lost }),
    scenarios: ["bidLog:INTERNAL"],
    ready: async (page, c) => {
      await expect(page.getByRole("heading", { name: c.common.errorTitle })).toBeVisible();
    },
  },
  offline: {
    drop: (ids) => ({ id: ids.lost }),
    scenarios: ["bidLog:NETWORK"],
    ready: async (page, c) => {
      await expect(page.getByRole("heading", { name: c.states.offTitle })).toBeVisible();
    },
  },
  "not-found": {
    drop: () => ({ code: "DR-ZZZZZ" }),
    ready: async (page, c) => {
      await expect(page.getByRole("heading", { name: c.detail.notFound })).toBeVisible();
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

export async function reachBidLogState(page: Page, locale: Locale, state: BidLogState) {
  const copy = MESSAGES[locale];
  const setup = SETUPS[state];
  await presetLocale(page, locale);
  if (setup.scenarios) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
      setup.scenarios,
    );
  }
  const held = setup.db || state === "loading" ? await holdRequests(page, "/bids") : null;
  const target = setup.drop(FIXTURE_IDS);
  // By the drop's code, as the app links it (the mock's drops all have one).
  const query = "code" in target ? `code=${target.code}` : `code=${await codeOf(page, target.id)}`;
  await page.goto(`/drop/bids/?${query}`);
  if (state === "loading") {
    await held!.held();
    await expect(page.getByRole("heading", { level: 1, name: copy.bidLog.title })).toBeVisible();
    await expect(page.locator('[aria-busy="true"]').first()).toBeVisible();
    return;
  }
  if (held && setup.db) {
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(setup.db, FIXTURE_IDS);
    await held.release();
  }
  await expect(page.getByRole("heading", { level: 1, name: copy.bidLog.title })).toBeVisible();
  await setup.ready(page, copy);
  await photosLoaded(page);
}

/** The sample drop's code, read from the mock's fixtures in Node (the browser's db has the same). */
async function codeOf(_page: Page, id: string): Promise<string> {
  const { createMockApi } = await import("../packages/api/src/mocks/index");
  return createMockApi().db.drops[id]!.code;
}

import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F3 How it works and F4 Fairness (F10b), in a mock build: how e2e/fairness.spec.ts reaches each row of the plan's
// Screens and states. The drops are the browser mock's samples (FIXTURE_IDS: D1–D4, the live Galaxy A17, the
// upcoming LG 55" TV). "This drop isn't in that day's hash" can't be reached on the mock, whose root is built from the
// same results: fairness.test.tsx covers it ("a published day that doesn't list this drop"), with the day hash failing
// and Show more failing.

// The per-drop states (`?id=`: drop, dropLog, day*, noBids, notOver, upcoming, neverStarted, notFound, offline) went
// with V1's log: F31a moved one drop's log to G5 `/drop/bids` (e2e/bid-log.spec.ts).
export const FAIRNESS_STATES = ["general", "recent", "listOffline", "listEmpty"] as const;
export type FairnessState = (typeof FAIRNESS_STATES)[number];

type Ids = typeof FIXTURE_IDS;
type Copy = (typeof MESSAGES)[Locale];

interface Setup {
  /** The page's `?id=`, none for the general page. */
  id?: (ids: Ids) => string;
  scenarios?: string[];
  /** Hold this path and change the mock's db before it answers. */
  hold?: string;
  db?: (ids: Ids) => void;
  /** What shows once the state is reached. */
  ready: (copy: Copy) => string;
}

const SETUPS: Record<FairnessState, Setup> = {
  general: { ready: (c) => c.fairness.recentTitle },
  /** Scrolled to the recent drops, with their winners. */
  recent: { ready: (c) => c.fairness.recentTitle },
  listOffline: { scenarios: ["drops:NETWORK"], ready: (c) => c.states.offTitle },
  listEmpty: {
    hold: "/drops",
    db: () => {
      const db = window.__dropMocks!.db;
      for (const [id, drop] of Object.entries(db.drops)) {
        if (!["LIVE", "PAUSED", "SCHEDULED"].includes(drop.status)) delete db.drops[id];
      }
    },
    ready: (c) => c.fairness.recentEmpty,
  },
};

export async function reachFairnessState(page: Page, locale: Locale, state: FairnessState) {
  const copy = MESSAGES[locale];
  const setup = SETUPS[state];
  await presetLocale(page, locale);
  if (setup.scenarios) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
      setup.scenarios,
    );
  }
  const held = setup.hold ? await holdRequests(page, setup.hold) : null;
  const id = setup.id?.(FIXTURE_IDS);
  await page.goto(id === undefined ? "/settings/fairness/" : `/settings/fairness/?id=${id}`);
  if (held) {
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(setup.db!, FIXTURE_IDS);
    await held.release();
  }
  await expect(page.getByRole("heading", { level: 1, name: copy.fairness.title })).toBeVisible();
  await expect(page.getByText(setup.ready(copy), { exact: true }).first()).toBeVisible({
    timeout: 15_000,
  });
  if (state === "dropLog") {
    await page.getByRole("button", { name: copy.fairness.showMore }).scrollIntoViewIfNeeded();
  }
  if (state === "noBids") {
    await page.getByText(copy.fairness.noBids, { exact: true }).scrollIntoViewIfNeeded();
  }
  // The list's state is under the three explained sections: show it.
  if (state === "recent" || state === "listOffline" || state === "listEmpty") {
    await page.getByRole("region", { name: copy.fairness.recentTitle }).scrollIntoViewIfNeeded();
  }
}

export const HOW_STATES = ["default", "more"] as const;
export type HowState = (typeof HOW_STATES)[number];

/** F3: the top, or scrolled to its last sections and links (`more`). */
export async function reachHow(page: Page, locale: Locale, state: HowState = "default") {
  const copy = MESSAGES[locale];
  await presetLocale(page, locale);
  await page.goto("/settings/how/");
  await expect(page.getByRole("heading", { level: 1, name: copy.how.title })).toBeVisible();
  if (state === "more") {
    await page
      .getByRole("heading", { level: 2, name: copy.how.moreTitle })
      .scrollIntoViewIfNeeded();
  }
}

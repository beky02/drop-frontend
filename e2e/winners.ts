import { expect, type Page } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// G3, Winners (F31a), in a mock build: how e2e/winners.spec.ts reaches each row of the plan's Screens and states for
// `checkScreen()`. The browser mock's two winners (D2 lost: Abel_77; D1 won: Selam_42); a state only this screen needs is
// set on the mock's db while the list's read is held.

export const WINNERS_STATES = [
  "list",
  "more",
  "search",
  "no-results",
  "empty",
  "loading",
  "error",
  "offline",
] as const;
export type WinnersState = (typeof WINNERS_STATES)[number];

type Copy = (typeof MESSAGES)[Locale];
interface Setup {
  /** Run in the page on the mock's db before the list is answered. */
  db?: (ids: typeof FIXTURE_IDS) => void;
  scenarios?: string[];
  ready: (page: Page, copy: Copy) => Promise<void>;
}

const search = async (page: Page, copy: Copy, q: string) => {
  await page.getByRole("searchbox", { name: copy.winners.search }).fill(q);
  await page.waitForResponse((response) =>
    response.url().includes(`/winners?q=${encodeURIComponent(q)}`),
  );
};

const SETUPS: Record<WinnersState, Setup> = {
  list: {
    ready: async (page) => {
      await expect(page.locator("[data-hero]")).toBeVisible();
      await expect(page.locator("[data-winner-row]")).toHaveCount(1);
    },
  },
  // Earlier winners' rows and Show more, below the fold (review D1): 25 winners, pages of 20.
  more: {
    db: (ids) => {
      const db = window.__dropMocks!.db;
      const lost = db.results[ids.lost]!;
      for (let i = 0; i < 23; i += 1) {
        const id = `d0000000-0000-4000-8000-${String(900000000000 + i)}`;
        db.drops[id] = { ...db.drops[ids.lost]!, id };
        db.results[id] = {
          ...lost,
          dropId: id,
          closedAt: new Date(Date.parse(lost.closedAt!) - (i + 1) * 60_000).toISOString(),
        };
      }
    },
    ready: async (page, c) => {
      await expect(page.locator("[data-winner-row]")).toHaveCount(19);
      await page.getByRole("button", { name: c.fairness.showMore }).scrollIntoViewIfNeeded();
    },
  },
  search: {
    ready: async (page, c) => {
      await expect(page.locator("[data-hero]")).toBeVisible();
      await search(page, c, "LG");
      await expect(page.locator("[data-winner-row]")).toHaveCount(0);
      await expect(page.locator("[data-hero]")).toContainText("LG");
    },
  },
  "no-results": {
    ready: async (page, c) => {
      await expect(page.locator("[data-hero]")).toBeVisible();
      await search(page, c, "zzz");
      await expect(page.locator("[data-hero]")).toHaveCount(0);
      // The answer's line, not the skeleton (review Q7).
      await expect(page.getByText(c.winners.noResults.replace("{q}", "zzz"))).toBeVisible();
    },
  },
  empty: {
    db: () => {
      for (const result of Object.values(window.__dropMocks!.db.results))
        result.winnerHandle = null;
    },
    ready: async (page, c) => {
      await expect(page.locator("[data-hero]")).toHaveCount(0);
      await expect(page.getByText(c.winners.empty)).toBeVisible();
    },
  },
  loading: { ready: async () => {} },
  error: {
    scenarios: ["winners:INTERNAL"],
    ready: async (page, c) => {
      await expect(page.getByRole("heading", { name: c.common.errorTitle })).toBeVisible();
    },
  },
  offline: {
    scenarios: ["winners:NETWORK"],
    ready: async (page, c) => {
      await expect(page.getByRole("heading", { name: c.states.offTitle })).toBeVisible();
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

export async function reachWinnersState(page: Page, locale: Locale, state: WinnersState) {
  const copy = MESSAGES[locale];
  const setup = SETUPS[state];
  await presetLocale(page, locale);
  if (setup.scenarios) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
      setup.scenarios,
    );
  }
  const held = setup.db || state === "loading" ? await holdRequests(page, "/winners") : null;
  await page.goto("/winners/");
  if (state === "loading") {
    await held!.held();
    await expect(page.locator('[aria-busy="true"]').first()).toBeVisible();
    return;
  }
  if (held && setup.db) {
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(setup.db, FIXTURE_IDS);
    await held.release();
  }
  await setup.ready(page, copy);
  await photosLoaded(page);
}

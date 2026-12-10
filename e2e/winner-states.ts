// Opening the Winner page (F103) in a state, for e2e/winner.spec.ts (phone) and e2e/desktop-winner.spec.ts: the mock
// build's sample drops, changed on its db while the result's read is held (so the first read sees the change), with the
// session as the mock user or a guest outside telebirr.
import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { bridgeIs } from "./auth";
import { codeOf } from "./codes";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

export const WINNER_STATES = [
  "won",
  "guest",
  "delivered",
  "cancelled",
  "pending",
  "nowinner",
  "loading",
  "offline",
  "error",
  "notfound",
] as const;
export type WinnerState = (typeof WINNER_STATES)[number];

/** The board's mask for the winner (the API sends one only when they opted in). */
export const BOARD_MASK = "+251 9•• ••• •77";

/** The drop each state opens: D2 (Abel_77 won), D3 cancelled, D4 no winner, the live Galaxy A17 (no result yet). */
const DROP: Record<Exclude<WinnerState, "notfound">, string> = {
  won: FIXTURE_IDS.lost,
  guest: FIXTURE_IDS.lost,
  delivered: FIXTURE_IDS.lost,
  cancelled: FIXTURE_IDS.cancelled,
  pending: FIXTURE_IDS.galaxy,
  nowinner: FIXTURE_IDS.noWinner,
  loading: FIXTURE_IDS.lost,
  offline: FIXTURE_IDS.lost,
  error: FIXTURE_IDS.lost,
};

/** The mock scenario a state reads the result under: offline (the request never arrives), a refusal (Couldn't load). */
const SCENARIO: Partial<Record<WinnerState, string>> = {
  offline: "result:NETWORK",
  error: "result:FORBIDDEN",
};

/** The board's red row (F103 boards, request 029): seq 410 came with 0.8 s on the clock. */
const RED_SEQ = 410;

/** Applies a state to the mock's db (runs in the page). */
function apply({
  id,
  delivered,
  mask,
  red,
}: {
  id: string;
  delivered: boolean;
  mask: string | null;
  red: number | null;
}) {
  const db = window.__dropMocks!.db;
  const result = db.results[id];
  if (!result) return;
  if (delivered) result.status = "FULFILLED";
  result.winnerPhoneMask = mask;
  const bid = red === null ? undefined : db.bids[id]?.find((row) => row.seq === red);
  if (bid) bid.clockLeftMs = 800;
}

/**
 * Opens `/winner/?code=` in `state` and `locale`: settled (every read answered, or the not-found page) except `loading`,
 * which leaves the result's read held.
 */
export async function openWinner(page: Page, locale: Locale, state: WinnerState) {
  await presetLocale(page, locale);
  if (state === "guest") await bridgeIs(page, "outside");
  if (state === "notfound") {
    await page.goto("/winner/?code=DR-ZZZZZ");
    await expect(page.getByText(MESSAGES[locale].detail.notFound)).toBeVisible();
    return;
  }
  const id = DROP[state];
  const scenario = SCENARIO[state];
  if (scenario) {
    await page.addInitScript(
      (name) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([name])),
      scenario,
    );
    await page.goto(`/winner/?code=${codeOf(id)}`);
    return;
  }
  const held = await holdRequests(page, "/result");
  await page.goto(`/winner/?code=${codeOf(id)}`);
  await held.held();
  if (state === "loading") return;
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(apply, {
    id,
    delivered: state === "delivered",
    mask: state === "won" || state === "delivered" ? BOARD_MASK : null,
    red: state === "won" ? RED_SEQ : null,
  });
  await held.release();
}

/** The page's photos painted (those on screen), its fonts ready, the pointer out of the way. */
export async function settle(page: Page) {
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight)
      .every((image) => image.complete && image.naturalWidth > 0),
  );
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(2, 2);
}

/** Text that overflows its box (nothing may: long Amharic included), outside screen-reader-only text. */
export function clippedIn(page: Page, selector: string) {
  return page.locator(`${selector} *`).evaluateAll((nodes) =>
    nodes
      .filter((node): node is HTMLElement => node instanceof HTMLElement)
      .filter((node) => !node.closest(".sr-only"))
      .filter((node) => node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 1)
      .map((node) => node.textContent?.slice(0, 40)),
  );
}

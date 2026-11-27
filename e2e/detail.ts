import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// V2 Detail (C1), C1b and C2 in a mock build (F27b): how e2e/detail.spec.ts reaches each state for `checkScreen()` —
// the plan's Screens and states table. C4 You're in is F27c's.

export const DETAIL_STATES = [
  "enough",
  "low",
  "joined",
  "live",
  "live-joined",
  "paused",
  "ended",
  "moved",
  "moved-joined",
  "loading",
  "notfound",
  "error",
  "offline",
  "prices",
  "prices-error",
] as const;
export const JOIN_STATES = ["tick", "pay", "live", "closed", "ack", "failed"] as const;
export type DetailState = (typeof DETAIL_STATES)[number];
export type JoinState = (typeof JOIN_STATES)[number];

const { lgTv, galaxy, won } = FIXTURE_IDS;

type Setup =
  | "none"
  | "low"
  | "joined"
  | "live"
  | "paused"
  | "moved"
  | "moved-joined"
  | "prices-error"
  | "unacknowledged";

/** Opens `/drop/?id=…[&sheet=…]` as Selam_42 in `locale`, the mock set up while the drop's read is held. */
async function openDetail(
  page: Page,
  locale: Locale,
  {
    id = lgTv,
    query = "",
    setup = "none",
    scenarios = [],
    hold = true,
  }: {
    id?: string;
    query?: string;
    setup?: Setup;
    scenarios?: string[];
    hold?: boolean;
  } = {},
) {
  await presetLocale(page, locale);
  if (scenarios.length > 0) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
      scenarios,
    );
  }
  const read = hold ? await holdRequests(page, `/drops/${id}`) : null;
  await page.goto(`/drop/?id=${id}${query}`);
  if (!read) return;
  await read.held();
  await page.evaluate(
    ({ setup, ids }) => {
      const db = window.__dropMocks!.db;
      const tv = db.drops[ids.lgTv]!;
      const galaxy = db.drops[ids.galaxy]!;
      const registration = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: tv.entryFeeSantim,
        bidsUsed: 0,
        spentSantim: tv.entryFeeSantim,
      };
      if (setup === "low") db.wallet.balanceSantim = tv.entryFeeSantim - 400;
      if (setup === "joined") db.myDrops[ids.lgTv] = registration;
      if (setup === "live") delete db.myDrops[ids.galaxy];
      if (setup === "paused") galaxy.status = "PAUSED";
      if (setup === "moved" || setup === "moved-joined") {
        tv.postponedFromStartAt = new Date(Date.parse(tv.startAt) - 86_400_000).toISOString();
      }
      if (setup === "moved-joined") db.myDrops[ids.lgTv] = registration;
      if (setup === "prices-error") tv.maxSpendSantim += 100;
      if (setup === "unacknowledged") db.me.entryFeeAcknowledged = false;
    },
    { setup, ids: FIXTURE_IDS },
  );
  await read.release();
}

/** Every photo in the viewport has loaded (they come from the mock worker). */
async function photosLoaded(page: Page) {
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight)
      .every((image) => image.complete && image.naturalWidth > 0),
  );
}

const name = (id: string) => (id === lgTv ? 'LG 55" TV' : "Galaxy A17");

/** Brings Detail (or C1b) to `state`. */
export async function reachDetailState(page: Page, locale: Locale, state: DetailState) {
  const copy = MESSAGES[locale];
  switch (state) {
    case "loading":
      await presetLocale(page, locale);
      await holdRequests(page, `/drops/${lgTv}`);
      await page.goto(`/drop/?id=${lgTv}`);
      await expect(page.locator("[aria-busy=true]")).toBeVisible();
      return;
    case "notfound":
      await presetLocale(page, locale);
      await page.goto("/drop/?code=DR-ZZZZZ");
      await expect(page.getByRole("heading", { name: copy.detail.notFound }).first()).toBeVisible();
      return;
    case "error":
      await openDetail(page, locale, { scenarios: ["drop:FORBIDDEN"], hold: false });
      await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
      return;
    case "offline":
      await openDetail(page, locale, { scenarios: ["drop:NETWORK"], hold: false });
      await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
      return;
    default:
      break;
  }
  const id =
    state === "live" || state === "live-joined" || state === "paused"
      ? galaxy
      : state === "ended"
        ? won
        : lgTv;
  const setup: Setup =
    state === "low" || state === "joined" || state === "live" || state === "paused"
      ? state
      : state === "moved" || state === "moved-joined" || state === "prices-error"
        ? state
        : "none";
  const query = state === "prices" || state === "prices-error" ? "&sheet=prices" : "";
  await openDetail(page, locale, { id, query, setup });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    id === won ? "Galaxy A17" : name(id),
  );
  if (query) await expect(page.getByRole("dialog")).toBeVisible();
  await photosLoaded(page);
}

/** Brings C2 to `state`: open over Detail, or refused after a tap on Pay. */
export async function reachJoinState(page: Page, locale: Locale, state: JoinState) {
  const copy = MESSAGES[locale];
  const live = state === "live";
  const scenarios =
    state === "closed"
      ? ["join:JOIN_CLOSED"]
      : state === "ack"
        ? ["join:ENTRY_FEE_ACK_REQUIRED"]
        : state === "failed"
          ? ["join:FORBIDDEN"]
          : [];
  await openDetail(page, locale, {
    id: live ? galaxy : lgTv,
    query: "&sheet=join",
    setup: live ? "live" : state === "tick" ? "unacknowledged" : "none",
    scenarios,
  });
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await photosLoaded(page);
  if (scenarios.length === 0) return;
  const fee = copy.join.sheet.pay.replace("{entry}", "ETB 10");
  await sheet.getByRole("button", { name: fee }).click();
  if (state === "closed") {
    await expect(page.getByRole("dialog")).toBeHidden(); // the sheet closes; the page follows the drop
  } else if (state === "ack") {
    await expect(sheet.getByRole("checkbox")).toBeVisible();
  } else {
    await expect(sheet.getByRole("alert")).toBeVisible();
  }
}

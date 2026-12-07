import { codeOf } from "./codes";
import { expect, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// V2 Detail (C1), C1b and C2 in a mock build (F27b), and C4 You're in after a pay join (F27c): how e2e/detail.spec.ts
// reaches each state for `checkScreen()` — the plans' Screens and states tables. A running drop's clock and phase come from the fake live
// server (the lobby for a player who hasn't joined, the room for one who has: design-spec §2.7), review D1.

/** What a test gives the helpers: the fake live server is per test (its scope). */
export type Ctx = { request: APIRequestContext; testInfo: TestInfo };

/** 2,200 s into the Galaxy A17 (HOT); 2,750 s for the final phase (red). */
const AT = 2200;
const FINAL_AT = 2750;

export const DETAIL_STATES = [
  "enough",
  "low",
  "joined",
  "live",
  "live-joined",
  "live-final",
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
  // A free entry says Free, never "ETB 0" (the owner, 29 Nov 2026; F12c).
  "free",
] as const;
export const JOIN_STATES = ["tick", "pay", "live", "closed", "ack", "failed", "free"] as const;
/** C4 with drop alerts off and on (`Preferences.smsReminders`, F27c AC 1). */
export const JOINED_STATES = ["sms-off", "sms-on"] as const;
export type DetailState = (typeof DETAIL_STATES)[number];
export type JoinState = (typeof JOIN_STATES)[number];
export type JoinedState = (typeof JOINED_STATES)[number];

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
  | "unacknowledged"
  | "sms"
  | "free";

type Socket = "lobby" | "room" | "final" | "paused" | "none";

/** The fake live server answers the Galaxy A17's `sub` as its server would for `socket`. */
async function scriptSocket(page: Page, ctx: Ctx, socket: Socket) {
  const scope = scopeFor(ctx.testInfo);
  await useLiveScope(page, scope);
  const live = fakeLive(ctx.request, scope);
  await live.reset();
  if (socket === "none") return;
  const at = socket === "final" ? FINAL_AT : AT;
  const story = liveStory({ dropId: galaxy, startedAtMs: Date.now() - at * 1000 });
  await live.reply(galaxy, [
    socket === "lobby" || socket === "final"
      ? story.lobby(3412, at)
      : socket === "paused"
        ? story.snapshot(3411, at, { status: "PAUSED", pausedAt: story.at(at) })
        : story.snapshot(3411, at),
  ]);
}

/** Opens `/drop/?code=…[&sheet=…]` as Selam_42 in `locale`, the mock set up while the drop's read is held. */
export async function openDetail(
  page: Page,
  locale: Locale,
  ctx: Ctx,
  {
    id = lgTv,
    query = "",
    setup = "none",
    scenarios = [],
    hold = true,
    socket = "none",
  }: {
    id?: string;
    query?: string;
    setup?: Setup;
    scenarios?: string[];
    hold?: boolean;
    socket?: Socket;
  } = {},
) {
  await presetLocale(page, locale);
  await scriptSocket(page, ctx, socket);
  if (scenarios.length > 0) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
      scenarios,
    );
  }
  // The drop's first read is by its code (F57b: its answer seeds the drop's own read).
  const read = hold ? await holdRequests(page, `/drops/by-code/${codeOf(id)}`) : null;
  await page.goto(`/drop/?code=${codeOf(id)}${query}`);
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
      if (setup === "sms") db.me.preferences.smsReminders = true;
      if (setup === "free") {
        tv.maxSpendSantim -= tv.entryFeeSantim; // the worst case without the entry
        tv.entryFeeSantim = 0;
      }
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
export async function reachDetailState(page: Page, locale: Locale, state: DetailState, ctx: Ctx) {
  const copy = MESSAGES[locale];
  switch (state) {
    case "loading":
      await presetLocale(page, locale);
      await holdRequests(page, `/drops/by-code/${codeOf(lgTv)}`);
      await page.goto(`/drop/?code=${codeOf(lgTv)}`);
      await expect(page.locator("[aria-busy=true]")).toBeVisible();
      return;
    case "notfound":
      await presetLocale(page, locale);
      await page.goto("/drop/?code=DR-ZZZZZ");
      await expect(page.getByRole("heading", { name: copy.detail.notFound }).first()).toBeVisible();
      return;
    case "error":
      await openDetail(page, locale, ctx, {
        scenarios: ["dropByCode:FORBIDDEN"],
        hold: false,
      });
      await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
      return;
    case "offline":
      await openDetail(page, locale, ctx, {
        scenarios: ["dropByCode:NETWORK"],
        hold: false,
      });
      await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
      return;
    default:
      break;
  }
  const id =
    state === "live" || state === "live-joined" || state === "live-final" || state === "paused"
      ? galaxy
      : state === "ended"
        ? won
        : lgTv;
  const setup: Setup =
    state === "low" || state === "joined" || state === "live" || state === "paused"
      ? state
      : state === "live-final"
        ? "live"
        : state === "moved" ||
            state === "moved-joined" ||
            state === "prices-error" ||
            state === "free"
          ? state
          : "none";
  const query = state === "prices" || state === "prices-error" ? "&sheet=prices" : "";
  const socket: Socket =
    state === "live"
      ? "lobby"
      : state === "live-final"
        ? "final"
        : state === "live-joined"
          ? "room"
          : state === "paused"
            ? "paused"
            : "none";
  await openDetail(page, locale, ctx, { id, query, setup, socket });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    id === won ? "Galaxy A17" : name(id),
  );
  if (query) await expect(page.getByRole("dialog")).toBeVisible();
  if (socket !== "none") {
    // The clock has the server's time (not the placeholder), and the lobby its phase.
    // F90: the lobby's clock is in the when card under the photos.
    await expect(page.getByTestId("when").locator("[data-digits]")).toBeVisible();
  }
  await photosLoaded(page);
}

/** Brings C2 to `state`: open over Detail, or refused after a tap on Pay. */
export async function reachJoinState(page: Page, locale: Locale, state: JoinState, ctx: Ctx) {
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
  await openDetail(page, locale, ctx, {
    id: live ? galaxy : lgTv,
    query: "&sheet=join",
    setup: live ? "live" : state === "tick" ? "unacknowledged" : state === "free" ? "free" : "none",
    scenarios,
    socket: live ? "lobby" : "none",
  });
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await photosLoaded(page);
  if (scenarios.length === 0) return;
  const fee = copy.join.sheet.pay.replace("{entry}", "ETB 10");
  await sheet.getByRole("button", { name: fee }).click();
  if (state === "closed") {
    // The sheet closes; the bar says joining has closed while the drop reads as it did (review S1, D3).
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByText(copy.dropDetail.closed)).toBeVisible();
  } else if (state === "ack") {
    await expect(sheet.getByRole("checkbox")).toBeVisible();
  } else {
    await expect(sheet.getByRole("alert")).toBeVisible();
  }
}

/**
 * Brings C4 to `state` the way a player gets there: Detail's join sheet, Pay, then You're in (client navigation, so
 * the mock keeps the join). Ready once the server's answers are on screen: the title, the balance read after it opened
 * and the countdown on the ticker.
 */
export async function reachJoinedState(page: Page, locale: Locale, state: JoinedState, ctx: Ctx) {
  const copy = MESSAGES[locale];
  await openDetail(page, locale, ctx, {
    query: "&sheet=join",
    setup: state === "sms-on" ? "sms" : "none",
  });
  await page
    .getByRole("dialog")
    .getByRole("button", { name: copy.join.sheet.pay.replace("{entry}", "ETB 10") })
    .click();
  await expect(page).toHaveURL(/\/drop\/joined\/\?(code|id)=/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.join.joined.title);
  await expect(page.getByTestId("balance-pending")).toHaveCount(0);
  // The server's amounts after the mock's join: the ETB 10 entry, the ETB 85 balance less it (review M3).
  const row = (label: string) => page.getByText(label, { exact: true }).locator("..");
  await expect(row(copy.join.joined.paidL)).toHaveText(/ETB\s10$/);
  await expect(row(copy.join.joined.balNow)).toHaveText(/ETB\s75$/);
  await expect(page.getByRole("timer")).not.toHaveAttribute("data-countdown", "placeholder");
  // The sub: the SMS promise with drop alerts on, else when it starts ("The drop starts {when}.").
  const [before, after] = copy.join.joined.sub.split("{when}") as [string, string];
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await expect(
    page.getByText(
      state === "sms-on"
        ? copy.join.joined.doneSub
        : new RegExp(`^${escape(before)}.+${escape(after)}$`),
    ),
  ).toBeVisible();
  await photosLoaded(page);
}

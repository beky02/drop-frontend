import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// A3 Detail, the join sheets (A4, A4b, Joined), G4, G5 and the pages a join's answer leads to (F04b) in a mock build:
// how screens (e2e/screens.spec.ts) and axe (e2e/a11y.spec.ts) reach each state — the plan's Screens and states table.

export const DETAIL_STATES = [
  "default",
  "fees",
  "fees-free",
  "rules",
  "free",
  "opens",
  "joined",
  "postponed",
  "shared",
  "loading",
  "offline",
  "notfound",
  "error",
  "closed",
] as const;
export const JOIN_STATES = [
  "pay",
  "sending",
  "free",
  "limit",
  "low",
  "low-pending",
  "low-busy",
  "low-error",
  "low-cap",
  "low-full",
  "payment-failed",
  "joined",
  "joined-sms",
  "offline",
  "error",
  "break",
  "excluded",
] as const;
export type DetailState = (typeof DETAIL_STATES)[number];
export type JoinState = (typeof JOIN_STATES)[number];

/** The mock data a state needs, set while the drop's read is held (so the screen loads with it). */
type Setup =
  | "none"
  | "free"
  | "opens"
  | "joined"
  | "postponed"
  | "short"
  | "short-pending"
  | "short-failed"
  | "short-full"
  | "excluded";

const { lgTv, galaxy } = FIXTURE_IDS;
const TAP_LATCH_MS = 500;

async function openDetail(
  page: Page,
  locale: Locale,
  {
    id = lgTv,
    setup = "none",
    scenarios = [],
    hold = true,
  }: {
    id?: string;
    setup?: Setup;
    scenarios?: (string | [string, Record<string, unknown>])[];
    hold?: boolean;
  },
) {
  await presetLocale(page, locale);
  if (scenarios.length > 0) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
      scenarios,
    );
  }
  const drop = hold ? await holdRequests(page, `/drops/${id}`) : null;
  await page.goto(`/drop/?id=${id}`);
  if (!drop) return;
  await drop.held();
  await page.evaluate(
    ({ setup, ids }) => {
      const db = window.__dropMocks!.db;
      const tv = db.drops[ids.lgTv]!;
      if (setup === "free") {
        tv.entryFeeSantim = 0;
        tv.maxSpendSantim -= 1000;
      } else if (setup === "opens") {
        // Joining opens tomorrow; the drop starts the day after (review D5).
        tv.registrationOpensAt = new Date(Date.now() + 86_400_000).toISOString();
        tv.startAt = new Date(Date.now() + 2 * 86_400_000).toISOString();
        tv.registrationClosesAt = tv.startAt;
      } else if (setup === "joined") {
        db.myDrops[ids.lgTv] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: 1000,
          bidsUsed: 0,
          spentSantim: 1000,
        };
      } else if (setup === "postponed") {
        tv.status = "POSTPONED";
      } else if (setup === "excluded") {
        // EXCLUDED has no end in the problem: G6 reads /me.excludedUntil, read again after the answer (F10a D3).
        db.me.excludedUntil = "2027-01-15T17:00:00.000Z";
      } else if (setup.startsWith("short")) {
        db.wallet.balanceSantim = 600;
        if (setup === "short-pending") db.topupPendingPolls = 1000;
        if (setup === "short-failed") db.topupOutcome = "FAILED";
        // Payments waiting for room fill it: no chip fits (F07b review D7).
        if (setup === "short-full") db.wallet.waitingTopupSantim = 99000;
      }
    },
    { setup, ids: FIXTURE_IDS },
  );
  await drop.release();
}

/** Every photo in the viewport has loaded (they come from the mock worker). */
async function photosLoaded(page: Page) {
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight)
      .every((image) => image.complete && image.naturalWidth > 0),
  );
}

/** Opens `/drop?id=` as Selam_42 in `locale` and brings Detail to `state`. */
export async function reachDetailState(page: Page, locale: Locale, state: DetailState) {
  const copy = MESSAGES[locale];
  const name = 'LG 55" TV';
  switch (state) {
    case "loading":
      await presetLocale(page, locale);
      await holdRequests(page, `/drops/${lgTv}`);
      await page.goto(`/drop/?id=${lgTv}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.detail.title);
      return;
    case "offline":
      await openDetail(page, locale, { scenarios: ["drop:NETWORK"], hold: false });
      await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
      return;
    case "error":
      await openDetail(page, locale, { scenarios: ["drop:FORBIDDEN"], hold: false });
      await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
      return;
    case "notfound":
      await openDetail(page, locale, { id: "demo-drop", hold: false });
      await expect(page.getByRole("heading", { name: copy.detail.notFound })).toBeVisible();
      return;
    case "closed":
      await openDetail(page, locale, { id: galaxy });
      await expect(page.getByRole("heading", { name: copy.states.closedTitle })).toBeVisible();
      return;
    case "shared":
      // Android's WebView has no Web Share API: Share copies instead (Playwright can't grant the real clipboard).
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
        Object.defineProperty(navigator, "clipboard", {
          value: { writeText: () => Promise.resolve() },
          configurable: true,
        });
      });
      break;
    default:
      break;
  }
  const setup: Setup =
    state === "free" || state === "opens" || state === "joined" || state === "postponed"
      ? state
      : state === "fees-free"
        ? "free"
        : "none";
  await openDetail(page, locale, { setup });
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  if (state === "fees" || state === "fees-free") {
    // The worst case, top of the table first (review D4): scrolled so its title sits under the top bar.
    await page.getByRole("table").evaluate((table) => {
      const heading = table.parentElement?.querySelector("h2") ?? table;
      window.scrollTo({ top: heading.getBoundingClientRect().top + window.scrollY - 60 });
    });
  } else if (state === "rules") {
    await page.getByRole("heading", { name: copy.detail.howTitle }).scrollIntoViewIfNeeded();
  } else if (state === "shared") {
    await page.getByRole("button", { name: copy.detail.share }).click();
    await expect(page.getByText(copy.detail.copied)).toBeVisible();
  } else {
    await photosLoaded(page);
  }
}

/** Opens the LG 55" TV's Detail and brings the join flow to `state`. */
export async function reachJoinState(page: Page, locale: Locale, state: JoinState) {
  const copy = MESSAGES[locale];
  const setup: Setup =
    state === "free"
      ? "free"
      : state === "low" || state === "low-pending" || state === "low-error" || state === "low-cap"
        ? "short"
        : state === "low-busy"
          ? "short-pending"
          : state === "payment-failed"
            ? "short-failed"
            : state === "low-full"
              ? "short-full"
              : state === "excluded"
                ? "excluded"
                : "none";
  const scenarios: (string | [string, Record<string, unknown>])[] =
    state === "offline"
      ? ["join:NETWORK"]
      : state === "limit"
        ? ["join:LIMIT_REACHED_DAILY"]
        : state === "break"
          ? [["join:ON_BREAK", { breakUntil: "2026-12-01T17:00:00.000Z" }]]
          : state === "excluded"
            ? ["join:EXCLUDED"]
            : state === "low-error"
              ? ["topup:FLAG_OFF"] // "couldn't start"; BALANCE_CAP has its own line since F07b (low-cap)
              : state === "low-cap"
                ? ["topup:BALANCE_CAP"]
                : [];
  if (state === "low-pending") {
    // An ETB 200 order telebirr may still pay, kept for this user (F04d D1): A4b's button only checks it, with that
    // amount's chip picked and locked.
    await page.addInitScript((user) => {
      window.sessionStorage.setItem(
        `drop.topup.pending.${user}`,
        JSON.stringify({ orderId: "f0000000-0000-4000-8000-000000000099", amountSantim: 20000 }),
      );
    }, FIXTURE_IDS.user);
  }
  const sending = state === "sending" ? await holdRequests(page, "/registrations") : null;
  await openDetail(page, locale, { setup, scenarios });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  if (state === "error") {
    // A 429 too long to wait for: the outcome is unknown, the key is kept.
    await page.evaluate(() => window.__dropMocks!.use("join:RATE_LIMITED", { retryAfterS: 30 }));
  }
  const free = state === "free";
  const cta = free ? copy.detail.ctaFree : copy.detail.cta.replace("{fee}", "ETB 10");
  await page.getByRole("button", { name: cta }).click();
  const a4 = page.getByRole("dialog", { name: free ? copy.join.freeTitle : copy.join.payTitle });
  await expect(a4).toBeVisible();
  if (state === "pay" || state === "free") return;

  await a4.getByRole("button", { name: copy.join.payBtn.replace("{fee}", "ETB 10") }).click();
  if (state === "sending") {
    await sending!.held();
    return;
  }
  if (state === "limit") {
    await expect(a4.getByText(copy.live.dailyStatus.replace("{limit}", "ETB 300"))).toBeVisible();
    return;
  }
  if (state === "offline") {
    await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
    return;
  }
  if (state === "error") {
    await expect(page.getByText(copy.join.errorBody)).toBeVisible();
    return;
  }
  if (state === "break") {
    await expect(page.getByRole("heading", { name: copy.states.breakTitle })).toBeVisible();
    // The end as a date and time in Addis (no server clock here, F10a D2).
    await expect(page.locator("[data-break-end]")).toBeVisible();
    return;
  }
  if (state === "excluded") {
    await expect(page.getByRole("heading", { name: copy.states.excludedTitle })).toBeVisible();
    await expect(page.locator("[data-break-end]")).toBeVisible();
    return;
  }
  if (state === "joined" || state === "joined-sms") {
    const joined = page.getByRole("dialog", { name: copy.join.inTitle });
    await expect(joined).toBeVisible();
    if (state === "joined-sms") {
      const sms = joined.getByRole("switch", { name: copy.join.sms });
      await sms.click();
      await expect(sms).toHaveAttribute("aria-checked", "true");
    }
    return;
  }
  const a4b = page.getByRole("dialog", { name: copy.join.lowTitle });
  await expect(a4b).toBeVisible();
  if (state === "low") return;
  if (state === "low-full") {
    await expect(a4b.getByText(copy.topup.full)).toBeVisible();
    return;
  }
  if (state === "low-pending") {
    await expect(a4b.getByRole("button", { name: copy.join.topupCheck })).toBeVisible();
    await expect(a4b.getByRole("button", { name: "ETB 200", pressed: true })).toBeVisible();
    return;
  }
  await page.waitForTimeout(TAP_LATCH_MS + 100); // A4b's button is A4's: past the double-tap latch
  // The busy shot orders ETB 200, so it can't pass by showing the preset (F04d review D2).
  const amount = state === "low-busy" ? "ETB 200" : "ETB 50";
  if (amount !== "ETB 50") await a4b.getByRole("button", { name: amount, exact: true }).click();
  await a4b.getByRole("button", { name: copy.join.lowBtn.replace("{amount}", amount) }).click();
  if (state === "low-busy") {
    await expect(a4b.locator('button[aria-busy="true"]')).toBeVisible();
    return;
  }
  if (state === "low-error") {
    await expect(a4b.getByText(copy.join.topupError)).toBeVisible();
    return;
  }
  if (state === "low-cap") {
    await expect(a4b.getByText(copy.topup.cap.split("{amount}")[0]!)).toBeVisible();
    return;
  }
  await expect(page.getByRole("dialog", { name: copy.states.pfTitle })).toBeVisible();
}

import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { createSample } from "../packages/api/src/mocks/areas/sample";
import { cancelledDropLedger } from "../packages/api/src/mocks/areas/wallet/fixtures";
import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// H1 Wallet and H2 Transactions (F34a AC 4): every state in en and am at 360×800, each ending in checkScreen(), in a
// mock build. The mock is set while every request is held, then released. The sample's ledger (ETB 85) gets a cancelled
// drop's story added (it nets to zero) where a refund is drawn: Selam_42 didn't play the sample's cancelled drop.

const WALLET = ["demo", "hidden", "demolow", "loading", "error", "offline"] as const;
const HISTORY = [
  "all",
  "open",
  "entry",
  "bid",
  "refund",
  "search",
  "none",
  "empty",
  "offline",
] as const;
type WalletState = (typeof WALLET)[number];
type HistoryState = (typeof HISTORY)[number];

async function prepare(page: Page, locale: Locale, scenario: string | null, hidden = false) {
  await presetLocale(page, locale);
  await page.addInitScript(
    ({ scenario, hidden }) => {
      if (scenario) window.sessionStorage.setItem("drop.mocks", JSON.stringify([scenario]));
      if (hidden)
        window.localStorage.setItem(
          "drop.devicePrefs.v1",
          JSON.stringify({ sound: true, hideBalance: true }),
        );
    },
    { scenario, hidden },
  );
}

/** A cancelled drop's rows, timed from `now` (the page's clock: the real one, or H2's pinned noon). */
const refunds = (balanceSantim: number, now = new Date()) =>
  cancelledDropLedger(createSample(now), balanceSantim);

async function reachWallet(page: Page, locale: Locale, state: WalletState) {
  const copy = MESSAGES[locale];
  await prepare(
    page,
    locale,
    state === "error" ? "wallet:FORBIDDEN" : state === "offline" ? "wallet:NETWORK" : null,
    state === "hidden",
  );
  const held = await holdRequests(page, "");
  await page.goto("/me/wallet/");
  await held.held();
  if (state === "loading") {
    await expect(page.locator("[aria-busy=true]").first()).toBeVisible();
    return;
  }
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  // Demo balance used up (F34b): less than the cheapest open drop's entry; phase 1's history shows a demo credit, not a
  // telebirr top-up (design-match D10).
  if (state === "demolow")
    await page.evaluate(() => {
      const db = window.__dropMocks!.db;
      db.wallet.balanceSantim = 500;
      const topup = db.ledger.find((row) => row.type === "TOPUP_CREDIT");
      if (topup) Object.assign(topup, { type: "TEST_CREDIT", labelOf: { kind: "demo" } });
    });
  await held.release();
  if (state === "offline") {
    await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
    return;
  }
  if (state === "error") {
    await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
    return;
  }
  await expect(page.getByRole("heading", { name: copy.wallet.recent })).toBeVisible();
  if (state === "demolow") await expect(page.getByText(copy.wallet.demoLow)).toBeVisible();
  await expect(page.getByRole("button", { name: copy.wallet.hide })).toHaveAttribute(
    "aria-pressed",
    state === "hidden" ? "true" : "false",
  );
}

/** Noon today in Addis (UTC+3, no daylight saving): the hour H2's folds are shown at. */
const ADDIS_NOON = () =>
  new Date(`${new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)}T09:00:00Z`);

async function reachHistory(page: Page, locale: Locale, state: HistoryState) {
  const copy = MESSAGES[locale];
  // The page's clock at noon Addis (F42; F39's midnight flake): the fixture's rows are placed relative to now, so just
  // after midnight the live drop's bids #1–4 fell on both sides of it and H2 folded them as two days.
  const noon = ADDIS_NOON(); // once, for the clock and the rows alike (review Q10)
  await page.clock.setFixedTime(noon);
  await prepare(page, locale, state === "offline" ? "ledger:NETWORK" : null);
  const query =
    state === "entry"
      ? "?group=ENTRY"
      : state === "bid"
        ? "?group=BID"
        : state === "refund"
          ? "?group=REFUND"
          : state === "search"
            ? "?q=DRP"
            : state === "none"
              ? "?q=ZZZ"
              : "";
  const held = await holdRequests(page, "");
  await page.goto(`/me/transactions/${query}`);
  await held.held();
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  const rows = state === "empty" ? [] : refunds(8500, noon);
  await page.evaluate(
    ({ rows, empty }) => {
      const db = window.__dropMocks!.db;
      // An empty history sits over an empty balance (design-match D11).
      if (empty) {
        db.ledger.length = 0;
        db.wallet.balanceSantim = 0;
      } else {
        // The API pages the ledger newest first: the added rows take their place by time.
        db.ledger.push(...(rows as never[]));
        db.ledger.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      }
    },
    { rows, empty: state === "empty" },
  );
  await held.release();
  if (state === "offline") {
    await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
    return;
  }
  if (state === "empty") {
    await expect(page.getByRole("heading", { name: copy.transactions.emptyTitle })).toBeVisible();
    return;
  }
  if (state === "none") {
    await expect(page.getByRole("heading", { name: copy.transactions.noResults })).toBeVisible();
    return;
  }
  await expect(page.getByRole("listitem").first()).toBeVisible();
  if (state === "open") {
    const fold = page.getByRole("button", { expanded: false }).filter({ hasText: "#1–4" }).first();
    await fold.click();
    await expect(page.getByRole("button", { expanded: true }).first()).toBeVisible();
  }
}

for (const locale of LOCALES) {
  test.describe(`Wallet in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of WALLET) {
      test(`wallet-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachWallet(page, locale, state);
        await checkScreen(page, testInfo, { name: `wallet-${state}`, locale });
      });
    }
    for (const state of HISTORY) {
      test(`transactions-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachHistory(page, locale, state);
        await checkScreen(page, testInfo, { name: `transactions-${state}`, locale });
      });
    }
  });
}

test.describe("/wallet is gone", () => {
  test.use(screenUse("en"));
  test("/wallet/ is the not-found page (F34a AC 5)", async ({ page }) => {
    await presetLocale(page, "en");
    await page.goto("/wallet/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.notFound.title);
  });
});

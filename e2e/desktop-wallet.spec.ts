import { devices, type Locator, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { createSample } from "../packages/api/src/mocks/areas/sample";
import { cancelledDropLedger } from "../packages/api/src/mocks/areas/wallet/fixtures";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { addisNoon } from "./clock";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F105: Wallet on desktop (the owner's board "Desktop · Wallet") at 1440, 1280 and 1024 px in en and am, each ending in
// checkScreen() at its width (AC6): "Wallet", the dark balance card on the left (440 px from 1280, 364 below), the
// Transactions panel on the right with its search, chips, Addis day groups and the refund footer. At 1440: the route
// `/me/transactions` (the same page, its search focused), hidden balance, demo-low, loading, no history, no results, the
// wallet read failing (error, offline) and the history failing (offline, in the panel) (AC7); a chip and the search
// replacing the route's own URL; the exported HTML's desktop shape with JS off (F98's pattern); the phone Wallet in the
// 480 px column at 768 (360 is e2e/wallet.spec.ts). The page's clock at noon in Addis (F42), the sample's ledger with
// a cancelled drop's story added and the live drop's bids #1–2 in one minute (a fold: plan D1), set while every request
// is held.

type Screen = { width: number; height: number };
const WIDE: Screen = { width: 1440, height: 900 };
const WIDTHS: Screen[] = [WIDE, { width: 1280, height: 900 }, { width: 1024, height: 800 }];
const TABLET: Screen = { width: 768, height: 1024 };

/** A laptop's browser: no touch, a mouse, the window at `screen` (Desktop Chrome's agent; the project's browser). */
const desktopAt = (screen: Screen) =>
  ({
    userAgent: devices["Desktop Chrome"].userAgent,
    viewport: screen,
    screen,
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  }) as const;

type Setup = {
  path?: string;
  scenarios?: string[];
  hidden?: boolean;
  history?: "board" | "none";
  low?: boolean;
  /** Stop with every request still held (the loading state). */
  hold?: boolean;
};

/** Puts the live drop's bids #1 and #2 in one clock minute: one fold (F105 plan D1). Runs in the page. */
function shapeLedger({
  dropId,
  rows,
  none,
  low,
}: {
  dropId: string;
  rows: unknown[];
  none: boolean;
  low: boolean;
}) {
  const db = window.__dropMocks!.db;
  if (low) db.wallet.balanceSantim = 500;
  if (none) {
    db.ledger.length = 0;
    return;
  }
  db.ledger.push(...(rows as never[]));
  db.ledger.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const bid = (n: number) =>
    db.ledger.find(
      (row) =>
        row.type === "BID_DEBIT" &&
        row.dropId === dropId &&
        row.labelOf.kind === "bid" &&
        row.labelOf.n === n,
    )!;
  // Both inside bid #1's clock minute, 30 s apart, whatever second the fixture's clock is at.
  const minute = Math.floor(Date.parse(bid(1).createdAt) / 60_000) * 60_000;
  bid(1).createdAt = new Date(minute + 5_000).toISOString();
  bid(2).createdAt = new Date(minute + 35_000).toISOString();
}

/** Opens `path` (`/me/wallet/` by default) as the mock user in `locale`, the mock shaped while every request is held. */
async function open(
  page: Page,
  locale: Locale,
  {
    path = "/me/wallet/",
    scenarios,
    hidden = false,
    history = "board",
    low = false,
    hold = false,
  }: Setup = {},
) {
  const noon = addisNoon();
  await page.clock.setFixedTime(noon);
  await presetLocale(page, locale);
  await page.addInitScript(
    ({ scenarios, hidden }) => {
      if (scenarios) window.sessionStorage.setItem("drop.mocks", JSON.stringify(scenarios));
      if (hidden)
        window.localStorage.setItem(
          "drop.devicePrefs.v1",
          JSON.stringify({ sound: true, hideBalance: true }),
        );
    },
    { scenarios: scenarios ?? null, hidden },
  );
  const held = await holdRequests(page, "");
  await page.goto(path);
  await held.held();
  if (hold) return;
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(shapeLedger, {
    dropId: FIXTURE_IDS.galaxy,
    rows: cancelledDropLedger(createSample(noon), 8500),
    none: history === "none",
    low,
  });
  await held.release();
}

const desk = (page: Page) => page.locator("[data-desktop-wallet]");
const panel = (page: Page) => page.locator("[data-wallet-panel]");
const box = async (locator: Locator) => (await locator.boundingBox())!;

/** The page has landed: the balance card and the panel's rows, the right top bar, fonts ready, the mouse parked. */
async function landed(page: Page, locale: Locale) {
  await expect(desk(page)).toBeVisible();
  await expect(panel(page).getByRole("listitem").first()).toBeVisible();
  await expect(page.locator("header[data-desktop-bar]")).toBeVisible();
  await expect(
    page
      .locator("header[data-desktop-bar]")
      .getByText(MESSAGES[locale].home.signIn, { exact: true }),
  ).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(2, 2);
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`Wallet on desktop at ${screen.width} in ${locale} (F105 AC6)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      test(`desk-wallet-${screen.width}-${locale}`, async ({ page }, testInfo) => {
        await open(page, locale);
        await landed(page, locale);
        await expect(desk(page).getByRole("heading", { level: 1 })).toHaveText(copy.wallet.title);
        // The dark card: the balance, the demo label and its note; no History (the history is beside it).
        await expect(desk(page).getByText("ETB 85", { exact: true })).toBeVisible();
        await expect(desk(page).getByText(copy.wallet.demoNote)).toBeVisible();
        await expect(desk(page).getByRole("link", { name: copy.wallet.history })).toHaveCount(0);
        // The panel: its title, the search, the chips (no Top-ups in phase 1), Today first, the board's fold, the footer.
        await expect(
          panel(page).getByRole("heading", { name: copy.transactions.title }),
        ).toBeVisible();
        await expect(
          panel(page).getByRole("searchbox", { name: copy.transactions.search }),
        ).toBeVisible();
        await expect(
          panel(page).getByRole("group", { name: copy.transactions.filter }).getByRole("button"),
        ).toHaveText([
          copy.transactions.chipAll,
          copy.transactions.chipEntry,
          copy.transactions.chipBid,
          copy.transactions.chipRefund,
        ]);
        await expect(panel(page).getByRole("button", { expanded: false }).first()).toContainText(
          "#1–2",
        );
        await expect(panel(page).getByText(copy.transactions.refundNote)).toBeVisible();
        // The board's columns: the aside 440 px from 1280 (364 below), 32 px to the panel, which takes the rest.
        const aside = await box(desk(page).locator("section").first().locator(".."));
        const right = await box(panel(page));
        expect(Math.round(aside.width)).toBe(screen.width >= 1280 ? 440 : 364);
        expect(Math.round(right.x - (aside.x + aside.width))).toBe(32);
        expect(Math.round(aside.y)).toBe(Math.round(right.y));
        // Wallet is no top-bar item: nothing current there.
        await expect(page.locator('header[data-desktop-bar] [aria-current="page"]')).toHaveCount(0);
        await checkScreen(page, testInfo, { name: `desk-wallet-${screen.width}`, locale, screen });
      });
    });
  }

  test.describe(`Wallet on desktop, states at 1440 in ${locale} (F105 AC7)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    test(`desk-wallet-transactions-${locale}`, async ({ page }, testInfo) => {
      await open(page, locale, { path: "/me/transactions/" });
      await landed(page, locale);
      await expect(desk(page).getByRole("heading", { level: 1 })).toHaveText(copy.wallet.title);
      await expect(
        panel(page).getByRole("searchbox", { name: copy.transactions.search }),
      ).toBeFocused();
      // The fold opened (the board's "Bids #1–2" into its two rows).
      const fold = panel(page).getByRole("button", { expanded: false }).filter({ hasText: "#1–2" });
      await fold.click();
      await expect(panel(page).getByRole("button", { expanded: true })).toHaveCount(1);
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desk-wallet-transactions", locale, screen: WIDE });
    });

    test(`desk-wallet-hidden-${locale}`, async ({ page }, testInfo) => {
      await open(page, locale, { hidden: true, low: true });
      await landed(page, locale);
      await expect(desk(page).getByText("ETB •••", { exact: true })).toBeVisible();
      await expect(desk(page).getByRole("button", { name: copy.wallet.hide })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      // Phase 1's demo-low line in the card (Me's rule).
      await expect(desk(page).getByText(copy.wallet.demoLow)).toBeVisible();
      await checkScreen(page, testInfo, { name: "desk-wallet-hidden", locale, screen: WIDE });
    });

    test(`desk-wallet-loading-${locale}`, async ({ page }, testInfo) => {
      await open(page, locale, { hold: true });
      // The skeleton's shapes in the columns (the first paint's, then the page's own under its title).
      await expect(page.locator("[data-wallet-loading]").first()).toBeVisible();
      await expect(page.getByText(/ETB/)).toHaveCount(0);
      await checkScreen(page, testInfo, { name: "desk-wallet-loading", locale, screen: WIDE });
    });

    test(`desk-wallet-empty-${locale}`, async ({ page }, testInfo) => {
      await open(page, locale, { history: "none" });
      await expect(
        panel(page).getByRole("heading", { name: copy.transactions.emptyTitle }),
      ).toBeVisible();
      await expect(panel(page).getByText(copy.transactions.emptyBodyDemo)).toBeVisible();
      await expect(panel(page).getByText(copy.transactions.refundNote)).toBeVisible();
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desk-wallet-empty", locale, screen: WIDE });
    });

    test(`desk-wallet-none-${locale}`, async ({ page }, testInfo) => {
      await open(page, locale, { path: "/me/wallet/?q=ZZZ" });
      await expect(
        panel(page).getByRole("heading", { name: copy.transactions.noResults }),
      ).toBeVisible();
      await expect(
        panel(page).getByRole("searchbox", { name: copy.transactions.search }),
      ).toHaveValue("ZZZ");
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desk-wallet-none", locale, screen: WIDE });
    });

    for (const [state, scenario] of [
      ["error", "wallet:FORBIDDEN"],
      ["offline", "wallet:NETWORK"],
      ["ledger-offline", "ledger:NETWORK"],
    ] as const) {
      test(`desk-wallet-${state}-${locale}`, async ({ page }, testInfo) => {
        await open(page, locale, { scenarios: [scenario] });
        const title = state === "error" ? copy.common.errorTitle : copy.states.offTitle;
        await expect(page.getByRole("heading", { name: title })).toBeVisible();
        await expect(desk(page).getByRole("heading", { level: 1 })).toHaveText(copy.wallet.title);
        if (state === "ledger-offline") {
          // The history's state inside the panel; the balance card stays.
          await expect(panel(page).getByRole("heading", { name: title })).toBeVisible();
          await expect(desk(page).getByText("ETB 85", { exact: true })).toBeVisible();
        } else {
          await expect(panel(page)).toHaveCount(0);
          await expect(desk(page).getByText(/ETB/)).toHaveCount(0);
        }
        await page.mouse.move(2, 2);
        await checkScreen(page, testInfo, { name: `desk-wallet-${state}`, locale, screen: WIDE });
      });
    }
  });

  test.describe(`The phone Wallet at 768 in ${locale}`, () => {
    test.use({ ...desktopAt(TABLET), ...screenUse(locale) });

    test(`desk-wallet-768-${locale}`, async ({ page }, testInfo) => {
      await open(page, locale);
      await expect(page.getByRole("heading", { name: copy.wallet.recent })).toBeVisible();
      await expect(desk(page)).toHaveCount(0);
      // The phone page hidden only from 1024 px, its own class in the built page.
      await expect(page.getByRole("main").locator("..")).toHaveClass(/(^| )lg:hidden( |$)/);
      const column = await box(page.locator("[data-shell-page]").locator(".."));
      expect(Math.round(column.width)).toBe(480);
      await page.evaluate(() => document.fonts.ready);
      await checkScreen(page, testInfo, { name: "desk-wallet-768", locale, screen: TABLET });
    });
  });
}

test.describe("Wallet on desktop, behaviour at 1440 (F105 AC6)", () => {
  test.use({ ...desktopAt(WIDE), ...screenUse("en") });
  const copy = MESSAGES.en;

  test("a chip and the search replace the route's own URL; Back leaves the page, not the filter", async ({
    page,
  }) => {
    await page.goto("about:blank");
    await open(page, "en");
    await landed(page, "en");
    await panel(page).getByRole("button", { name: copy.transactions.chipBid, exact: true }).click();
    await expect(page).toHaveURL(/\/me\/wallet\/\?group=BID$/);
    await expect(
      panel(page).getByRole("button", { name: copy.transactions.chipBid, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await panel(page).getByRole("searchbox", { name: copy.transactions.search }).fill("DRP");
    await expect(page).toHaveURL(/\/me\/wallet\/\?group=BID&q=DRP$/);
    await expect(panel(page).getByRole("listitem").first()).toBeVisible();
    // Replaced, never pushed: Back leaves the wallet.
    await page.goBack();
    await expect(page).toHaveURL("about:blank");
  });

  test("Me's Wallet row → /me/wallet/ and its History-free page; /me/transactions/ is the same page", async ({
    page,
  }) => {
    await open(page, "en", { path: "/me/transactions/?group=ENTRY" });
    await landed(page, "en");
    await expect(
      panel(page).getByRole("button", { name: copy.transactions.chipEntry, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await panel(page).getByRole("button", { name: copy.transactions.chipAll, exact: true }).click();
    await expect(page).toHaveURL(/\/me\/transactions\/$/);
  });
});

test.describe("Wallet on desktop: the first paint (F98's pattern)", () => {
  test.use({ ...desktopAt(WIDE), ...screenUse("en"), javaScriptEnabled: false });

  for (const path of ["/me/wallet/", "/me/transactions/"]) {
    test(`the exported HTML of ${path}: the desktop skeleton, no 480 px column`, async ({
      page,
    }, testInfo) => {
      await page.goto(path);
      const skeleton = page.locator('[data-desktop-skeleton="wallet"]');
      await expect(skeleton).toBeVisible();
      await expect(skeleton.locator("[data-wallet-loading]")).toBeVisible();
      await expect(page.locator('[data-shell="nav"]')).toBeHidden();
      const narrow = await page.evaluate(
        () =>
          [...document.querySelectorAll("body *")].filter((node) => {
            if (node.closest("[data-desktop-skeleton]")) return false;
            const rect = node.getBoundingClientRect();
            return (
              rect.height > 0 && (Math.round(rect.width) === 480 || Math.round(rect.width) === 448)
            );
          }).length,
      );
      expect(narrow).toBe(0);
      await testInfo.attach(`desk-wallet-nojs-${path.split("/")[2]}-1440-en.png`, {
        body: await page.screenshot(),
        contentType: "image/png",
      });
    });
  }
});

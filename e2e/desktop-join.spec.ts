import { devices, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { codeOf } from "./codes";
import { expect, screenUse, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F107b: from 1024 px a pay join's "You're in!" is the join pop-up's last step over the drop page (`?sheet=joined`; the
// owner's boards "Desktop · Join · you're in" and its kit variant), never the phone page. Both boards at 1440, 1280 and
// 1024 px in en and am, each ending in checkScreen() at its width (AC1). Then, in English at 1440: one key per Pay, Escape
// and ✕ closing onto the joined drop page (AC3); `/drop/joined` handing over to the pop-up after a reload, nothing of the
// phone page drawn on the way, its chip from the server's reads (AC6); a free entry; a balance read that failed.

type Screen = { width: number; height: number };
const WIDE: Screen = { width: 1440, height: 900 };
const WIDTHS: Screen[] = [WIDE, { width: 1280, height: 900 }, { width: 1024, height: 800 }];

/** A laptop's browser: no touch, a mouse, the window at `screen`. */
const desktopAt = (screen: Screen) =>
  ({
    userAgent: devices["Desktop Chrome"].userAgent,
    viewport: screen,
    screen,
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  }) as const;

const { lgTv } = FIXTURE_IDS;
const code = codeOf(lgTv);

type Setup = {
  id: string;
  /** The board's kit: the TV made "Game zone kit" (a KIT). */
  kit?: boolean;
  walletSantim?: number;
  entrySantim?: number;
  /** Already in (a reload): the registration the server lists, with its entry. */
  joined?: boolean;
  /** A mock scenario on top (`wallet:NETWORK`). */
  scenario?: string;
};

/** The board's world on the mock's db: ETB 85 before the ETB 10 entry, drop alerts on. */
function setUp({ id, kit, walletSantim = 8500, entrySantim = 1000, joined, scenario }: Setup) {
  const mocks = window.__dropMocks!;
  const db = mocks.db;
  const drop = db.drops[id]!;
  db.wallet.balanceSantim = walletSantim;
  drop.entryFeeSantim = entrySantim;
  db.me.preferences.smsReminders = true;
  if (kit)
    drop.product = { ...drop.product, name: "Game zone kit", kind: "KIT", category: "GAMING" };
  if (joined) {
    db.myDrops[id] = {
      registeredAt: new Date().toISOString(),
      entryPaidSantim: entrySantim,
      bidsUsed: 0,
      spentSantim: entrySantim,
    };
  }
  if (scenario) mocks.use(scenario as Parameters<typeof mocks.use>[0]);
}

/** `path` opened signed in, everything held until the mock's db is set up. */
async function reach(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  path: string,
  setup: Omit<Setup, "id"> = {},
) {
  await presetLocale(page, locale);
  // As users see it: without the mock build's demo panel (F06e).
  await page.addInitScript(() => window.sessionStorage.setItem("drop.mocks.demo", "off"));
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  await fakeLive(request, scope).reset();
  const held = await holdRequests(page, "");
  await page.goto(path);
  await held.held();
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(setUp, { id: lgTv, ...setup });
  await held.release();
}

/** The drop page, Join, Pay: the pop-up's last step after the server's 201. */
async function joinOnDesktop(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  setup: Omit<Setup, "id"> = {},
) {
  const copy = MESSAGES[locale];
  await reach(page, request, testInfo, locale, `/drop/?code=${code}`, setup);
  await expect(page.locator("[data-desktop-detail]")).toBeVisible();
  await page
    .getByTestId("panel")
    .getByRole("button", { name: /ETB 10/ })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /ETB 10/ }).click();
  await expect(page).toHaveURL(new RegExp(`/drop/\\?code=${code}&sheet=joined$`));
  await expect(dialog.getByRole("heading", { name: copy.join.joined.title })).toBeVisible();
  // Past the double tap's hold (F66a): the waiting room is the link.
  await expect(dialog.getByRole("link", { name: copy.join.desk.toWaiting })).toBeVisible();
  return dialog;
}

/** The pop-up's card: 480 px, centred in the window, all on screen. */
async function centred(page: Page, screen: Screen) {
  const card = (await page.getByRole("dialog").locator("> div").last().boundingBox())!;
  expect(Math.round(card.width)).toBe(480);
  expect(Math.abs(card.x + card.width / 2 - screen.width / 2)).toBeLessThanOrEqual(1);
  expect(card.y).toBeGreaterThan(0);
  expect(card.y + card.height).toBeLessThan(screen.height);
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];
  for (const screen of WIDTHS) {
    test.describe(`You're in on desktop at ${screen.width} in ${locale} (F107b AC1)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      for (const kit of [false, true]) {
        const name = `desktop-joined${kit ? "-kit" : ""}-${screen.width}`;
        test(`${name}-${locale}`, async ({ page, request }, testInfo) => {
          const dialog = await joinOnDesktop(page, request, testInfo, locale, { kit });
          // The boards' lines: "<name> · <when>", the SMS line (alerts on, hours to go), the 201's numbers.
          await expect(dialog.getByText(kit ? /^Game zone kit · / : /^LG 55" TV · /)).toBeVisible();
          await expect(dialog.getByText(copy.join.joined.doneSub)).toBeVisible();
          await expect(dialog.getByTestId("joined-chip")).toHaveText(
            `${copy.join.desk.paid.replace("{entry}", "ETB 10")}·${copy.join.desk.balance.replace("{balance}", "ETB 75")}`,
          );
          await expect(dialog.getByRole("link", { name: copy.join.desk.back })).toHaveAttribute(
            "href",
            "/drops/",
          );
          await centred(page, screen);
          // No phone bar behind it, the page's own top bar.
          await expect(page.locator("[data-shell=nav]")).toBeHidden();
          await page.mouse.move(2, 2);
          await checkScreen(page, testInfo, { name, locale, screen });
        });
      }
    });
  }
}

test.describe("You're in on desktop: the pop-up's ways out (F107b, en, 1440)", () => {
  test.use({ ...desktopAt(WIDE), ...screenUse("en") });
  const copy = MESSAGES.en;

  test("one key per Pay; Escape and ✕ close onto the drop page, which shows the joined state (AC3)", async ({
    page,
    request,
  }, testInfo) => {
    const keys: (string | undefined)[] = [];
    page.on("request", (sent) => {
      if (sent.method() === "POST" && /\/drops\/[^/]+\/registrations$/.test(sent.url()))
        keys.push(sent.headers()["idempotency-key"]);
    });
    const dialog = await joinOnDesktop(page, request, testInfo, "en");
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    // Focus starts on the title; Tab stays inside.
    await expect(dialog.getByRole("heading", { name: copy.join.joined.title })).toBeFocused();
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`/drop/\\?code=${code}$`));
    const panel = page.getByTestId("panel");
    await expect(panel.getByRole("button", { name: /^Join · ETB 10/ })).toHaveCount(0);
    await expect(panel.locator(`a[href="/drop/wait/?code=${code}"]`)).toBeVisible();
    // Forward brings it back (the answer is still this page load's); ✕ closes it the same way.
    await page.goForward();
    await expect(dialog.getByRole("heading", { name: copy.join.joined.title })).toBeVisible();
    await dialog.getByRole("button", { name: copy.common.close }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`/drop/\\?code=${code}$`));
    expect(keys).toHaveLength(1);
  });

  test("desktop-joined-reload-1440-en: /drop/joined hands over to the pop-up, nothing of the phone page drawn (AC6)", async ({
    page,
    request,
  }, testInfo) => {
    // Whether the phone page's own lines ever reach the screen on the way.
    await page.addInitScript(
      (phoneOnly: string[]) => {
        const w = window as unknown as { phoneSeen?: boolean };
        new MutationObserver(() => {
          // Only while on You're in's own route: the drop page it hands over to has its own "Starts in".
          if (!location.pathname.startsWith("/drop/joined")) return;
          const text = document.body?.innerText ?? "";
          if (phoneOnly.some((line) => text.includes(line))) w.phoneSeen = true;
        }).observe(document, { subtree: true, childList: true, characterData: true });
      },
      [copy.join.joined.paidL, copy.join.joined.startsIn, copy.join.joined.toWaiting],
    );
    await reach(page, request, testInfo, "en", `/drop/joined/?code=${code}`, {
      joined: true,
      walletSantim: 7300,
    });
    await expect(page).toHaveURL(new RegExp(`/drop/\\?code=${code}&sheet=joined$`));
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: copy.join.joined.title })).toBeVisible();
    // The server's reads: the registration's entry and the balance read here.
    await expect(dialog.getByTestId("joined-chip")).toHaveText("Paid ETB 10·balance ETB 73");
    expect(await page.evaluate(() => (window as { phoneSeen?: boolean }).phoneSeen ?? false)).toBe(
      false,
    );
    await page.mouse.move(2, 2);
    await checkScreen(page, testInfo, {
      name: "desktop-joined-reload-1440",
      locale: "en",
      screen: WIDE,
    });
    // ✕: the drop page under it (the entry the pop-up was stacked on).
    await dialog.getByRole("button", { name: copy.common.close }).click();
    await expect(page).toHaveURL(new RegExp(`/drop/\\?code=${code}$`));
  });

  test("desktop-joined-free-1440-en: a free entry reads Entry · Free", async ({
    page,
    request,
  }, testInfo) => {
    await reach(page, request, testInfo, "en", `/drop/?code=${code}&sheet=joined`, {
      joined: true,
      entrySantim: 0,
    });
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByTestId("joined-chip")).toHaveText("Entry · Free·balance ETB 85");
    await page.mouse.move(2, 2);
    await checkScreen(page, testInfo, {
      name: "desktop-joined-free-1440",
      locale: "en",
      screen: WIDE,
    });
  });

  test("desktop-joined-balance-failed-1440-en: a balance read that failed offers Try again, never a guess", async ({
    page,
    request,
  }, testInfo) => {
    await reach(page, request, testInfo, "en", `/drop/?code=${code}&sheet=joined`, {
      joined: true,
      scenario: "wallet:NETWORK",
    });
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: copy.common.tryAgain })).toBeVisible({
      timeout: 15_000,
    });
    await expect(dialog.getByTestId("joined-chip")).not.toContainText("balance");
    await page.mouse.move(2, 2);
    await checkScreen(page, testInfo, {
      name: "desktop-joined-balance-failed-1440",
      locale: "en",
      screen: WIDE,
    });
  });
});

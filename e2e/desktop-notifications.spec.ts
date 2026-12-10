import { devices, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F108: the notifications panel under the desktop bell (the owner's board "Desktop · Notifications panel (bell)"), over
// the signed-in desktop Home, in a mock build, en and am. AC1: open at 1440 and 1024 (the board's box: 420 wide, 70 px
// from the top, its right edge 116 px past the bell's), then all read, empty, loading, error and offline at 1440, each
// ending in checkScreen() at its width. AC2: the keyboard (Tab to the bell, Enter, Escape back to the bell). Scope: a
// press outside closes it; a row opens its page and sends its read mark; below 1024 px the bell goes to the page.

type Screen = { width: number; height: number };
const WIDE: Screen = { width: 1440, height: 900 };
const NARROW: Screen = { width: 1024, height: 800 };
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

const STATES = ["open", "read", "empty", "loading", "error", "offline"] as const;
type State = (typeof STATES)[number];

const AT = 2200;

/**
 * The signed-in desktop Home as the board draws it behind the panel: Galaxy live with the player outbid by Meron_19 (this
 * test's fake live scope). The inbox's state set while every request is held (empty), its read held (loading) or failing
 * (error, offline).
 */
async function reach(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: State,
) {
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const fake = fakeLive(request, scope);
  await fake.reset();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: Date.now() - AT * 1000 });
  await fake.reply(FIXTURE_IDS.galaxy, [
    story.snapshot(100, AT, { leaderHandle: "Meron_19" }),
    story.you(100, AT, { isLeader: false }),
  ]);
  await presetLocale(page, locale);
  if (state === "error" || state === "offline") {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      state === "offline" ? "notifications:NETWORK" : "notifications:FORBIDDEN",
    );
  }
  const held = await holdRequests(page, state === "loading" ? "/me/notifications" : "");
  await page.goto("/");
  if (state !== "loading") {
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    if (state === "empty") {
      await page.evaluate(() => {
        window.__dropMocks!.db.notifications.length = 0;
      });
    }
    await held.release();
  }
  await settled(page, locale);
  return held;
}

const topBar = (page: Page) => page.locator("header[data-desktop-bar]");
const bellOf = (page: Page, locale: Locale) =>
  topBar(page).getByRole("link", {
    name: new RegExp(`^${MESSAGES[locale].notifications.title}`),
  });
const panelOf = (page: Page, locale: Locale) =>
  page.getByRole("dialog", { name: MESSAGES[locale].notifications.title });

/** The desktop Home has landed for the signed-in player: its page, the wallet pill with its amount, the bell. */
async function settled(page: Page, locale: Locale) {
  const copy = MESSAGES[locale];
  await expect(page.locator('[data-desktop-home="signed-in"]')).toBeVisible({ timeout: 15_000 });
  await expect(
    topBar(page).getByRole("link", { name: new RegExp(`^${copy.common.nav.wallet} ETB`) }),
  ).toBeVisible();
  await expect(bellOf(page, locale)).toBeVisible();
  await page.mouse.move(2, 2);
}

/** The board's box: 420 px wide, 70 px from the top, its right edge 116 px past the bell circle's. */
async function onTheBoard(page: Page, locale: Locale, screen: Screen) {
  const panel = panelOf(page, locale);
  const box = (await panel.boundingBox())!;
  const circle = (await bellOf(page, locale).locator("span").first().boundingBox())!;
  expect(Math.round(box.width)).toBe(420);
  expect(Math.round(box.y)).toBe(70);
  expect(Math.round(box.x + box.width)).toBe(Math.round(circle.x + circle.width + 116));
  // The board's 56 px header over the first row (when there is one).
  if ((await panel.getByRole("listitem").count()) > 0) {
    const first = (await panel.getByRole("listitem").first().boundingBox())!;
    expect(Math.round(first.y - box.y)).toBe(56);
  }
  expect(box.x).toBeGreaterThan(0);
  expect(box.y + box.height).toBeLessThanOrEqual(screen.height);
}

async function openPanel(page: Page, locale: Locale) {
  await bellOf(page, locale).click();
  await expect(panelOf(page, locale)).toBeVisible();
  await page.mouse.move(2, 2);
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];
  const n = copy.notifications;

  for (const screen of [WIDE, NARROW]) {
    test.describe(`the bell's panel at ${screen.width} in ${locale} (F108 AC1)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      test(`desk-bell-panel-${screen.width}-${locale}`, async ({ page, request }, testInfo) => {
        await reach(page, request, testInfo, locale, "open");
        await expect(bellOf(page, locale)).toHaveAttribute("aria-expanded", "false");
        await openPanel(page, locale);
        const panel = panelOf(page, locale);
        await expect(bellOf(page, locale)).toHaveAttribute("aria-expanded", "true");
        await expect(panel).toBeFocused();
        // The sample's four notices, the outbid and the prize unread; Mark all as read and Notification settings.
        await expect(panel.getByRole("listitem")).toHaveCount(4);
        await expect(panel.locator("[data-unread]")).toHaveCount(2);
        await expect(panel.getByRole("listitem").first()).toContainText("Meron_19");
        await expect(panel.getByRole("button", { name: n.panel.markAll })).toBeVisible();
        await expect(panel.getByRole("link", { name: n.panel.settings })).toHaveAttribute(
          "href",
          "/me/",
        );
        await onTheBoard(page, locale, screen);
        await checkScreen(page, testInfo, {
          name: `desk-bell-panel-${screen.width}`,
          locale,
          screen,
        });
      });
    });
  }

  test.describe(`the bell's panel's states at 1440 in ${locale} (F108 AC1)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    test(`desk-bell-panel-read-1440-${locale}`, async ({ page, request }, testInfo) => {
      await reach(page, request, testInfo, locale, "open");
      await openPanel(page, locale);
      const panel = panelOf(page, locale);
      await panel.getByRole("button", { name: n.panel.markAll }).click();
      // The server's answer: no dot in the panel, and the bell's count back to none.
      await expect(panel.locator("[data-unread]")).toHaveCount(0);
      await expect(bellOf(page, locale)).toHaveAccessibleName(n.title);
      await expect(bellOf(page, locale).locator("[data-unread]")).toHaveCount(0);
      await expect(panel.getByRole("button", { name: n.panel.markAll })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      await expect(panel).toBeVisible();
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, {
        name: "desk-bell-panel-read-1440",
        locale,
        screen: WIDE,
      });
    });

    test(`desk-bell-panel-empty-1440-${locale}`, async ({ page, request }, testInfo) => {
      await reach(page, request, testInfo, locale, "empty");
      await openPanel(page, locale);
      const panel = panelOf(page, locale);
      await expect(panel.getByText(n.emptyTitle)).toBeVisible();
      await expect(panel.getByRole("link", { name: n.findDrop })).toHaveAttribute(
        "href",
        "/drops/",
      );
      await onTheBoard(page, locale, WIDE);
      await checkScreen(page, testInfo, {
        name: "desk-bell-panel-empty-1440",
        locale,
        screen: WIDE,
      });
    });

    test(`desk-bell-panel-loading-1440-${locale}`, async ({ page, request }, testInfo) => {
      const held = await reach(page, request, testInfo, locale, "loading");
      await openPanel(page, locale);
      await held.held();
      const panel = panelOf(page, locale);
      await expect(panel.locator("[aria-busy=true]")).toBeVisible();
      await checkScreen(page, testInfo, {
        name: "desk-bell-panel-loading-1440",
        locale,
        screen: WIDE,
      });
      await held.release();
      await expect(panel.getByRole("listitem")).toHaveCount(4);
    });

    for (const state of ["error", "offline"] as const) {
      test(`desk-bell-panel-${state}-1440-${locale}`, async ({ page, request }, testInfo) => {
        await reach(page, request, testInfo, locale, state);
        await openPanel(page, locale);
        const panel = panelOf(page, locale);
        await expect(
          panel.getByText(state === "offline" ? copy.states.offTitle : copy.common.errorTitle),
        ).toBeVisible({ timeout: 15_000 });
        await expect(panel.getByRole("button", { name: n.panel.markAll })).toHaveCount(0);
        await page.mouse.move(2, 2);
        await checkScreen(page, testInfo, {
          name: `desk-bell-panel-${state}-1440`,
          locale,
          screen: WIDE,
        });
      });
    }
  });
}

test.describe("the bell's panel's behaviour (F108 AC2 and scope)", () => {
  const copy = MESSAGES.en;
  const n = copy.notifications;

  test.describe("at 1440", () => {
    test.use({ ...desktopAt(WIDE), ...screenUse("en") });

    test("AC2: Tab reaches the bell, Enter opens, Escape closes and returns focus", async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, "en", "open");
      const bell = bellOf(page, "en");
      await page.keyboard.press("Tab");
      for (let presses = 0; presses < 30; presses += 1) {
        if (await bell.evaluate((element) => element === document.activeElement)) break;
        await page.keyboard.press("Tab");
      }
      await expect(bell).toBeFocused();
      await page.keyboard.press("Enter");
      const panel = panelOf(page, "en");
      await expect(panel).toBeVisible();
      await expect(panel).toBeFocused();
      // Into the panel by Tab: Mark all as read, then the rows.
      await page.keyboard.press("Tab");
      await expect(panel.getByRole("button", { name: n.panel.markAll })).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      await expect(bell).toBeFocused();
      await expect(bell).toHaveAttribute("aria-expanded", "false");
      await expect(page).toHaveURL(/\/$/);
    });

    test("a press outside closes it; a row opens its page, sends its read mark and the panel is gone", async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, "en", "open");
      await openPanel(page, "en");
      await page.mouse.click(300, 600);
      await expect(panelOf(page, "en")).toHaveCount(0);
      await expect(page).toHaveURL(/\/$/);
      await openPanel(page, "en");
      const from = await page.evaluate(() => window.__dropMocks!.log.length);
      await panelOf(page, "en").getByRole("listitem").first().getByRole("link").click();
      await page.waitForURL(/\/drop\/live\/\?/);
      await expect(panelOf(page, "en")).toHaveCount(0);
      await expect
        .poll(() =>
          page.evaluate(
            (from) =>
              window
                .__dropMocks!.log.slice(from)
                .filter((e) => e.op === "POST /me/notifications/read").length,
            from,
          ),
        )
        .toBe(1);
    });
  });

  test.describe("at 768", () => {
    test.use({ ...desktopAt(TABLET), ...screenUse("en") });

    test("below 1024 px the bell goes to the page", async ({ page, request }, testInfo) => {
      const scope = scopeFor(testInfo);
      await useLiveScope(page, scope);
      await fakeLive(request, scope).reset();
      await presetLocale(page, "en");
      await page.goto("/");
      await expect(page.locator("header[data-desktop-bar]")).toHaveCount(0);
      const bell = page.getByRole("banner").locator('a[href="/me/notifications/"]');
      await expect(bell).toBeVisible();
      await expect(bell).not.toHaveAttribute("aria-expanded");
      await bell.click();
      await page.waitForURL(/\/me\/notifications\/$/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(n.title);
      await expect(page.getByRole("dialog")).toHaveCount(0);
    });
  });
});

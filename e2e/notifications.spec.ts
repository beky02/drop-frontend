import { expect, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// H3 Notifications (F32a AC 4): every state in en and am at 360×800, each ending in checkScreen(), in a mock build (the
// plan's Screens and states table). The mock is set while every request is held, then released. Live mode's "Coming
// soon" needs the client's B22 gate, which a mock build doesn't run: notifications.test.tsx covers it.

const STATES = ["all", "unread", "empty", "unread-empty", "loading", "error", "offline"] as const;
type State = (typeof STATES)[number];

async function reach(page: Page, locale: Locale, state: State) {
  const copy = MESSAGES[locale].notifications;
  await presetLocale(page, locale);
  if (state === "error" || state === "offline") {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      state === "offline" ? "notifications:NETWORK" : "notifications:FORBIDDEN",
    );
  }
  const held = await holdRequests(page, "");
  await page.goto(
    state === "unread" || state === "unread-empty"
      ? "/me/notifications/?unread=true"
      : "/me/notifications/",
  );
  await held.held();
  if (state === "loading") {
    await expect(page.locator("[aria-busy=true]").first()).toBeVisible();
    return;
  }
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate((state) => {
    const db = window.__dropMocks!.db;
    // The board's alerts line says On; Unread shows the sample's Off.
    if (state === "all") db.me.preferences.newDropAlerts = true;
    if (state === "empty") db.notifications.length = 0;
    if (state === "unread-empty")
      for (const notice of db.notifications) notice.readAt ??= new Date().toISOString();
  }, state);
  await held.release();
  if (state === "offline") {
    await expect(
      page.getByRole("heading", { name: MESSAGES[locale].states.offTitle }),
    ).toBeVisible();
    return;
  }
  if (state === "error") {
    await expect(
      page.getByRole("heading", { name: MESSAGES[locale].common.errorTitle }),
    ).toBeVisible();
    return;
  }
  if (state === "empty") {
    await expect(page.getByRole("heading", { name: copy.emptyTitle })).toBeVisible();
  } else if (state === "unread-empty") {
    await expect(page.getByRole("heading", { name: copy.unreadEmpty })).toBeVisible();
  } else {
    await expect(page.getByRole("list").getByRole("listitem")).toHaveCount(
      state === "unread" ? 2 : 8,
    );
  }
  await expect(page.getByText(copy.onPhone)).toBeVisible();
}

for (const locale of LOCALES) {
  test.describe(`Notifications in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of STATES) {
      test(`notifications-${state}-${locale}`, async ({ page }, testInfo) => {
        await reach(page, locale, state);
        await checkScreen(page, testInfo, { name: `notifications-${state}`, locale });
      });
    }
  });
}

test.describe("Notifications in a real browser", () => {
  test.use(screenUse("en"));
  test("a row's tap marks it read and opens its screen; Mark all read clears the dots and the bell", async ({
    page,
  }) => {
    const copy = MESSAGES.en.notifications;
    await reach(page, "en", "all");
    await page.getByRole("link", { name: /waiting for you/ }).click();
    await expect(page).toHaveURL(/\/claim\/\?code=DR-/);
    await page.goBack();
    await expect(page.getByRole("tab", { name: `${copy.unread} · 1` })).toBeVisible();
    await page.getByRole("button", { name: copy.markAll }).click();
    await expect(page.getByRole("tab", { name: `${copy.unread} · 0` })).toBeVisible();
    const unread = await page.evaluate(
      () => window.__dropMocks!.db.notifications.filter((notice) => notice.readAt === null).length,
    );
    expect(unread).toBe(0);
  });
});

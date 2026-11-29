import { expect, type Page } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// G6, the share sheet (F31b; F31 AC 5), in a mock build: how e2e/share.spec.ts reaches each row of the plan's Screens and
// states for `checkScreen()`. The sample's LG 55" TV (SCHEDULED, ETB 10 to join): the sheet over Detail signed in and
// signed out, after Copy link, and over You're in.

export const SHARE_STATES = ["detail", "signed-out", "copied", "copy-failed", "joined"] as const;
export type ShareState = (typeof SHARE_STATES)[number];

const { lgTv } = FIXTURE_IDS;

/** Outside telebirr: the mock bridge says so before the session asks, so nobody is signed in (no sharer line). */
async function outsideTelebirr(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, "__dropTelebirr", {
      configurable: true,
      set(bridge: { isInTelebirr: () => boolean }) {
        bridge.isInTelebirr = () => false;
        Object.defineProperty(window, "__dropTelebirr", {
          value: bridge,
          writable: true,
          configurable: true,
        });
      },
    });
  });
}

/** The clipboard answers, or refuses (a headless page has no permission of its own): Copy link's own line. */
async function clipboard(page: Page, works: boolean) {
  await page.addInitScript((works) => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: () => (works ? Promise.resolve() : Promise.reject(new Error("denied"))),
      },
    });
  }, works);
}

/** Every photo in the viewport has loaded (they come from the mock worker). */
async function photosLoaded(page: Page) {
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight)
      .every((image) => image.complete && image.naturalWidth > 0),
  );
}

/** The sample drop's code, read from the mock's fixtures in Node (the browser's db has the same). */
async function codeOf(id: string): Promise<string> {
  const { createMockApi } = await import("../packages/api/src/mocks/index");
  return createMockApi().db.drops[id]!.code;
}

export async function reachShareState(page: Page, locale: Locale, state: ShareState) {
  const copy = MESSAGES[locale];
  await presetLocale(page, locale);
  if (state === "signed-out") await outsideTelebirr(page);
  if (state === "copied" || state === "copy-failed") await clipboard(page, state === "copied");
  const code = await codeOf(lgTv);
  const read = state === "joined" ? await holdRequests(page, `/drops/${lgTv}/me`) : null;
  await page.goto(
    state === "joined"
      ? `/drop/joined/?code=${code}&sheet=share`
      : `/drop/?code=${code}&sheet=share`,
  );
  if (read) {
    await read.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate((id) => {
      const db = window.__dropMocks!.db;
      const fee = db.drops[id]!.entryFeeSantim;
      db.myDrops[id] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: fee,
        bidsUsed: 0,
        spentSantim: fee,
      };
    }, lgTv);
    await read.release();
  }
  const sheet = page.getByRole("dialog", { name: copy.share.title });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator("[data-share-preview]")).toBeVisible();
  if (state === "signed-out") await expect(sheet.locator("[data-sharer]")).toHaveCount(0);
  else await expect(sheet.locator("[data-sharer]")).toBeVisible();
  if (state === "copied" || state === "copy-failed") {
    await sheet.getByRole("button", { name: copy.share.copy }).click();
    await expect(sheet.getByRole("status")).toHaveText(
      state === "copied" ? copy.detail.copied : copy.detail.shareFailed,
    );
  }
  await photosLoaded(page);
}

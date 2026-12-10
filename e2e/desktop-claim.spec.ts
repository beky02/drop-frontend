import { devices, type Page } from "@playwright/test";
import { OWN_PHONE } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { SHOWS_OWN_NUMBER, reachClaimState, type ClaimState } from "./claim";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, type Locale } from "./routes";
import { clippedIn, settle } from "./winner-states";

// The claim pages on desktop (F109; the owner's Desktop row 6, from 1024 px) at 1440, 1280 and 1024 px in en and am,
// each ending in checkScreen() at its width: Check your name and phone (the form beside the prize card and What happens
// next), We'll call you (one centred card) and Prize status (the timeline beside the photo switch and the Telegram card).
// At 1440 the other states: the empty form, a telebirr KYC name, delivered with the photo on, G7 (unreachable),
// forfeited, offline, another's drop and loading. The user's own full number only on /claim and /claim/called (rule 9):
// only their states pass `ownPhone`, so a full number on Prize status fails the check (the board draws it in full).

type Screen = { width: number; height: number };
const WIDE: Screen = { width: 1440, height: 900 };
const WIDTHS: Screen[] = [WIDE, { width: 1280, height: 900 }, { width: 1024, height: 800 }];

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

const page$ = (page: Page) => page.locator("[data-desktop-claim]");

/** The desktop page has landed: its mark, the top bar, no bottom bar, one h1 and no phone back bar beside it. */
async function landed(page: Page, locale: Locale, title: string) {
  const copy = MESSAGES[locale];
  await expect(page$(page)).toBeVisible();
  await expect(page.locator("header[data-desktop-bar]")).toBeVisible();
  await expect(page.locator("[data-shell=nav]")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.getByRole("link", { name: copy.common.back })).toHaveCount(0);
}

/** Nothing overflows the window or its box (long Amharic included). */
async function fits(page: Page, screen: Screen) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    screen.width,
  );
  expect(await clippedIn(page, "[data-desktop-claim]")).toEqual([]);
}

async function shot(
  page: Page,
  testInfo: Parameters<typeof checkScreen>[1],
  name: string,
  locale: Locale,
  screen: Screen,
  state: ClaimState,
) {
  await settle(page);
  await checkScreen(page, testInfo, {
    name,
    locale,
    screen,
    fullPage: true,
    ...(SHOWS_OWN_NUMBER(state) ? { ownPhone: OWN_PHONE } : {}),
  });
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`the claim pages on desktop at ${screen.width} in ${locale} (F109)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      test(`desk-claim-confirm-${screen.width}-${locale}`, async ({ page }, testInfo) => {
        await reachClaimState(page, locale, "confirm-filled");
        await landed(page, locale, copy.claimConfirm.title);
        const p = page$(page);
        await expect(p.getByRole("link", { name: copy.claimConfirm.crumb })).toHaveAttribute(
          "href",
          "/me/",
        );
        await expect(p.getByText(copy.claimConfirm.won, { exact: true })).toBeVisible();
        // The won line: the server's bids and spend for this drop (the result's `mine`).
        await expect(p.getByText(/ETB\s15$/)).toBeVisible();
        await expect(p.getByRole("heading", { name: copy.claimConfirm.nextH })).toBeVisible();
        await expect(p.getByRole("link", { name: copy.claimConfirm.later })).toHaveAttribute(
          "href",
          "/me/drops/?tab=finished",
        );
        // The form card and the aside side by side.
        const form = (await p.locator("form").boundingBox())!;
        const aside = (await p.locator("[data-aside]").boundingBox())!;
        expect(Math.round(aside.y)).toBe(Math.round(form.y));
        expect(aside.x).toBeGreaterThan(form.x + form.width);
        const cta = p.getByRole("button", { name: copy.claimConfirm.cta });
        expect((await cta.boundingBox())!.height).toBeGreaterThanOrEqual(48);
        await fits(page, screen);
        await shot(
          page,
          testInfo,
          `desk-claim-confirm-${screen.width}`,
          locale,
          screen,
          "confirm-filled",
        );
      });

      test(`desk-claim-called-${screen.width}-${locale}`, async ({ page }, testInfo) => {
        await reachClaimState(page, locale, "called");
        await landed(page, locale, copy.claimCallBack.title);
        const p = page$(page);
        await expect(
          p.getByRole("list", { name: copy.claimConfirm.nextH }).locator("li"),
        ).toHaveCount(3);
        await expect(p.getByRole("link", { name: copy.claimCallBack.status })).toBeVisible();
        await fits(page, screen);
        await shot(page, testInfo, `desk-claim-called-${screen.width}`, locale, screen, "called");
      });

      test(`desk-claim-status-${screen.width}-${locale}`, async ({ page }, testInfo) => {
        await reachClaimState(page, locale, "status-calling");
        await landed(page, locale, copy.claimStatus.title);
        const p = page$(page);
        await expect(p.locator("ol li")).toHaveCount(4);
        await expect(p.locator('li[aria-current="step"]')).toContainText(copy.claimStatus.c2b);
        await expect(p.getByRole("switch")).toBeVisible();
        // The mock's support chat is an https t.me link: the Telegram card.
        await expect(p.locator("[data-telegram]")).toHaveAttribute("rel", "noopener noreferrer");
        // Rule 9: the masked number only.
        await expect(p).not.toContainText(/912\s?345\s?142/);
        await fits(page, screen);
        await shot(
          page,
          testInfo,
          `desk-claim-status-${screen.width}`,
          locale,
          screen,
          "status-calling",
        );
      });
    });
  }

  test.describe(`the claim pages on desktop, states at 1440 in ${locale} (F109)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    const STATES: { state: ClaimState; title: (c: typeof copy) => string }[] = [
      { state: "confirm-empty", title: (c) => c.claimConfirm.title },
      { state: "confirm-name-error", title: (c) => c.claimConfirm.title },
      { state: "confirm-kyc", title: (c) => c.claimConfirm.title },
      { state: "status-photo-on", title: (c) => c.claimStatus.title },
      { state: "unreachable", title: (c) => c.claimStatus.title },
      { state: "forfeited", title: (c) => c.claimStatus.title },
      { state: "not-yours", title: (c) => c.claimConfirm.title },
      { state: "offline", title: (c) => c.claimConfirm.title },
    ];
    for (const { state, title } of STATES) {
      test(`desk-claim-${state}-1440-${locale}`, async ({ page }, testInfo) => {
        await reachClaimState(page, locale, state);
        await landed(page, locale, title(copy));
        await fits(page, WIDE);
        await shot(page, testInfo, `desk-claim-${state}-1440`, locale, WIDE, state);
      });
    }

    test(`desk-claim-loading-1440-${locale}`, async ({ page }, testInfo) => {
      // Every read held: the desktop skeleton, never the phone's.
      await reachClaimState(page, locale, "loading");
      await expect(page.locator('[data-desktop-skeleton="claim"]')).toBeVisible();
      await expect(page.locator("[data-shell=nav]")).toBeHidden();
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desk-claim-loading-1440", locale, screen: WIDE });
    });
  });
}

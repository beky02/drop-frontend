import type { Page } from "@playwright/test";
// Types only: `window.__dropMocks` (MockControls) and `window.__dropTelebirr` (the mock bridge).
import type {} from "../packages/api/src/mocks/browser";
import type {} from "../apps/miniapp/src/lib/mocks";
// The version `/config` names in the mock world (the app sends `config.consent.currentVersion`, F35).
import { CONSENT_VERSION } from "../packages/api/src/mocks/areas/me/fixtures";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { FIRST_TIME_USER, LOCALES, MESSAGES, ROUTES, presetLocale, titleFor } from "./routes";
import { CONSENT_STATES, reachConsentState, tickAdult } from "./welcome";

// The consent view (F33a; F02c before it) in a mock build (the static project serves one): a first-time user signs in
// through the mock telebirr bridge, lands on /welcome's consent view, accepts and goes on for good; a language chosen
// there is saved after consent and survives reloads.

const home = ROUTES.find((route) => route.path === "/")!;
const wallet = ROUTES.find((route) => route.path === "/me/wallet")!;
const HOME_URL = /:\d+\/$/;
const WELCOME_URL = /\/welcome\/$/;

const log = (page: Page) =>
  page.evaluate(() =>
    window.__dropMocks!.log.map(({ op, status, body, authenticated, idempotencyKey }) => ({
      op,
      status,
      body,
      authenticated,
      idempotencyKey,
    })),
  );

async function accept(page: Page, locale: "am" | "en") {
  const copy = MESSAGES[locale].welcome;
  await tickAdult(page, locale);
  await page.getByRole("button", { name: copy.cta }).click();
}

test.describe("the consent view", () => {
  for (const { who, consentVersion, shows } of [
    { who: "a first-time user reads English", consentVersion: null, shows: "en" },
    { who: "a returning user keeps their Amharic", consentVersion: "2026-01-01", shows: "am" },
  ] as const) {
    test(`with an empty cache and the server on Amharic, ${who}, through consent (ADR-F08)`, async ({
      page,
    }) => {
      await page.addInitScript(
        (user) => window.sessionStorage.setItem("drop.mocks.user.v2", JSON.stringify(user)),
        { consentVersion, preferences: { locale: "am" } },
      );
      await page.goto("/welcome/");
      await page.waitForFunction(() =>
        window.__dropMocks?.log.some((entry) => entry.op === "GET /me" && entry.status === 200),
      );
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES[shows].auth.title);

      await accept(page, shows);
      await expect(page).toHaveURL(HOME_URL);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(home, shows));
      await expect
        .poll(async () =>
          (await log(page))
            .filter((entry) => entry.op === "PATCH /me/preferences")
            .map((entry) => entry.body),
        )
        .toEqual(shows === "en" ? [{ locale: "en" }] : []);
    });
  }

  test("a first-time user signs in with the mock bridge, lands on /welcome, accepts and goes back to the page they opened; a reload stays, /welcome goes to /", async ({
    page,
  }) => {
    await presetLocale(page, "am", FIRST_TIME_USER);
    await page.goto("/me/wallet/");
    await expect(page).toHaveURL(/\/welcome\/\?next=%2Fme%2Fwallet%2F$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.am.auth.title);

    await accept(page, "am");
    await expect(page).toHaveURL(/\/me\/wallet\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(wallet, "am"));

    const consents = (await log(page)).filter((entry) => entry.op === "POST /me/consent");
    expect(consents).toHaveLength(1);
    expect(consents[0]).toMatchObject({
      status: 204,
      authenticated: true,
      body: { version: CONSENT_VERSION, isAdult: true },
    });
    expect(consents[0]!.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(await page.evaluate(() => window.__dropTelebirr?.calls.getAuthCode)).toBe(1);

    await page.reload();
    await expect(page).toHaveURL(/\/me\/wallet\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(wallet, "am"));
    await page.goto("/welcome/");
    await expect(page).toHaveURL(HOME_URL);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(home, "am"));
  });

  test("the language chosen on A1 is saved with PATCH /me/preferences after consent and survives a reload", async ({
    page,
  }) => {
    await presetLocale(page, "am", FIRST_TIME_USER);
    await page.goto("/welcome/");
    await page.waitForFunction(() =>
      window.__dropMocks?.log.some((entry) => entry.op === "GET /me" && entry.status === 200),
    );
    await page.getByRole("radio", { name: "EN" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.auth.title);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    // Before consent the server refuses writes: the choice is local (the mock log lives for one page load, so this
    // is read before the reload).
    expect((await log(page)).filter((entry) => entry.op === "PATCH /me/preferences")).toEqual([]);

    // A reload keeps it: the cache wins over /me while consent is pending (F02b C3).
    await page.reload();
    await expect(page).toHaveURL(WELCOME_URL);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.auth.title);

    await accept(page, "en");
    await expect(page).toHaveURL(HOME_URL);
    await expect
      .poll(async () =>
        (await log(page))
          .filter(
            (entry) => entry.op.startsWith("POST /me/consent") || entry.op.startsWith("PATCH"),
          )
          .map(({ op, status, body }) => ({ op, status, body })),
      )
      .toEqual([
        { op: "POST /me/consent", status: 204, body: { version: CONSENT_VERSION, isAdult: true } },
        { op: "PATCH /me/preferences", status: 200, body: { locale: "en" } },
      ]);

    // The server now says English: a fresh load (cache set back to Amharic) follows /me.
    await page.evaluate(() => window.localStorage.setItem("drop.locale.v2", "am"));
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(home, "en"));
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

// The consent view in every state (unchecked, checked, sending, error) plus offline, in en and am (F20e, F33a).
for (const locale of LOCALES) {
  test.describe(`the consent view in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of CONSENT_STATES) {
      test(`consent-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachConsentState(page, locale, state);
        await checkScreen(page, testInfo, { name: `consent-${state}`, locale });
      });
    }
  });
}

import type { Page } from "@playwright/test";
// Types only: `window.__dropMocks` (MockControls) and `window.__dropTelebirr` (the mock bridge).
import type {} from "../packages/api/src/mocks/browser";
import type {} from "../apps/miniapp/src/lib/mocks";
import { CONSENT_VERSION } from "../apps/miniapp/src/features/welcome/consent-version";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { FIRST_TIME_USER, LOCALES, MESSAGES, ROUTES, presetLocale, titleFor } from "./routes";
import { A1_STATES, reachA1State } from "./welcome";

// F02c in a mock build (the static project serves one): a first-time user signs in through the mock telebirr bridge,
// lands on A1, accepts and lands on Home for good; a language chosen on A1 is saved after consent and survives
// reloads.

const home = ROUTES.find((route) => route.path === "/")!;
const welcome = ROUTES.find((route) => route.path === "/welcome")!;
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
  await page.getByRole("checkbox", { name: copy.adult }).check();
  await page.getByRole("button", { name: copy.cta }).click();
}

test.describe("A1 welcome and consent", () => {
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
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(welcome, shows));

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

  test("a first-time user signs in with the mock bridge, lands on /welcome, accepts and lands on /; a reload and /welcome stay on /", async ({
    page,
  }) => {
    await presetLocale(page, "am", FIRST_TIME_USER);
    await page.goto("/me/wallet/");
    await expect(page).toHaveURL(WELCOME_URL);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(welcome, "am"));

    await accept(page, "am");
    await expect(page).toHaveURL(HOME_URL);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(home, "am"));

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
    await expect(page).toHaveURL(HOME_URL);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(home, "am"));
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
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(welcome, "en"));
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    // Before consent the server refuses writes: the choice is local (the mock log lives for one page load, so this
    // is read before the reload).
    expect((await log(page)).filter((entry) => entry.op === "PATCH /me/preferences")).toEqual([]);

    // A reload keeps it: the cache wins over /me while consent is pending (F02b C3).
    await page.reload();
    await expect(page).toHaveURL(WELCOME_URL);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(welcome, "en"));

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

// A1 in every state the spec lists (unchecked, checked, sending, error) plus offline, in en and am (F20e).
for (const locale of LOCALES) {
  test.describe(`A1 in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of A1_STATES) {
      test(`welcome-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachA1State(page, locale, state);
        await checkScreen(page, testInfo, { name: `welcome-${state}`, locale });
      });
    }
  });
}

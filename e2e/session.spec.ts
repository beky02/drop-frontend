import type { Page } from "@playwright/test";
import { MOCK_BASE_URL } from "../packages/api/src/constants";
// Types only: `window.__dropMocks` (MockControls) and `window.__dropTelebirr` (the mock bridge).
import type {} from "../packages/api/src/mocks/browser";
import type {} from "../apps/miniapp/src/lib/mocks";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, ROUTES, presetLocale, titleFor } from "./routes";
import { SESSION_STORAGE_KEY } from "../apps/miniapp/src/lib/session-keys";

// F02b in a mock build (the static project serves one): inside the mock telebirr (F33a D3) the session signs in
// through its bridge and survives a reload, a first-time user lands on /welcome, and the locale follows /me across
// reloads. Phase 1's signed-out start and Log out: e2e/auth.spec.ts.

const wallet = ROUTES.find((route) => route.path === "/me/wallet")!;

/**
 * The mock API's session requests once the page's session has read /me (LocaleSync asks for it after sign-in): the
 * sign-in and `/me`, not what the page itself reads (the wallet and its history, F34a). ConfigGate's public
 * `GET /config` (F25) runs beside them in any order: `configReads` counts it.
 */
async function logAfterMe(page: Page) {
  await page.waitForFunction(() =>
    window.__dropMocks?.log.some((entry) => entry.op === "GET /me" && entry.status === 200),
  );
  const log = await page.evaluate(() =>
    window.__dropMocks!.log.map(({ op, status, authenticated }) => ({ op, status, authenticated })),
  );
  return log.filter((entry) => entry.op.startsWith("POST /auth/") || entry.op === "GET /me");
}

/** The public reads: sent without the token whatever the session, so the server can share them (B31; F64). */
const PUBLIC_READS = [
  "GET /drops",
  "GET /drops/{dropId}",
  "GET /drops/by-code/{code}",
  "GET /winners",
  "GET /drops/{dropId}/result",
];

/**
 * Everything else the page read (the wallet, its history, the shell's): the user's own, so every one carries the token
 * and none is refused. `logAfterMe` leaves them out, so this keeps a read sent before sign-in from passing (review SEC1).
 * `publicOnly` gives the public reads instead.
 */
async function userReads(page: Page, publicOnly = false) {
  return page.evaluate(
    ({ publicReads, publicOnly }) =>
      window
        .__dropMocks!.log.filter(
          (entry) =>
            entry.op !== "GET /config" &&
            !entry.op.startsWith("POST /auth/") &&
            publicReads.includes(entry.op) === publicOnly,
        )
        .map(({ op, status, authenticated }) => ({ op, status, authenticated })),
    { publicReads: PUBLIC_READS, publicOnly },
  );
}

/** ConfigGate's `GET /config` reads so far: public, so never with a token (F25). */
async function configReads(page: Page) {
  return page.evaluate(() =>
    window
      .__dropMocks!.log.filter((entry) => entry.op === "GET /config")
      .map(({ status, authenticated }) => ({ status, authenticated })),
  );
}

test.describe("session", () => {
  test("signs in with the mock bridge and sends the token; a reload reuses the session without a new code", async ({
    page,
  }) => {
    await page.goto("/me/wallet/");
    expect(await logAfterMe(page)).toEqual([
      { op: "POST /auth/telebirr", status: 200, authenticated: false },
      { op: "GET /me", status: 200, authenticated: true },
    ]);
    expect(await page.evaluate(() => window.__dropTelebirr?.calls.getAuthCode)).toBe(1);
    await expect.poll(() => configReads(page)).toEqual([{ status: 200, authenticated: false }]);
    await expect
      .poll(async () => (await userReads(page)).map((read) => read.op))
      .toEqual(expect.arrayContaining(["GET /wallet", "GET /wallet/ledger"]));
    for (const read of await userReads(page)) {
      expect(read, read.op).toMatchObject({ authenticated: true });
      expect(read.status, read.op).not.toBe(401);
    }
    // The wallet's cheapest open fee reads the drop lists: public, never with the token (B31; F64).
    for (const read of await userReads(page, true)) {
      expect(read, read.op).toMatchObject({ authenticated: false });
    }

    await page.reload();
    expect(await logAfterMe(page)).toEqual([{ op: "GET /me", status: 200, authenticated: true }]);
    expect(await page.evaluate(() => window.__dropTelebirr?.calls.getAuthCode ?? 0)).toBe(0);
  });

  test("inside the mock telebirr, tokens live in one sessionStorage key only: never localStorage, a cookie or the URL (nothing is kept inside telebirr, F63; phase 1's kept token: auth-stay.spec.ts)", async ({
    page,
  }) => {
    await page.goto("/me/wallet/");
    await logAfterMe(page);
    const where = await page.evaluate(
      (key) => ({
        session: JSON.parse(window.sessionStorage.getItem(key) ?? "null"),
        local: JSON.stringify({ ...window.localStorage }),
        localKeys: Object.keys(window.localStorage),
        cookie: document.cookie,
        url: window.location.href,
      }),
      SESSION_STORAGE_KEY,
    );
    expect(where.session).toEqual({
      accessToken: expect.stringMatching(/^mock-access-/),
      refreshToken: expect.stringMatching(/^mock-refresh-/),
      consentRequired: false,
    });
    expect(where.localKeys).toEqual(["drop.locale.v2"]);
    for (const place of [where.local, where.cookie, where.url]) {
      expect(place).not.toMatch(/mock-access|mock-refresh|test-\+251/);
    }
  });

  test("a first-time user lands on /welcome (the consent view); a consented one stays where they opened", async ({
    browser,
  }) => {
    const first = await browser.newPage();
    await first.addInitScript(() =>
      window.sessionStorage.setItem("drop.mocks.user.v2", JSON.stringify({ consentVersion: null })),
    );
    await first.goto("/me/wallet/");
    // The consent view, with the way back to the page they opened (F33a).
    await expect(first).toHaveURL(/\/welcome\/\?next=%2Fme%2Fwallet%2F$/);
    await expect(first.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.auth.title);

    const consented = await browser.newPage();
    await consented.goto("/me/wallet/");
    await logAfterMe(consented);
    await expect(consented).toHaveURL(/\/wallet\/$/);
    await expect(consented.getByRole("heading", { level: 1 })).toHaveText(titleFor(wallet, "en"));
  });

  test("the user's /me locale wins over the cache, and the server's answer survives a reload", async ({
    page,
  }) => {
    // Cached Amharic, but the user's preference on the server is English.
    await page.addInitScript(() => {
      if (window.sessionStorage.getItem("drop.e2e.preset")) return;
      window.sessionStorage.setItem("drop.e2e.preset", "1");
      window.localStorage.setItem("drop.locale.v2", "am");
      window.sessionStorage.setItem(
        "drop.mocks.user.v2",
        JSON.stringify({ preferences: { locale: "en" } }),
      );
    });
    await page.goto("/me/wallet/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(wallet, "en"));
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    // The preference changes on the server (as a PATCH from Settings would); the next load follows it.
    const status = await page.evaluate(
      async ({ base, key }) => {
        const { accessToken } = JSON.parse(window.sessionStorage.getItem(key)!);
        const response = await fetch(`${base}/me/preferences`, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify({ locale: "am" }),
        });
        return response.status;
      },
      { base: MOCK_BASE_URL, key: SESSION_STORAGE_KEY },
    );
    expect(status).toBe(200);

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(wallet, "am"));
    await expect(page.locator("html")).toHaveAttribute("lang", "am");
  });

  test("what the old Amharic default saved never turns Home Amharic, not even for a frame (ADR-F08)", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("drop.locale", "am");
      window.sessionStorage.setItem(
        "drop.mocks.user",
        JSON.stringify({ preferences: { locale: "am" } }),
      );
      const shown = new Set<string>();
      Object.assign(window, { shownLanguages: shown });
      new MutationObserver(() => {
        if (document.documentElement?.lang) shown.add(document.documentElement.lang);
      }).observe(document, { subtree: true, childList: true, attributes: true });
    });
    await page.goto("/");
    await logAfterMe(page);
    // The locale is cached once /me's has been applied.
    await page.waitForFunction(() => window.localStorage.getItem("drop.locale.v2") === "en");
    const shown = await page.evaluate(() => [
      ...(window as unknown as { shownLanguages: Set<string> }).shownLanguages,
    ]);
    expect(shown).toEqual(["en"]);
  });

  test("a failed sign-in shows the error, and Try again signs in with a new code", async ({
    page,
  }) => {
    await presetLocale(page, "en");
    await page.addInitScript(() =>
      window.sessionStorage.setItem(
        "drop.mocks",
        JSON.stringify([["auth:UNAUTHENTICATED", { once: true }]]),
      ),
    );
    await page.goto("/me/wallet/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      MESSAGES.en.session.errorTitle,
    );
    await page.getByRole("button", { name: MESSAGES.en.common.tryAgain }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(wallet, "en"));
    expect(await page.evaluate(() => window.__dropTelebirr?.calls.getAuthCode)).toBe(2);
  });
});

// F02b: a sign-in that fails shows G3's copy offline, the generic error otherwise, with "Try again", in en and am (F20e).
const SIGN_IN_ERRORS = [
  { state: "offline", scenario: "auth:NETWORK" },
  { state: "error", scenario: "auth:UNAUTHENTICATED" },
] as const;
for (const locale of LOCALES) {
  test.describe(`the sign-in error in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const { state, scenario } of SIGN_IN_ERRORS) {
      test(`session-${state}-${locale}`, async ({ page }, testInfo) => {
        const copy = MESSAGES[locale];
        await presetLocale(page, locale);
        await page.addInitScript(
          (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
          scenario,
        );
        await page.goto("/");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
          state === "offline" ? copy.states.offTitle : copy.session.errorTitle,
        );
        await expect(page.getByRole("button", { name: copy.common.tryAgain })).toBeVisible();
        await checkScreen(page, testInfo, { name: `session-${state}`, locale });
      });
    }
  });
}

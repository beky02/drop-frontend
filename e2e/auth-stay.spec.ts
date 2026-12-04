// F63 (the owner, 3 Dec 2026: "Stay signed in"), in a mock build outside telebirr (phase 1): a phone login keeps its
// refresh token on the phone; closing the page and opening a new one in the same browser lands signed in after one
// silent POST /auth/refresh, with no SMS code. Log out ends it; a refused refresh signs out with the token gone.
import type {} from "../packages/api/src/mocks/browser";
import type { BrowserContext, Page } from "@playwright/test";
import { OWN_PHONE } from "../packages/api/src/mocks/fixtures";
import { bridgeIs } from "./auth";
import { expect, test } from "./fixtures";
import { MESSAGES, presetLocale } from "./routes";
import { KEPT_STORAGE_KEY } from "../apps/miniapp/src/lib/session-keys";

const copy = MESSAGES.en;
/** The mock's right code (packages/api/src/mocks/areas/auth: MOCK_OTP_CODE). */
const RIGHT_CODE = "123456";
const KEPT = KEPT_STORAGE_KEY; // the app's own key (F72, F12h review Q3)

/** A page of this browser outside telebirr (phase 1), as a live build runs. */
async function phase1Page(context: BrowserContext) {
  const page = await context.newPage();
  await presetLocale(page, "en");
  await bridgeIs(page, "outside");
  return page;
}
const ops = (page: Page) =>
  page.evaluate(() => window.__dropMocks?.log.map((entry) => `${entry.op} ${entry.status}`) ?? []);
const kept = (page: Page) => page.evaluate((key) => window.localStorage.getItem(key), KEPT);

/** The phone login (A2 → A3) with the sample user's number: signed in on Me. */
async function logIn(page: Page) {
  await page.goto("/me/");
  await expect(page).toHaveURL(/\/welcome\//);
  await page.getByRole("link", { name: copy.auth.phone }).click();
  await page.getByRole("textbox", { name: copy.auth.phLabel }).fill(OWN_PHONE.slice(4));
  await page.getByRole("button", { name: copy.auth.send }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.auth.cdTitle);
  await page.getByRole("textbox").fill(RIGHT_CODE);
  await expect(page).toHaveURL(/\/me\/$/);
}

test.describe("stay signed in between launches (F63)", () => {
  test("a new page in the same browser is signed in after one refresh, with no SMS code", async ({
    context,
  }) => {
    const first = await phase1Page(context);
    await logIn(first);
    const token = JSON.parse((await kept(first))!);
    expect(Object.keys(token).sort()).toEqual(["login", "refreshToken"]);
    await first.close();

    const next = await phase1Page(context);
    await next.goto("/");
    // Home signed in: the wallet chip only a session shows (review S6).
    await expect(next.getByRole("link", { name: /^Wallet/ })).toBeVisible();
    const seen = await ops(next); // this page load's requests (the mock's log starts again with each load)
    expect(seen.filter((op) => op.startsWith("POST /auth/refresh"))).toEqual([
      "POST /auth/refresh 200",
    ]);
    expect(seen.some((op) => op.startsWith("POST /auth/otp"))).toBe(false);
    await next.goto("/me/");
    await expect(next).toHaveURL(/\/me\/$/); // and Me, not Welcome: the session restored from this tab
    await expect(next.getByRole("button", { name: copy.me.logout })).toBeVisible();
    // Rotation: the kept token is the refresh's new one, under the same login.
    const rotated = JSON.parse((await kept(next))!);
    expect(rotated.login).toBe(token.login);
    expect(rotated.refreshToken).not.toBe(token.refreshToken);
  });

  test("Log out: the kept token goes, and a new page is signed out", async ({ context }) => {
    const first = await phase1Page(context);
    await logIn(first);
    await first.getByRole("button", { name: copy.me.logout }).click();
    await expect(first).toHaveURL(/\/welcome\//);
    expect(await kept(first)).toBeNull();
    await first.close();

    const next = await phase1Page(context);
    await next.goto("/me/");
    await expect(next).toHaveURL(/\/welcome\//);
    expect((await ops(next)).some((op) => op.startsWith("POST /auth/refresh"))).toBe(false);
  });

  // F70 (F63 D7): the other open pages of that login sign out at once (the browser's BroadcastChannel), not at their
  // next request; they send no second /auth/logout.
  test("Log out in one page signs the other open page out at once", async ({ context }) => {
    const first = await phase1Page(context);
    await logIn(first);
    const second = await phase1Page(context);
    await second.goto("/me/");
    await expect(second).toHaveURL(/\/me\/$/); // signed in by its launch refresh, the same login
    await expect(second.getByRole("button", { name: copy.me.logout })).toBeVisible();

    const before = await ops(second);
    await first.getByRole("button", { name: copy.me.logout }).click();
    await expect(first).toHaveURL(/\/welcome\//);
    await expect(second).toHaveURL(/\/welcome\//);
    // The channel signed it out, not a request of its own: nothing sent since the click (review Q6), no second log out.
    expect((await ops(second)).slice(before.length)).toEqual([]);
  });

  test("a kept token the server refuses (401): signed out, the token gone, no error screen", async ({
    context,
  }) => {
    const first = await phase1Page(context);
    await logIn(first);
    expect(await kept(first)).not.toBeNull(); // there was a kept token to refuse (review Q5)
    await first.close();

    const next = await phase1Page(context);
    await next.addInitScript(() =>
      window.sessionStorage.setItem("drop.mocks", JSON.stringify(["refresh:UNAUTHENTICATED"])),
    );
    await next.goto("/me/");
    await expect(next).toHaveURL(/\/welcome\//);
    await expect(next.getByRole("heading", { level: 1 })).toHaveText(copy.auth.title);
    expect(await kept(next)).toBeNull();
    const seen = await ops(next);
    expect(seen.filter((op) => op.startsWith("POST /auth/refresh"))).toEqual([
      "POST /auth/refresh 401",
    ]);
    expect(seen.some((op) => op.startsWith("POST /auth/otp"))).toBe(false);
  });
});

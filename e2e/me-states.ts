import { expect, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// Me's states in a mock build (F30a; F104: shared by e2e/me.spec.ts at 360 px and e2e/desktop-me.spec.ts from 1024 px):
// how each is reached for `checkScreen()`. The mock is set while the requests a state needs are held, then released.

export const STATES = [
  "claim",
  // 0.13.26 (F30e): the claim waiting on DROP, named by H6's step, without the badge.
  "claim-calling",
  "outbid",
  "demo-low",
  "find",
  "telebirr",
  "language",
  "loading",
  "error",
  "offline",
  "account",
  "saving",
  "save-failed",
  // F104: safer play on (phase 2): Play safe's My limits and Take a break, scrolled into view.
  "safe",
] as const;
export type State = (typeof STATES)[number];

/** The test's own fake live scope: the outbid drop's lobby, for the smart button's clock. */
export async function liveLobby(page: Page, request: APIRequestContext, testInfo: TestInfo) {
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const fake = fakeLive(request, scope);
  await fake.reset();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: Date.now() - 2_200_000 });
  await fake.reply(FIXTURE_IDS.galaxy, [story.lobby(100, 2200)]);
}

export async function reach(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: State,
) {
  const copy = MESSAGES[locale];
  await liveLobby(page, request, testInfo);
  await presetLocale(page, locale);
  if (state === "account" || state === "saving" || state === "save-failed") {
    if (state === "save-failed") {
      await page.addInitScript(
        (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
        "preferences:NETWORK",
      );
    }
    const saving = state === "saving" ? await holdRequests(page, "/me/preferences") : null;
    await page.goto("/me/");
    const alerts = page.getByRole("switch", { name: copy.me.alerts });
    await alerts.scrollIntoViewIfNeeded();
    await expect(alerts).toBeVisible();
    if (state === "account") return;
    await alerts.click();
    if (saving) {
      await saving.held();
      await expect(alerts).toHaveAttribute("aria-busy", "true");
      return;
    }
    await expect(page.getByText(copy.me.saveFailed)).toBeVisible();
    await expect(alerts).not.toHaveAttribute("aria-busy", "true");
    return;
  }
  if (state === "offline" || state === "error") {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      state === "offline" ? "me:NETWORK" : "me:FORBIDDEN",
    );
  }
  // Telebirr login is a /config flag, read once at boot: hold every request ("" ends every path) until both the flag
  // and the account's verification are set. The demo-low balance likewise: the shell reads the wallet at boot, and
  // within its lifetime Me reads the same answer (F57). The other states need only /me held.
  const held = await holdRequests(
    page,
    state === "telebirr" || state === "demo-low" || state === "safe" ? "" : "/me",
  );
  await page.goto(state === "language" ? "/me/?sheet=language" : "/me/");
  await held.held();
  if (state === "loading") return;
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(
    ({ state, ids }) => {
      const db = window.__dropMocks!.db;
      if (state === "claim-calling") db.claims[ids.won]!.status = "CALLING";
      if (
        !state.startsWith("claim") &&
        state !== "telebirr" &&
        state !== "language" &&
        state !== "safe"
      ) {
        for (const id of Object.keys(db.claims)) delete db.claims[id]; // no prize (Me.pendingClaim is derived, 0.13.26)
      }
      // No live drop to go back to: the phase-1 buttons.
      if (state === "demo-low" || state === "find") delete db.myDrops[ids.galaxy];
      if (state === "demo-low") db.wallet.balanceSantim = 0;
      if (state === "telebirr") {
        db.me.verification = "TELEBIRR_KYC";
        db.config.flags.telebirrLogin = true;
      }
      if (state === "safe") db.config.flags.saferPlay = true;
    },
    { state, ids: FIXTURE_IDS },
  );
  await held.release();
  if (state === "offline") {
    await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
    return;
  }
  if (state === "error") {
    await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
    return;
  }
  if (state === "language") {
    await expect(
      page.getByRole("dialog").getByRole("heading", { name: copy.me.langTitle }),
    ).toBeVisible();
    return;
  }
  const smart = {
    claim: copy.meSmartButton.claim,
    "claim-calling": copy.claimStatus.c2,
    outbid: copy.meSmartButton.outbid,
    "demo-low": copy.meSmartButton.demoLow,
    find: copy.meSmartButton.find,
    telebirr: copy.meSmartButton.claim,
    safe: copy.meSmartButton.claim,
  }[state];
  const button = page.getByRole("link", { name: new RegExp(smart) });
  await expect(button).toBeVisible();
  // Me's one strong button is mint at every step (F104 AC4).
  await expect(button).toHaveClass(/(^|\s)bg-mint(\s|$)/);
  if (state === "safe") {
    const limits = page.getByRole("link", { name: new RegExp(`^${copy.me.limits}`) });
    await limits.scrollIntoViewIfNeeded();
    await expect(limits).toHaveAttribute("href", "/me/limits/");
    await expect(page.getByRole("link", { name: new RegExp(`^${copy.me.break}`) })).toBeVisible();
  }
  if (state === "telebirr") await expect(page.getByText(copy.me.verified)).toBeVisible();
  if (state === "outbid") {
    // The time left from the followed drop's first message.
    await expect(page.locator("[data-smart='outbid']")).toContainText(/\d:\d\d/, {
      timeout: 10_000,
    });
  }
}

/** Every row link on Me goes where the spec's Decided list says (F104 AC6), in either layout under `root`. */
export async function expectMeLinks(
  page: Page,
  locale: Locale,
  root = page.locator("main").first(),
) {
  const copy = MESSAGES[locale];
  const rows: [string, string | RegExp][] = [
    [copy.me.myDrops, "/me/drops/"],
    [copy.me.myWins, "/me/drops/?tab=finished"],
    [copy.me.notif, "/me/notifications/"],
    [copy.me.tx, "/me/transactions/"],
    [copy.me.lang, "/me/?sheet=language"],
    [copy.me.prize, /^\/claim\/\?/],
    [copy.me.how, "/how-it-works/"],
    [copy.me.practice, "/practice/"],
    [copy.me.fair, "/fairness/"],
    [copy.me.help, "/help/"],
  ];
  for (const [name, href] of rows) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    await expect(
      root.getByRole("link", { name: new RegExp(`^${escaped}`) }).first(),
    ).toHaveAttribute("href", href);
  }
  // The balance tile and the Wallet row, both to the wallet.
  await expect(root.locator('a[href="/me/wallet/"]')).toHaveCount(2);
  await expect(root.locator("[data-smart]")).toHaveAttribute("href", /^\/claim\/\?/);
}

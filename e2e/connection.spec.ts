// F43: every way the live room loses its connection, end to end on the fake live server (e2e/fake-live-server.ts),
// and how it catches up. Nothing the room shows while cut off may claim the server's word: no "You're leading", no
// "ended", no running clock (TDD §9, CLAUDE.md rule 2). The other live screens' scenarios are F43b's.
import type { Page } from "@playwright/test";
import { expect, screenUse, test } from "./fixtures";
import { checkScreen } from "./check-screen";
import { LIVE_DROP, openRoom } from "./live-room";
import { codeOf } from "./codes";
import { MESSAGES, type Locale } from "./routes";

/** 2,200 s in: phase 3 "Hot" (index 2), 0:52 on the clock (the stories' room). */
const AT = 2200;
/** 2,750 s in: phase 4 "Final" (index 3). */
const FINAL_AT = 2750;
const LEADING_YOU = {
  isLeader: true,
  bidsUsed: 5,
  spentSantim: 3800,
  nextBidNumber: 6,
  nextFeeSantim: 1500,
} as const;
const OUTBID_YOU = {
  bidsUsed: 5,
  spentSantim: 3800,
  nextBidNumber: 6,
  nextFeeSantim: 1500,
} as const;
const copy = MESSAGES.en;

const bar = (page: Page) => page.locator("button[data-state]");
/** The room's clock panel: dimmed (`data-stale`) while cut off, never a live-looking clock. */
const stale = (page: Page) => page.locator("[data-stale]").first();
const nowS = (startedAtMs: number) => (Date.now() - startedAtMs) / 1000;

/** The room shows it is cut off: the banner, the dimmed clock, the Bid button off; nothing claims the lead. */
async function cutOff(page: Page) {
  await expect(page.getByText(copy.live.offBanner)).toBeVisible({ timeout: 4_000 });
  await expect(bar(page)).toHaveAttribute("data-state", "off");
  await expect(stale(page)).toBeVisible();
  await expect(page.locator('[data-tone="leading"]')).toHaveCount(0);
}

/** Back from the server's fresh snapshot: no banner, the clock live again. */
async function caughtUp(page: Page, timeout = 15_000) {
  await expect(page.getByText(copy.live.offBanner)).toHaveCount(0, { timeout });
  await expect(page.locator("[data-stale]")).toHaveCount(0);
}

test.describe("the live room loses its connection (F43)", () => {
  test("room 1: the socket drops with the room shown — reconnecting within 3 s, the clock frozen and dimmed, Bid off; the bids, leader and phase from the outage come back with the fresh snapshot", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(45_000);
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    await expect(page.locator('[data-phase="HOT"]')).toBeVisible();

    // During the outage: 25 more bids, Meron_19 leads, the drop is in its final phase. The next `sub` gets that.
    const seq = 3437;
    const rows = Array.from(
      { length: 20 },
      (_, i) => story.bid(seq - 19 + i, FINAL_AT - 40 + i * 2).bid,
    );
    await live.reply(LIVE_DROP, [
      story.snapshot(seq, FINAL_AT, { recentBids: rows, leaderHandle: "Meron_19" }),
      story.you(seq, FINAL_AT, OUTBID_YOU),
    ]);
    await live.refuse(5_000); // the reconnects fail for 5 s
    await live.drop();
    await cutOff(page);
    // The room's clock goes on dimmed toward the last deadline it knew (the server's offset), marked stale: never a
    // live-looking clock (scenario 4 relies on it reaching 0:00 while cut off; Home's cards freeze instead, F43b).
    await expect(stale(page)).toHaveClass(/opacity-60/);

    // The fresh snapshot: the outbid user, Meron_19's lead, the final phase, the newest rows.
    await caughtUp(page);
    await expect(bar(page)).toHaveAttribute("data-state", "back");
    await expect(page.locator('[data-tone="outbid"]')).toBeVisible();
    await expect(page.locator('[data-phase="FINAL"]')).toBeVisible();
    await expect(page.getByText("Meron_19").first()).toBeVisible();
    const { subs, violations } = await live.state();
    expect(subs[LIVE_DROP]).toBe(2); // the first sub, then one after the reconnect (F06a L6)
    expect(violations).toEqual([]);
  });

  test("room 2: the device goes offline, then online — reconnecting, then a reconnect at once on `online`, not after the backoff", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(60_000);
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    await live.reply(LIVE_DROP, [
      story.snapshot(3415, nowS(story.startedAtMs) + 12),
      story.you(3415, nowS(story.startedAtMs) + 12, OUTBID_YOU),
    ]);
    await page.context().setOffline(true);
    await cutOff(page);
    // Long enough offline for the backoff to reach its last steps (0.5 → 8 s).
    await page.waitForTimeout(12_000);
    const before = (await live.state()).connections.length;
    const onlineAt = Date.now();
    await page.context().setOffline(false);
    await expect
      .poll(async () => (await live.state()).connections.length, { timeout: 5_000 })
      .toBeGreaterThan(before);
    const { connections } = await live.state();
    // At once on `online` (the client's retryNow), not the 4–8 s the backoff had reached.
    expect(connections.at(-1)!.at - onlineAt).toBeLessThan(2_000);
    await caughtUp(page);
    await expect(bar(page)).toHaveAttribute("data-state", "back");
  });

  for (const locale of ["en", "am"] as Locale[]) {
    test.describe(`room 3 in ${locale}`, () => {
      test.use(screenUse(locale));
      test(`room 3 (${locale}): offline before the first snapshot — the offline screen; Try again while offline is heard (busy); online, the room opens by itself`, async ({
        page,
        request,
      }, testInfo) => {
        test.setTimeout(45_000);
        const c = MESSAGES[locale];
        await openRoom(page, request, testInfo, locale, {
          messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
          before: (live) => live.refuse(6_000),
        });
        // Signed in first (the room asks for a ticket only with a session): offline before that is the sign-in's state.
        await page.waitForFunction(() =>
          window.__dropMocks?.log.some(
            (entry) => entry.op === "POST /live/ticket" && entry.status === 200,
          ),
        );
        await page.context().setOffline(true);
        await expect(page.getByRole("heading", { name: c.states.offTitle })).toBeVisible({
          timeout: 10_000,
        });
        const retry = page.getByRole("button", { name: c.common.tryAgain });
        await retry.click();
        // The tap is heard while offline: the button busy ("Please wait…" to screen readers), no reload.
        await expect(page.locator('main button[aria-busy="true"]')).toBeVisible();
        await checkScreen(page, testInfo, { name: "connection-room-offline-retrying", locale });
        await page.waitForTimeout(6_000); // the outage's refusals end
        await page.context().setOffline(false);
        await expect(bar(page)).toHaveAttribute("data-state", "leading", { timeout: 15_000 });
        await expect(page.getByRole("heading", { name: c.states.offTitle })).toHaveCount(0);
      });
    });
  }

  for (const locale of ["en", "am"] as Locale[]) {
    test.describe(`room 7 in ${locale}`, () => {
      test.use(screenUse(locale));
      test(`room 7 (${locale}): 4409 — the replaced screen, no reconnect by itself; Try again offline is heard (busy), online it reloads into the room`, async ({
        page,
        request,
      }, testInfo) => {
        test.setTimeout(45_000);
        const c = MESSAGES[locale];
        const { live } = await openRoom(page, request, testInfo, locale, {
          messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
        });
        await expect(bar(page)).toHaveAttribute("data-state", "leading");
        await live.drop(4409);
        const retry = page.getByRole("button", { name: c.common.tryAgain });
        await expect(retry).toBeVisible({ timeout: 10_000 });
        const sockets = (await live.state()).connections.length;
        await page.waitForTimeout(8_000); // past every backoff step: still no new socket
        expect((await live.state()).connections.length).toBe(sockets);

        await page.context().setOffline(true);
        await retry.click();
        await expect(page.locator('main button[aria-busy="true"]')).toBeVisible();
        await checkScreen(page, testInfo, { name: "connection-room-replaced-retrying", locale });
        await page.context().setOffline(false);
        await expect(page.locator('main button[aria-busy="true"]')).toHaveCount(0);
        // Online, the user's tap reloads: the room again, on a new socket.
        await page.getByRole("button", { name: c.common.tryAgain }).click();
        await expect(page).toHaveURL(new RegExp(`/drop/live/\\?code=${codeOf(LIVE_DROP)}`));
        await expect(bar(page)).toHaveAttribute("data-state", "leading", { timeout: 15_000 });
        expect((await live.state()).connections.length).toBeGreaterThan(sockets);
      });
    });
  }
});

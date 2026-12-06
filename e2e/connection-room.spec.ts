// F43: every way the live room loses its connection, end to end on the fake live server (e2e/fake-live-server.ts),
// and how it catches up. Nothing the room shows while cut off may claim the server's word: no "You're leading", no
// "ended", no live-looking clock (TDD §9, CLAUDE.md rule 2): it counts on dimmed (stale) toward the last deadline it
// knew, and the fresh snapshot sets it right. The other live screens' scenarios are F43b's.
import type { Page } from "@playwright/test";
import { expect, screenUse, test } from "./fixtures";
import { checkScreen } from "./check-screen";
import { AT, FINAL_AT, LEADING_YOU, LIVE_DROP, alignMock, openRoom } from "./live-room";
import { codeOf } from "./codes";
import { OWN_PHONE } from "../packages/api/src/mocks/fixtures";
import { bridgeIs, codeField, sendCode } from "./auth";
import { SESSION_STORAGE_KEY } from "../apps/miniapp/src/lib/session-keys";
import { MESSAGES, presetLocale, type Locale } from "./routes";

/** The user's state after their 5th bid, outbid since (not live-room.ts's OUTBID_AFTER_5: that one is after the 4th). */
const OUTBID_AFTER_5 = {
  bidsUsed: 5,
  spentSantim: 3800,
  nextBidNumber: 6,
  nextFeeSantim: 1500,
} as const;
/** C5's room: bid 5 next at ETB 10, Meron_19 leading (the mock aligned to it with `alignMock`). */
const C5_YOU = { bidsUsed: 4, spentSantim: 2800, nextBidNumber: 5, nextFeeSantim: 1000 } as const;
const copy = MESSAGES.en;

const bar = (page: Page) => page.locator("button[data-state]");
/** The room's clock panel: dimmed (`data-stale`) while cut off, never a live-looking clock. */
const stale = (page: Page) => page.locator("[data-stale]").first();
/** The room's clock digits (the bar's ClockPanel). */
const digits = (page: Page) => page.locator("[data-digits]").first();
const nowS = (startedAtMs: number) => (Date.now() - startedAtMs) / 1000;
/** A feed row's bid number as the room writes it (`live.seq`, the number grouped: "#3,437"). */
const seqText = (seq: number) => copy.live.seq.replace("{seq}", seq.toLocaleString("en-US"));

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

/** The page hidden or visible as the live client and the room read it (`document.visibilityState`, its event). */
async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((hidden) => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => (hidden ? "hidden" : "visible"),
    });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

test.describe("the live room loses its connection (F43)", () => {
  test("room 1: the socket drops with the room shown — reconnecting within 3 s, the clock dimmed (stale) and counting on, Bid off; the bids, leader and phase from the outage come back with the fresh snapshot", async ({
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
      story.you(seq, FINAL_AT, OUTBID_AFTER_5),
    ]);
    await live.refuse(5_000); // the reconnects fail for 5 s
    await live.drop();
    await cutOff(page);
    // The room's clock counts on, dimmed and marked stale, toward the last deadline it knew (the server's offset): never
    // a live-looking clock. Scenario 4 relies on it reaching 0:00 while cut off; Home's cards freeze instead (F43b).
    const shown = await digits(page).textContent();
    await expect(digits(page)).not.toHaveText(shown!, { timeout: 3_000 });
    await expect(stale(page)).toBeVisible();

    // The fresh snapshot: the outbid user, Meron_19's lead, the final phase, the newest rows.
    await caughtUp(page);
    await expect(bar(page)).toHaveAttribute("data-state", "back");
    await expect(page.locator('[data-tone="outbid"]')).toBeVisible();
    await expect(page.locator('[data-phase="FINAL"]')).toBeVisible();
    // The feed is the fresh snapshot's three newest rows (the outage's), newest first, and nothing else (review S2;
    // F12g QA1: three rows exactly, so none of the rows from before it can be there).
    const feed = page.getByRole("region", { name: copy.live.feedTitle });
    await expect(feed.locator("li")).toHaveCount(3);
    await expect(feed.locator("li")).toContainText([seq, seq - 1, seq - 2].map(seqText));
    // More than 20 bids happened: the room shows the newest, and the full log is REST's (the bid log page).
    await expect(feed.getByRole("link", { name: new RegExp(`^${copy.live.log}`) })).toHaveAttribute(
      "href",
      new RegExp(`/drop/bids/\\?code=${codeOf(LIVE_DROP)}`),
    );
    const { subs, violations } = await live.state();
    expect(subs[LIVE_DROP]).toBe(2); // the first sub, then one after the reconnect (F06a L6)
    expect(violations).toEqual([]);
  });

  test("room 2: cut off with the backoff grown, the device goes offline, then online — a reconnect at once on `online`, not at the backoff's next step", async ({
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
      story.you(3415, nowS(story.startedAtMs) + 12, OUTBID_AFTER_5),
    ]);
    // The backoff first, while online: reconnects refused for 12 s (attempts at about 0.5, 1.5, 3.5 and 7.5 s, + up to
    // 20 %), so the next step is 15.5 s or more after the drop. The client makes no attempt while offline (review L3).
    await live.refuse(12_000);
    const droppedAt = Date.now();
    await live.drop();
    await cutOff(page);
    await page.waitForTimeout(Math.max(0, droppedAt + 12_500 - Date.now()));
    // Then the device drops off the network and comes back: `online` reconnects at once (retryNow), not at the backoff.
    await page.context().setOffline(true);
    await expect(bar(page)).toHaveAttribute("data-state", "off");
    const before = (await live.state()).connections.length;
    const onlineAt = Date.now();
    await page.context().setOffline(false);
    await expect
      .poll(async () => (await live.state()).connections.length, { timeout: 5_000 })
      .toBeGreaterThan(before);
    const { connections } = await live.state();
    expect(connections.at(-1)!.at - onlineAt).toBeLessThan(2_000);
    expect(connections.at(-1)!.at - droppedAt).toBeLessThan(15_000); // before the backoff's next step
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
          before: (live) => live.refuse(12_000), // the outage: no socket opens for 12 s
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
        await page.context().setOffline(false);
        // Online: the room opens by itself once the server takes the socket again (the outage's end, then the backoff).
        await expect(bar(page)).toHaveAttribute("data-state", "leading", { timeout: 25_000 });
        await expect(page.getByRole("heading", { name: c.states.offTitle })).toHaveCount(0);
      });
    });
  }

  for (const locale of ["en", "am"] as Locale[]) {
    test.describe(`room 7 in ${locale}`, () => {
      test.use(screenUse(locale));
      test(`room 7 (${locale}): 4409 — the replaced screen, no reconnect by itself; Try again offline is heard (busy), and back online it reloads into the room`, async ({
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
        await page.waitForTimeout(4_000); // past the first backoff steps: still no new socket (60 s in the unit tests)
        expect((await live.state()).connections.length).toBe(sockets);

        await page.context().setOffline(true);
        await retry.click();
        await expect(page.locator('main button[aria-busy="true"]')).toBeVisible();
        await checkScreen(page, testInfo, { name: "connection-room-replaced-retrying", locale });
        // Back online, the tap the user made is carried out: a reload (a new document), the room on a new socket.
        const reloaded = page.waitForEvent("load", { timeout: 10_000 });
        await page.context().setOffline(false);
        await reloaded;
        await expect(bar(page)).toHaveAttribute("data-state", "leading", { timeout: 15_000 });
        expect((await live.state()).connections.length).toBeGreaterThan(sockets);
      });
    });
  }

  test("room 4a: the drop ends during the outage — the clock reaching 0:00 while cut off is off, never ended; on reconnect, the result", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(60_000);
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      // 12 s left on the clock when the room opens.
      messages: (s) => [
        s.snapshot(3412, AT, { deadlineAt: s.at(AT + 12) }),
        s.you(3412, AT, LEADING_YOU),
      ],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    await live.reply(LIVE_DROP, [
      story.snapshot(3413, AT + 14, { status: "AWARDED", deadlineAt: story.at(AT + 12) }),
    ]);
    await live.refuse(20_000);
    await live.drop();
    await cutOff(page);
    // The clock reaches 0:00 while cut off: still off, and nothing says the drop ended (only the server can).
    await expect(digits(page)).toHaveText("0:00", { timeout: 15_000 });
    await expect(bar(page)).toHaveAttribute("data-state", "off");
    await expect(page.getByText(copy.live.endedStatus)).toHaveCount(0);
    await expect(page.locator('[data-state="ended"]')).toHaveCount(0);
    // The server's word on reconnect: the result.
    await expect(page).toHaveURL(new RegExp(`/drop/result/\\?code=${codeOf(LIVE_DROP)}`), {
      timeout: 20_000,
    });
  });

  test("room 4b: the drop is cancelled during the outage — on reconnect, the result (cancelled), never ended before it", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(45_000);
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    await live.reply(LIVE_DROP, [story.snapshot(3413, AT + 4, { status: "CANCELLED" })]);
    await live.refuse(5_000);
    await live.drop();
    await cutOff(page);
    await expect(page.getByText(copy.live.endedStatus)).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/drop/result/\\?code=${codeOf(LIVE_DROP)}`), {
      timeout: 20_000,
    });
    // The result page's cancelled copy is the result screen's own e2e (e2e/result.ts, the mock's cancelled drop).
  });

  test("room 4c: the drop is paused during the outage — on reconnect, the paused banner and the paused bar", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(45_000);
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    const pausedAtS = nowS(story.startedAtMs) + 2;
    await live.reply(LIVE_DROP, [
      story.snapshot(3413, pausedAtS, { status: "PAUSED", pausedAt: story.at(pausedAtS) }),
      story.you(3413, pausedAtS, LEADING_YOU),
    ]);
    await live.refuse(5_000);
    await live.drop();
    await cutOff(page);
    await expect(bar(page)).toHaveAttribute("data-state", "paused", { timeout: 20_000 });
    await expect(page.getByText(copy.live.pausedStatus)).toBeVisible();
    await expect(page.getByText(copy.live.offBanner)).toHaveCount(0);
  });

  test("room 4d: the drop resumes during the outage — paused before, running again on reconnect", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(45_000);
    const pausedAt = AT - 30;
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [
        s.snapshot(3412, AT, { status: "PAUSED", pausedAt: s.at(pausedAt) }),
        s.you(3412, AT, OUTBID_AFTER_5),
      ],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "paused");
    const now = nowS(story.startedAtMs) + 2;
    await live.reply(LIVE_DROP, [story.snapshot(3413, now), story.you(3413, now, OUTBID_AFTER_5)]);
    await live.refuse(5_000);
    await live.drop();
    await expect(page.getByText(copy.live.offBanner)).toBeVisible({ timeout: 4_000 });
    await expect(bar(page)).toHaveAttribute("data-state", "back", { timeout: 20_000 });
    await expect(page.getByText(copy.live.pausedStatus)).toHaveCount(0);
  });

  test("room 4e: the clock reaches 0:00 while cut off but the drop goes on (a bid in the outage moved the deadline) — on reconnect the room runs again, never ended at any point", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(60_000);
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [
        s.snapshot(3412, AT, { deadlineAt: s.at(AT + 12) }),
        s.you(3412, AT, LEADING_YOU),
      ],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    // Meron_19 bid during the outage: LIVE, a deadline a minute on.
    const later = nowS(story.startedAtMs) + 70;
    await live.reply(LIVE_DROP, [
      story.snapshot(3413, nowS(story.startedAtMs) + 10, { deadlineAt: story.at(later) }),
      story.you(3413, nowS(story.startedAtMs) + 10, OUTBID_AFTER_5),
    ]);
    await live.refuse(20_000);
    await live.drop();
    await cutOff(page);
    // From here on, any "ended" the room commits to the page is recorded, painted or not (review L1).
    await page.evaluate((ended) => {
      const w = window as unknown as { __sawEnded: boolean };
      w.__sawEnded = false;
      new MutationObserver(() => {
        if (
          document.querySelector('button[data-state="ended"]') ||
          (document.querySelector("main")?.textContent ?? "").includes(ended)
        )
          w.__sawEnded = true;
      }).observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
      });
    }, copy.live.endedStatus);
    await expect(digits(page)).toHaveText("0:00", { timeout: 15_000 });
    await expect(bar(page)).toHaveAttribute("data-state", "off");
    // The server's word: the drop goes on. The room runs again, its clock on the new deadline.
    await caughtUp(page, 25_000);
    await expect(bar(page)).toHaveAttribute("data-state", "back");
    await expect(digits(page)).toHaveText(/^0:[2-5]\d$/);
    expect(
      await page.evaluate(() => (window as unknown as { __sawEnded: boolean }).__sawEnded),
    ).toBe(false);
  });

  test("room 5a: a bid whose answer is lost as the socket drops — one resend with the same key, the stored 201, placed; one charge", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(60_000);
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3411, AT), s.you(3411, AT, C5_YOU)],
    });
    await alignMock(page, { bidsUsed: 4 });
    await expect(bar(page)).toHaveAttribute("data-state", "back");
    // The server carries the bid out; its answer never reaches the phone (rule 5), and the socket drops with it.
    await page.evaluate(() => window.__dropMocks!.use("bid:LOST", { once: true }));
    const balance = () => page.evaluate(() => window.__dropMocks!.db.wallet.balanceSantim);
    const before = await balance();
    // The reconnect's state, as the server has it after bid #5: the user's bid leads (review L4).
    const at = nowS(story.startedAtMs) + 4;
    await live.reply(LIVE_DROP, [story.snapshot(3412, at), story.you(3412, at, LEADING_YOU)]);
    await live.refuse(4_000);
    await bar(page).click();
    await live.drop();
    await expect(bar(page)).toHaveAttribute("data-state", /^(sending|checking)$/); // locked while cut off
    // The resend's stored 201: "Bid #5 placed." from the server's bidNumber, never a second bid.
    await expect(
      page.getByText(copy.live.placedTitle.replace("{n}", "5"), { exact: true }),
    ).toBeVisible({
      timeout: 20_000,
    });
    const sent = await page.evaluate(() =>
      window
        .__dropMocks!.log.filter((entry) => entry.op === "POST /drops/{dropId}/bids")
        .map((entry) => ({
          key: entry.idempotencyKey,
          status: entry.status,
          replayed: entry.replayed,
        })),
    );
    // The lost try (carried out, its 201 stored), then its one resend: the same key, the stored 201 replayed.
    expect(sent).toMatchObject([
      { status: 201, replayed: false },
      { status: 201, replayed: true },
    ]);
    expect(new Set(sent.map((entry) => entry.key)).size).toBe(1);
    // One charge: the balance down by bid #5's fee once (the ladder's 1000 santim), and 5 bids used.
    expect(await balance()).toBe(before - 1000);
    expect(
      await page.evaluate((drop) => window.__dropMocks!.db.myDrops[drop]!.bidsUsed, LIVE_DROP),
    ).toBe(5);
    // Back on the socket: the server's state, the user leading with bid #5.
    await expect(bar(page)).toHaveAttribute("data-state", "leading", { timeout: 15_000 });
  });

  test('room 5b: a bid with no answer at all while the socket is down — locked, one resend with the same key, then "We couldn\'t confirm your bid"; nothing charged twice', async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(60_000);
    // Every bid request is held: it never gets an answer (the phone's network is gone).
    await page.addInitScript(() => {
      const send = window.fetch.bind(window);
      const keys: string[] = [];
      (window as unknown as { __bidKeys: string[] }).__bidKeys = keys;
      window.fetch = async (input, init) => {
        const request = new Request(input, init);
        if (!new URL(request.url).pathname.endsWith("/bids") || request.method !== "POST")
          return send(request);
        keys.push(request.headers.get("Idempotency-Key") ?? "");
        return new Promise<Response>((_, reject) =>
          request.signal.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          ),
        );
      };
    });
    const { live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3411, AT), s.you(3411, AT, C5_YOU)],
    });
    await alignMock(page, { bidsUsed: 4 });
    await expect(bar(page)).toHaveAttribute("data-state", "back");
    await live.refuse(30_000);
    await bar(page).click();
    await live.drop();
    await expect(bar(page)).toHaveAttribute("data-state", /^(sending|checking)$/);
    // Locked while it waits: a second tap sends nothing, and nothing claims placed or the lead (review M2).
    await page.waitForTimeout(2_000);
    await bar(page).click({ force: true });
    await expect(page.getByText(copy.live.placedTitle.replace("{n}", "5"))).toHaveCount(0);
    await expect(page.locator('[data-tone="leading"]')).toHaveCount(0);
    // Then the tap's 15 s window ends with no answer.
    await expect(page.getByText(copy.live.unknownTitle)).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText(copy.live.placedTitle.replace("{n}", "5"))).toHaveCount(0);
    const keys = await page.evaluate(
      () => (window as unknown as { __bidKeys: string[] }).__bidKeys,
    );
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    // Nothing reached the server, so nothing was charged.
    expect(
      await page.evaluate((drop) => window.__dropMocks!.db.myDrops[drop]!.bidsUsed, LIVE_DROP),
    ).toBe(4);
  });

  test("room 6a (F76): hidden 40 s (telebirr) — the socket held (the drop is live) and its room unsubscribed after 10 s; back, the same socket's new sub and \"You were outbid while away\" (led when it hid, doesn't now)", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(90_000);
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    const logged = await page.evaluate(() => window.__dropMocks!.log.length);
    await setHidden(page, true);
    // While away: Meron_19 outbid the user.
    const away = nowS(story.startedAtMs) + 20;
    await live.reply(LIVE_DROP, [
      story.snapshot(3413, away),
      story.you(3413, away, OUTBID_AFTER_5),
    ]);
    // Before F76 the client closed it at 30 s; now it is held (5 min while the drop runs), its room unsubscribed.
    await page.waitForTimeout(40_000);
    const held = await live.state();
    expect(held.connections.map((c) => c.state)).toEqual(["open"]);
    expect(held.received.filter((m) => m.type === "unsub")).toEqual([
      { type: "unsub", dropId: LIVE_DROP },
    ]);
    await setHidden(page, false);
    await expect(
      page.getByRole("status").filter({ hasText: copy.live.outbidAway }).first(),
    ).toBeVisible({
      timeout: 15_000,
    });
    await expect(bar(page)).toHaveAttribute("data-state", "back");
    const { connections, subs } = await live.state();
    expect(connections.map((c) => c.state)).toEqual(["open"]);
    expect(subs[LIVE_DROP]).toBe(2);
    const tickets = await page.evaluate(
      (from) =>
        window.__dropMocks!.log.slice(from).filter((e) => e.op === "POST /live/ticket").length,
      logged,
    );
    expect(tickets).toBe(0);
  });

  test('room 6b: hidden under 30 s — the socket stays; back, no new ticket and no "outbid while away" while still leading', async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(45_000);
    const { live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    await setHidden(page, true);
    await page.waitForTimeout(5_000);
    await setHidden(page, false);
    await page.waitForTimeout(2_000);
    const { connections } = await live.state();
    expect(connections).toHaveLength(1);
    expect(connections[0]!.state).toBe("open");
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    await expect(page.getByText(copy.live.outbidAway)).toHaveCount(0);
  });

  test("room 8a: the session expires during a reconnect — the ticket waits for the refresh, then connects", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(45_000);
    const { live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    const logged = await page.evaluate(() => window.__dropMocks!.log.length);
    // The access token expired while cut off: the next ticket is refused once.
    await page.evaluate(() =>
      window.__dropMocks!.use("liveTicket:UNAUTHENTICATED", { once: true }),
    );
    await live.refuse(2_000);
    await live.drop();
    await cutOff(page);
    await caughtUp(page, 20_000);
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    const after = await page.evaluate(
      (from) => window.__dropMocks!.log.slice(from).map((e) => `${e.op} ${e.status}`),
      logged,
    );
    const ticket401 = after.indexOf("POST /live/ticket 401");
    const refreshed = after.indexOf("POST /auth/refresh 200");
    const ticket200 = after.lastIndexOf("POST /live/ticket 200");
    expect(ticket401).toBeGreaterThanOrEqual(0);
    expect(refreshed).toBeGreaterThan(ticket401);
    expect(ticket200).toBeGreaterThan(refreshed);
  });

  test("room 8b: inside telebirr, the session ends during a reconnect (the refresh refused) — it signs in again through telebirr by itself, then the ticket connects", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(45_000);
    const { live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    const logged = await page.evaluate(() => window.__dropMocks!.log.length);
    await page.evaluate(() => {
      window.__dropMocks!.use("liveTicket:UNAUTHENTICATED", { once: true });
      window.__dropMocks!.use("refresh:UNAUTHENTICATED", { once: true });
    });
    await live.refuse(2_000);
    await live.drop();
    // The log, in order: the refused ticket, the refused refresh, a new sign-in through telebirr, then a ticket.
    const steps = [
      "POST /live/ticket 401",
      "POST /auth/refresh 401",
      "POST /auth/telebirr 200",
      "POST /live/ticket 200",
    ];
    const seen = () =>
      page.evaluate(
        ({ from, steps }) => {
          const ops = window.__dropMocks!.log.slice(from).map((e) => `${e.op} ${e.status}`);
          let at = 0;
          return steps.filter((step) => {
            const found = ops.indexOf(step, at);
            if (found < 0) return false;
            at = found + 1;
            return true;
          }).length;
        },
        { from: logged, steps },
      );
    await expect.poll(seen, { timeout: 20_000 }).toBe(steps.length);
    await expect(bar(page)).toHaveAttribute("data-state", "leading", { timeout: 10_000 });
    await expect(page.getByText(copy.live.offBanner)).toHaveCount(0);
  });

  test("room 8c: phone login (phase 1), the session ends during a reconnect — sent to sign in with the way back, no socket meanwhile", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(60_000);
    // Signed in by phone outside telebirr, as a phase-1 user is (no telebirr to sign in again through).
    await presetLocale(page, "en");
    await bridgeIs(page, "outside");
    // The sign-in sheet (F79), the code step drawn before the code is typed (review Q1, F12a's flake).
    await page.goto("/welcome/");
    await sendCode(page, "en", OWN_PHONE.slice(4));
    await codeField(page).fill("123456"); // the sample user's code (e2e/auth.ts)
    // The app's own key (F74, F12i review Q4).
    await page.waitForFunction(
      (key) => window.sessionStorage.getItem(key) !== null,
      SESSION_STORAGE_KEY,
    );
    const { live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    await page.evaluate(() => {
      window.__dropMocks!.use("liveTicket:UNAUTHENTICATED", { once: true });
      window.__dropMocks!.use("refresh:UNAUTHENTICATED", { once: true });
    });
    await live.refuse(2_000);
    await live.drop();
    // The session is over: the room is a protected route, so the sign-in sheet with the way back to it (F79).
    await expect(page).toHaveURL(
      /\/\?sheet=signin&step=start&reason=general&next=%2Fdrop%2Flive%2F/,
      {
        timeout: 20_000,
      },
    );
    const sockets = (await live.state()).connections.length;
    await page.waitForTimeout(3_000);
    expect((await live.state()).connections.length).toBe(sockets);
  });
});

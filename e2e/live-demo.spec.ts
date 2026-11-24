// F06e: the live room's demo panel in a mock build — every room state, event and next-bid answer set from the page,
// with the browser mock in step (AC 1), and the collapsed pill never over the bid button (AC 4). The panel drives the
// fake live server from the page (CORS) in the test's scope.
import { expect, test, type Page } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { DEMO_ROOMS, demoRoom, type DemoRoomName } from "../packages/live/src/testing/index";
import { OPERATIONS } from "../packages/api/src/mocks/operations";
import { LIVE_DROP, chooseDemoRoom, demo, openDemoRoom } from "./live-room";
import { MESSAGES } from "./routes";

const PILL = "Live room demo (mock mode)";
/** The panel's list: every 409 of the bid in the mock's copy of the contract. */
const BID_CODES = OPERATIONS["POST /drops/{dropId}/bids"].errors[409];

const button = (page: Page, state: string) =>
  expect(page.locator(`button[data-state="${state}"]`)).toBeVisible();
const status = (page: Page, value: string) =>
  expect(page.locator(`[data-status="${value}"]`)).toBeVisible();
const toast = (page: Page) => page.locator(".bottom-full[role='status']");

/** What each room shows (en): each differs from the room before it in DEMO_ROOMS, so a stale view can't pass. */
const SHOWS: Record<DemoRoomName, (page: Page) => Promise<void>> = {
  leading: (page) => button(page, "leading"),
  "not-yet": (page) => status(page, "notYet"),
  outbid: (page) => status(page, "outbid"),
  "free-bid": (page) => expect(page.locator("button[data-state]")).toHaveText(/free bid/),
  final: (page) => expect(page.getByText(/^Final · /)).toBeVisible(), // the phase badge
  ended: (page) => button(page, "ended"),
  topup: (page) => button(page, "topup"),
  "topup-final": (page) => expect(page.getByText(MESSAGES.en.live.finalTopupPaused)).toBeVisible(),
  "all-used": (page) => button(page, "allused"),
  daily: (page) => button(page, "daily"),
  monthly: (page) => button(page, "monthly"),
  "near-limit": (page) => expect(page.locator('[data-today="near"]')).toBeVisible(),
  spectator: async (page) => {
    await expect(page.locator('[data-look="live"]')).toBeVisible();
    await expect(page.locator("button[data-state]")).toHaveCount(0);
  },
  paused: (page) => button(page, "paused"),
};

/** The mock's view of the user and the feed (what its next answer depends on). */
const mockState = (page: Page) =>
  page.evaluate((drop) => {
    const db = window.__dropMocks!.db;
    return {
      bidsUsed: db.myDrops[drop]?.bidsUsed ?? null,
      freeTokens: db.me.freeTokens,
      leader: db.leaders[drop] ?? null,
      lastSeq: db.bids[drop]?.at(-1)?.seq ?? null,
      lastHandle: db.bids[drop]?.at(-1)?.handle ?? null,
    };
  }, LIVE_DROP);

/** The mock's log of bids since the last room: status, scenario, key, replayed. */
const bids = (page: Page) =>
  page.evaluate(() =>
    window
      .__dropMocks!.log.filter((entry) => entry.op === "POST /drops/{dropId}/bids")
      .map(({ status, scenario, idempotencyKey, replayed }) => ({
        status,
        scenario,
        key: idempotencyKey,
        replayed,
      })),
  );

/** C1 confirmed already (F06b: once per user and drop), for the tests that aren't about it. */
const skipC1 = (page: Page) =>
  page.addInitScript(
    ({ user, drop }) => window.sessionStorage.setItem(`drop.bid.c1.${user}.${drop}`, "1"),
    { user: FIXTURE_IDS.user, drop: LIVE_DROP },
  );

test("every room state from the panel: the room shows it, the mock agrees (AC 1)", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(120_000);
  const live = await openDemoRoom(page, request, testInfo, "en", "outbid");
  let lastSeq = (await mockState(page)).lastSeq!;
  for (const name of DEMO_ROOMS) {
    await chooseDemoRoom(page, live, name);
    await SHOWS[name](page);
    const room = demoRoom(name, { dropId: LIVE_DROP, nowMs: Date.now() });
    const you = room.messages.find((message) => message.type === "you")!;
    const mock = await mockState(page);
    expect(mock, name).toMatchObject({
      bidsUsed: you.isRegistered ? you.bidsUsed : null,
      freeTokens: you.freeTokens,
    });
    // Each room above the last (the client ignores an older `you`); the next 201 follows it.
    expect(mock.lastSeq!, name).toBeGreaterThan(lastSeq);
    lastSeq = mock.lastSeq!;
  }
});

test("a bid after choosing a state is answered as chosen; accepted brings the server's you (AC 1)", async ({
  page,
  request,
}, testInfo) => {
  const live = await openDemoRoom(page, request, testInfo, "en", "not-yet");
  const bid = page.locator("button[data-state]");

  // not-yet: the first bid in the drop (C1), placed at seq + 1; accepted-first → leading.
  await expect(bid).toHaveText("Bid · ETB 2");
  const notYetSeq = (await mockState(page)).lastSeq!;
  await bid.click();
  await page.waitForTimeout(600); // C1 opened where the button was: a tap inside its latch is a double tap (F06f)
  await page
    .getByRole("dialog", { name: "Before your first bid" })
    .getByRole("button", { name: "Got it, bid ETB 2" })
    .click();
  await expect(toast(page)).toContainText("Bid #1 placed.");
  expect(await mockState(page)).toMatchObject({
    bidsUsed: 1,
    lastSeq: notYetSeq + 1,
    lastHandle: "Selam_42",
  });
  await demo(page, "Accepted (your first bid)");
  await button(page, "leading");

  // outbid: bid 5 at ETB 10, seq + 1; accepted → leading.
  await chooseDemoRoom(page, live, "outbid");
  await expect(bid).toHaveText("Bid back · ETB 10");
  const outbidSeq = (await mockState(page)).lastSeq!;
  await bid.click();
  await expect(toast(page)).toContainText("Bid #5 placed.");
  expect(await mockState(page)).toMatchObject({
    bidsUsed: 5,
    lastSeq: outbidSeq + 1,
    lastHandle: "Selam_42",
  });
  expect(await bids(page)).toEqual([expect.objectContaining({ status: 201, scenario: null })]);
  await demo(page, "Accepted (your bid 5)");
  await button(page, "leading");

  // free-bid: paid with a free bid.
  await chooseDemoRoom(page, live, "free-bid");
  await expect(bid).toHaveText(/free bid/);
  const freeSeq = (await mockState(page)).lastSeq!;
  await bid.click();
  // F06d: asked once per drop; Yes sends the free bid (after the 500 ms in which the ask answers nothing, review L4).
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Yes, use free bids" }).click();
  await expect(toast(page)).toContainText(/free bid/i);
  expect(await mockState(page)).toMatchObject({ freeTokens: 1, lastSeq: freeSeq + 1 });
});

test("every next-bid answer from the panel answers the next tap, once (AC 1)", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(180_000);
  await skipC1(page);
  const live = await openDemoRoom(page, request, testInfo, "en", "outbid");
  const tap = async () => {
    await status(page, "outbid");
    await page.locator('button[data-state="back"]').click();
  };
  const answered = (count: number) =>
    expect.poll(async () => (await bids(page)).length, { timeout: 10_000 }).toBe(count);

  // TOO_LATE, ON_BREAK and EXCLUDED last: the room stays ended, or on G6 for its minute, for the page's life (F06b).
  const LAST: readonly string[] = ["TOO_LATE", "ON_BREAK", "EXCLUDED"];
  for (const code of BID_CODES.filter((c) => !LAST.includes(c))) {
    await chooseDemoRoom(page, live, "outbid");
    await demo(page, code);
    await tap();
    await answered(1);
    expect(await bids(page), code).toEqual([
      expect.objectContaining({ status: 409, scenario: `bid:${code}` }),
    ]);
  }

  await chooseDemoRoom(page, live, "outbid");
  await demo(page, "No answer (twice)");
  await tap();
  await answered(2);
  const unanswered = await bids(page);
  expect(unanswered.map((b) => [b.status, b.scenario])).toEqual([
    ["NETWORK", "bid:NETWORK"],
    ["NETWORK", "bid:NETWORK"],
  ]);
  expect(unanswered[1]!.key).toBe(unanswered[0]!.key); // the one resend, same key

  await chooseDemoRoom(page, live, "outbid");
  await demo(page, "Lost answer");
  await tap();
  await answered(2);
  const lost = await bids(page);
  expect(lost.map((b) => [b.status, b.scenario, b.replayed])).toEqual([
    [201, "bid:LOST", false],
    [201, null, true],
  ]);
  expect(lost[1]!.key).toBe(lost[0]!.key);
  await expect(toast(page)).toContainText("Bid #5 placed.");

  await chooseDemoRoom(page, live, "outbid");
  await demo(page, "Slow (429, 3 s)");
  await tap();
  await answered(1);
  await answered(2); // ~3 s later
  const slow = await bids(page);
  expect(slow.map((b) => [b.status, b.scenario])).toEqual([
    [429, "bid:RATE_LIMITED"],
    [201, null],
  ]);
  expect(slow[1]!.key).toBe(slow[0]!.key);

  // A room clears an armed answer: the next bid is placed.
  await chooseDemoRoom(page, live, "outbid");
  await demo(page, "FEE_CHANGED");
  await chooseDemoRoom(page, live, "outbid");
  await tap();
  await answered(1);
  expect(await bids(page)).toEqual([expect.objectContaining({ status: 201, scenario: null })]);

  // So does another answer, without a room: the mock's real clearScenarios (review Q5).
  await chooseDemoRoom(page, live, "outbid");
  await demo(page, "FEE_CHANGED");
  await demo(page, "Placed (default)");
  await tap();
  await answered(1);
  expect(await bids(page)).toEqual([expect.objectContaining({ status: 201, scenario: null })]);

  for (const code of LAST) {
    await page.reload(); // the last answer is kept for the page's life (F06b Q1)
    await chooseDemoRoom(page, live, "outbid");
    await demo(page, code);
    await tap();
    if (code === "TOO_LATE") await button(page, "ended");
    else
      await expect(
        page.getByRole("heading", {
          // G6 for an exclusion by DROP reads "Your account is paused" (F10a D4).
          name:
            code === "EXCLUDED" ? MESSAGES.en.states.excludedTitle : MESSAGES.en.states.breakTitle,
        }),
      ).toBeVisible();
    expect(await bids(page)).toEqual([
      expect.objectContaining({ status: 409, scenario: `bid:${code}` }),
    ]);
  }
});

test("every event from the panel reaches the room, at the room's seq (AC 1)", async ({
  page,
  request,
}, testInfo) => {
  const live = await openDemoRoom(page, request, testInfo, "en", "outbid");
  await status(page, "outbid");

  const roomSeq = (await mockState(page)).lastSeq!;
  await demo(page, "Someone bids"); // Meron_19 leads, so Abel_77
  await expect(page.getByText("Abel_77").first()).toBeVisible();
  expect(await mockState(page)).toMatchObject({ leader: "Abel_77", lastSeq: roomSeq + 1 });

  await demo(page, "Final phase in 1:00");
  await expect(page.locator('[role="alert"].bg-phase-3')).toBeVisible();

  await demo(page, "Silence (C10)");
  await button(page, "off");
  await status(page, "outbid"); // back on reconnect, as chosen (above the pushed bid)
  await expect(page.getByText("Abel_77")).toHaveCount(0); // the room as chosen, on the page too (review L5)
  expect(await mockState(page)).toMatchObject({ leader: "Meron_19", lastSeq: roomSeq + 2 });

  await demo(page, "Closed");
  await expect(page).toHaveURL(/\/drop\/result\//);

  await page.goto(`/drop/live/?id=${LIVE_DROP}`);
  await chooseDemoRoom(page, live, "outbid");
  await status(page, "outbid");
  await demo(page, "Cancelled");
  await expect(page).toHaveURL(/\/drop\/result\//);
  // Nothing the contract rejects reached the fake server from the page.
  expect((await live.state()).violations).toEqual([]);
});

test("collapsed, the pill never covers the bid button or its toast at 360 × 800 (AC 4)", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(90_000);
  await skipC1(page);
  const live = await openDemoRoom(page, request, testInfo, "en", "outbid");
  const pill = page.getByRole("button", { name: PILL });
  const apart = async (what: string, other: ReturnType<Page["locator"]>) => {
    const [a, b] = [await pill.boundingBox(), await other.boundingBox()];
    expect(a && b, what).toBeTruthy();
    const overlap =
      a!.x < b!.x + b!.width &&
      b!.x < a!.x + a!.width &&
      a!.y < b!.y + b!.height &&
      b!.y < a!.y + a!.height;
    expect(overlap, what).toBe(false);
  };
  expect(page.viewportSize()).toEqual({ width: 360, height: 800 });
  const bid = page.locator("button[data-state]");
  for (const room of ["outbid", "not-yet", "topup", "free-bid", "all-used"] as const) {
    await chooseDemoRoom(page, live, room);
    await SHOWS[room](page);
    await apart(room, bid);
    expect((await pill.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  }
  await chooseDemoRoom(page, live, "outbid");
  await bid.click();
  await expect(toast(page)).toContainText("Bid #5 placed.");
  await apart("the toast", toast(page));
});

// F06g: the simulated drop. A fast drop runs by itself; the user plays it through the mock's own answers.
test("a fast simulated drop end to end: bid, outbid, bid back, the result when it closes (F06g AC 2)", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(240_000); // a fast drop lasts about 1½–2 minutes, decided by its bots
  const live = await openDemoRoom(page, request, testInfo, "en", "outbid");
  await chooseDemoRoom(page, live, "Fast drop (~2 min)");
  const bid = page.locator("button[data-state]");
  const sheet = page.getByRole("dialog");

  // A fresh drop the user joined: no bid yet. The mock's user holds 2 free bids: asked once, then C1.
  await status(page, "notYet");
  await expect(bid).toHaveText("Bid · free bid");
  await bid.click();
  await page.waitForTimeout(600); // the sheet opened where the button was (a tap inside the latch is a double tap)
  await sheet.getByRole("button", { name: "Yes, use free bids" }).click();
  await page.waitForTimeout(600);
  await sheet.getByRole("button", { name: "Got it, use a free bid" }).click();
  await expect(toast(page)).toContainText("Bid #1 placed.");
  await status(page, "leading");

  // A bot answers within the reset (at most 90 % of 20 s), and the user bids back.
  await expect(page.locator('[data-status="outbid"]')).toBeVisible({ timeout: 30_000 });
  await expect(bid).toHaveText("Bid back · free bid");
  await bid.click();
  await expect(toast(page)).toContainText("Bid #2 placed.");

  // The bots fade out in the final phase; at 0:00 the room goes to the result.
  await page.waitForURL(new RegExp(`/drop/result/\\?id=${LIVE_DROP}`), { timeout: 200_000 });
});

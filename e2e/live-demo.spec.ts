// F06e: the live room's demo panel in a mock build — every room state, event and next-bid answer set from the page,
// with the browser mock in step (AC 1), and the collapsed pill never over the bid button (AC 4). The panel drives the
// fake live server from the page (CORS) in the test's scope. On the V2 room since F28a: its markers are the bid button's
// `data-state`, the leader block's `data-tone`, the phase line's `data-phase` and the today line's `data-today`; no
// sheet opens in the room (O38), so a first bid goes on its tap.
import { codeOf } from "./codes";
import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import { DEMO_ROOMS, demoRoom, type DemoRoomName } from "../packages/live/src/testing/index";
import { dropCode } from "../packages/api/src/mocks/areas/drops/fixtures";
import { OPERATIONS } from "../packages/api/src/mocks/operations";
import {
  DEMO_PANEL_STATES,
  DEMO_PILL,
  LIVE_DROP,
  chooseDemoRoom,
  demo,
  demoOn,
  openDemoPanel,
  openDemoRoom,
} from "./live-room";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale } from "./routes";

/** The panel's list: every 409 of the bid in the mock's copy of the contract. */
const BID_CODES = OPERATIONS["POST /drops/{dropId}/bids"].errors[409];

const button = (page: Page, state: string) =>
  expect(page.locator(`button[data-state="${state}"]`)).toBeVisible();
/** The leader block's line for this user: joined (no bid yet), outbid, leading, low… (V2, F28a). */
const tone = (page: Page, value: string) =>
  expect(page.locator(`[data-tone="${value}"]`)).toBeVisible();
/** The bid bar's phase line, by the phase's kind (B26). */
const phase = (page: Page, kind: string) =>
  expect(page.locator(`[data-phase="${kind}"]`)).toBeVisible();
/** A toast in the shell's ToastHost (the kit's, at the top), by its words. */
const toast = (page: Page, text: string) =>
  page.getByRole("status").locator("[data-tone]").filter({ hasText: text });

/**
 * What each room shows (en), safer play on: each differs from the room before it in ROOM_ORDER, so a stale view can't
 * pass. Top-ups stay off (phase 1): a balance under the next fee is the disabled demo button (F28a D8).
 */
const SHOWS: Record<DemoRoomName, (page: Page) => Promise<void>> = {
  leading: (page) => button(page, "leading"),
  "not-yet": async (page) => {
    await tone(page, "joined");
    await button(page, "ready");
  },
  outbid: (page) => tone(page, "outbid"),
  final: (page) => phase(page, "FINAL"),
  ended: (page) => button(page, "ended"),
  topup: async (page) => {
    await button(page, "demoLow");
    await tone(page, "low");
  },
  "topup-final": async (page) => {
    await button(page, "demoLow");
    await phase(page, "FINAL");
  },
  "all-used": (page) => button(page, "allused"),
  daily: (page) => button(page, "daily"),
  monthly: (page) => button(page, "monthly"),
  "near-limit": async (page) => {
    await expect(page.locator('[data-today="near"]')).toBeVisible();
    await button(page, "back");
  },
  // Not paid (0.13.0, B21): never the room — the live join sheet (rule 11, F28a AC2).
  lobby: async (page) => {
    await expect(page).toHaveURL(/\/drop\/\?(code|id)=[^&]+&sheet=join/);
    await expect(
      page.getByRole("dialog", { name: MESSAGES.en.join.sheet.liveTitle }),
    ).toBeVisible();
    await expect(page.locator("button[data-state]")).toHaveCount(0);
  },
  paused: (page) => button(page, "paused"),
};

/** DEMO_ROOMS with the lobby last: it leaves the room for the join sheet, where the room's panel isn't. */
const ROOM_ORDER = [...DEMO_ROOMS.filter((name) => name !== "lobby"), "lobby"] as const;

/**
 * Safer play on for the page's life (`flags.saferPlay`, hidden in phase 1; the room's code stays): every `/config`
 * answer says so. The page's fetch, not the mock's state: the panel resets the mock on each room, and `/config` is read
 * again a minute later.
 */
const saferPlayOn = (page: Page) =>
  page.addInitScript(() => {
    const send = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const request = new Request(input, init);
      const response = await send(request);
      if (!new URL(request.url).pathname.endsWith("/config") || !response.ok) return response;
      const config = (await response.json()) as { flags: Record<string, boolean> };
      config.flags.saferPlay = true;
      return new Response(JSON.stringify(config), {
        status: response.status,
        headers: response.headers,
      });
    };
  });

/** The mock's view of the user and the feed (what its next answer depends on). */
const mockState = (page: Page) =>
  page.evaluate((drop) => {
    const db = window.__dropMocks!.db;
    return {
      bidsUsed: db.myDrops[drop]?.bidsUsed ?? null,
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

test("every room state from the panel: the room shows it, the mock agrees (AC 1)", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(120_000);
  await saferPlayOn(page);
  const live = await openDemoRoom(page, request, testInfo, "en", "outbid");
  let lastSeq = (await mockState(page)).lastSeq!;
  for (const name of ROOM_ORDER) {
    await chooseDemoRoom(page, live, name);
    await SHOWS[name](page);
    const room = demoRoom(name, { dropId: LIVE_DROP, nowMs: Date.now() });
    const you = room.messages.find((message) => message.type === "you");
    const mock = await mockState(page);
    // The lobby (0.13.0) has no `you`: the user isn't in the drop, and the mock's feed is the last room's.
    expect(mock, name).toMatchObject({ bidsUsed: you?.isRegistered ? you.bidsUsed : null });
    if (!you) continue;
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

  // not-yet: the first bid in the drop, placed at seq + 1 on its tap (no sheet in the room, O38); accepted-first →
  // leading.
  await expect(bid).toHaveText("Bid · ETB 2");
  const notYetSeq = (await mockState(page)).lastSeq!;
  await bid.click();
  await expect(toast(page, "Bid #1 placed.")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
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
  await expect(toast(page, "Bid #5 placed.")).toBeVisible();
  expect(await mockState(page)).toMatchObject({
    bidsUsed: 5,
    lastSeq: outbidSeq + 1,
    lastHandle: "Selam_42",
  });
  expect(await bids(page)).toEqual([expect.objectContaining({ status: 201, scenario: null })]);
  await demo(page, "Accepted (your bid 5)");
  await button(page, "leading");
});

test("every next-bid answer from the panel answers the next tap, once (AC 1)", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(180_000);
  const live = await openDemoRoom(page, request, testInfo, "en", "outbid");
  const tap = async () => {
    await tone(page, "outbid");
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
  await expect(toast(page, "Bid #5 placed.")).toBeVisible();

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
  await tone(page, "outbid");

  const roomSeq = (await mockState(page)).lastSeq!;
  await demo(page, "Someone bids"); // Meron_19 leads, so Abel_77
  await expect(page.getByText("Abel_77").first()).toBeVisible();
  expect(await mockState(page)).toMatchObject({ leader: "Abel_77", lastSeq: roomSeq + 1 });

  await demo(page, "Final phase in 1:00");
  // The `phase.soon` banner, in the room's live region (live.phaseBanner, F28a D4).
  await expect(page.getByRole("status").getByText(/^Final phase in \d:\d\d\. /)).toBeVisible();

  await demo(page, "Silence (C10)");
  await button(page, "off");
  await tone(page, "outbid"); // back on reconnect, as chosen (above the pushed bid)
  await expect(page.getByText("Abel_77")).toHaveCount(0); // the room as chosen, on the page too (review L5)
  expect(await mockState(page)).toMatchObject({ leader: "Meron_19", lastSeq: roomSeq + 2 });

  await demo(page, "Closed");
  await expect(page).toHaveURL(/\/drop\/result\//);

  await page.goto(`/drop/live/?code=${codeOf(LIVE_DROP)}`);
  await chooseDemoRoom(page, live, "outbid");
  await tone(page, "outbid");
  await demo(page, "Cancelled");
  await expect(page).toHaveURL(/\/drop\/result\//);
  // Nothing the contract rejects reached the fake server from the page.
  expect((await live.state()).violations).toEqual([]);
});

test("collapsed, the tab never covers the bid button, its toast or the leader row at 360 × 800 (F06e AC 4, F06h)", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(90_000);
  const live = await openDemoRoom(page, request, testInfo, "en", "outbid");
  const pill = page.getByRole("button", { name: DEMO_PILL });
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
  for (const room of ["outbid", "not-yet", "topup", "all-used"] as const) {
    await chooseDemoRoom(page, live, room);
    await SHOWS[room](page);
    await apart(room, bid);
    // F06h: never over the leader, their bid count and the user's line (V2's leader block, F28a).
    await apart(`${room}: the leader block`, page.getByRole("region", { name: "Leading now" }));
    expect((await pill.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  }
  await chooseDemoRoom(page, live, "outbid");
  await bid.click();
  await expect(toast(page, "Bid #5 placed.")).toBeVisible();
  await apart("the toast", toast(page, "Bid #5 placed."));
});

// F28b AC2: the V2 states a tester needs by hand, from the panel — Last call (0:10, red), "Still checking your bid…"
// (a 429 held past the ceiling + 1 s, then the same key's 201), and phase 1's low (the topup room, top-ups off).
test("the V2 states from the panel: Last call, Still checking, phase-1 low (F28b AC2)", async ({
  page,
  request,
}, testInfo) => {
  const live = await openDemoRoom(page, request, testInfo, "en", "last-call");
  await phase(page, "LAST");
  await expect(page.locator('[data-panel="final"]')).toBeVisible(); // the red clock

  await chooseDemoRoom(page, live, "outbid");
  await demo(page, "Still checking (429, 6 s)");
  await page.locator('button[data-state="back"]').click();
  await expect(page.locator('button[data-state="checking"]')).toBeVisible({ timeout: 8_000 });
  await expect(toast(page, "Bid #5 placed.")).toBeVisible({ timeout: 10_000 });
  const sent = await bids(page);
  expect(sent.map((b) => b.status)).toEqual([429, 201]);
  expect(sent[1]!.key).toBe(sent[0]!.key); // the one resend, the same key

  await chooseDemoRoom(page, live, "topup");
  await button(page, "demoLow");
  await tone(page, "low");
});

// F06h: the connected demo drop. "Run a drop" from Home's panel schedules the Galaxy A17; the user finds it under
// Upcoming, joins it, waits, plays it against the bots (paid from the mock's balance) and reads its result, with the
// browser mock and the fake live server agreeing at every step. A fast drop: about 45 s to the start, 1½–2 min live.
test("the demo journey: Home → join → waiting room → live → result → Home (F06h AC 1–4)", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(300_000);
  // The bots' randomness fixed (review Q1): bots answer after 27 % of the reset and give up at their first answer in
  // the last phase (LAST since F25b), so the user who bids there wins — D1 and its Claim, every run.
  await page.addInitScript(() => window.sessionStorage.setItem("drop.mocks.sim.random", "0.1"));
  const live = await openHome(page, request, testInfo);
  await demo(page, "Fast drop (~2 min)");

  // Home's Starting soon (V3, F77) → Detail with the join sheet open (V2, F27b): the entry fee from the mock's balance.
  await galaxyCard(page, "soon").getByRole("link", { name: "Join · ETB 10" }).click();
  await expect(page).toHaveURL(new RegExp(`/drop/\\?(id=${LIVE_DROP}|code=DR-)`));
  const join = page.getByRole("dialog", { name: "Join this drop" });
  await join.getByRole("button", { name: "Pay ETB 10 & join" }).click();
  // C4 You're in (F27c) → the waiting room, in the same page load (a reload resets the mock).
  await expect(page.getByRole("heading", { level: 1, name: "You're in!" })).toBeVisible();
  await page.getByRole("link", { name: "Go to waiting room" }).click();

  // C5 counts down to the start; Get ready shows the balance after the fee (ETB 85 − 10) in "covers N of M" (F29b).
  await expect(page).toHaveURL(new RegExp(`/drop/wait/\\?code=${codeOf(LIVE_DROP)}`));
  await expect(page.getByRole("heading", { level: 1, name: "Waiting room" })).toBeVisible();
  await expect(page.locator("[data-get-ready]")).toContainText(/ETB\s75(?!\d)/); // Get ready's cover line
  expect(await walletSantim(page)).toBe(7500);

  // At the start the waiting room's own move takes the user into the room: no bid yet, the first one on its tap (no
  // sheet in the room, O38).
  // By the drop's code (F29b D2a: the waiting room's ways out).
  await page.waitForURL(/\/drop\/live\/\?code=DR-[0-9A-Z]{5}$/, { timeout: 60_000 });
  const bid = page.locator("button[data-state]");
  await tone(page, "joined");
  await expect(bid).toHaveText("Bid · ETB 2");
  await bid.click();
  await expect(toast(page, "Bid #1 placed.")).toBeVisible();
  // A bot answers within the reset (27 % of 20 s); the user bids back at bid 2's fee.
  await expect(page.locator('[data-tone="outbid"]')).toBeVisible({ timeout: 30_000 });
  await expect(bid).toHaveText("Bid back · ETB 3");
  await bid.click();
  await expect(toast(page, "Bid #2 placed.")).toBeVisible();

  // The last phase, "Last call" (LAST, 95 s in; F25b's five phases): the user bids back until no bot answers (a bot
  // timer armed before it may answer once).
  await expect(page.locator('[data-phase="LAST"]')).toBeVisible({ timeout: 120_000 });
  let bids = 2;
  while (bids < 5) {
    await expect(bid).toHaveText(/^Bid back · ETB\s\d+$/);
    await bid.click();
    bids += 1;
    await expect(toast(page, `Bid #${bids} placed.`)).toBeVisible();
    await page.waitForTimeout(3_000); // longer than that bot timer (27 % of the 10 s reset)
    if (page.url().includes("/drop/result/")) break;
    if (await page.locator('[data-tone="leading"]').isVisible()) break;
  }

  // At 0:00 the room goes to this drop's result: D1, its Claim opening E1 for this drop — never "not in yet".
  await page.waitForURL(RESULT_URL, { timeout: 30_000 });
  // What the user paid, from the ladder (ETB 2, 3, 5, 8, 10), not from the mock's own figures (money review M2).
  const spent = 1000 + [200, 300, 500, 800, 1000].slice(0, bids).reduce((sum, fee) => sum + fee, 0);
  const result = await page.evaluate((drop) => window.__dropMocks!.db.results[drop]!, LIVE_DROP);
  expect(result).toMatchObject({
    dropId: LIVE_DROP,
    status: "AWARDED",
    winnerHandle: "Selam_42",
    mine: { won: true, bidsUsed: bids, spentSantim: spent },
  });
  await expect(page.getByRole("heading", { name: "You won the Galaxy A17!" })).toBeVisible();
  await expect(page.getByText("The result isn't in yet")).toHaveCount(0);
  await page.waitForTimeout(3_000); // no bounce back to the room
  await expect(page).toHaveURL(RESULT_URL);
  await page.getByRole("link", { name: "Claim my prize" }).click();
  await expect(page).toHaveURL(new RegExp(`/claim/\\?code=${codeOf(LIVE_DROP)}`));
  // H4 (F32b): the claim on the kit.
  await expect(page.getByRole("heading", { name: "Check your name and phone" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "You won the Galaxy A17!" })).toBeVisible();

  // Every charge once, each with its own key (money review M4): the join and each bid, none replayed.
  const charges = await page.evaluate(() =>
    window
      .__dropMocks!.log.filter(
        (entry) =>
          entry.op === "POST /drops/{dropId}/registrations" ||
          entry.op === "POST /drops/{dropId}/bids",
      )
      .map(({ op, status, idempotencyKey, replayed }) => ({
        op,
        status,
        idempotencyKey,
        replayed,
      })),
  );
  expect(charges.map(({ op, status, replayed }) => [op, status, replayed])).toEqual([
    ["POST /drops/{dropId}/registrations", 201, false],
    ...Array.from({ length: bids }, () => ["POST /drops/{dropId}/bids", 201, false]),
  ]);
  const keys = charges.map((charge) => charge.idempotencyKey);
  expect(new Set(keys).size).toBe(keys.length);
  for (const key of keys) {
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  }

  // Back to Home, in-app: no longer live or starting soon, first under Recent winners; the balance is ETB 85 less
  // what the user paid. The V2 result's Back goes to My drops (F29a: the board's V2MyDropsFinished, F30b's screen), so
  // the phone's back takes the user home through this journey's own history (Home → Detail → You're in → the result),
  // with no reload: the mock keeps the drop's state.
  await expect(page.getByRole("link", { name: "Back" })).toHaveAttribute("href", /\/me\/drops\/?$/);
  for (let step = 0; step < 6 && new URL(page.url()).pathname !== "/"; step += 1) {
    await page.goBack();
  }
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeAttached();
  // The AppHeader's WalletChip (F24b: V1 Home's own balance chip is gone).
  await expect(
    page
      .getByRole("banner")
      .getByRole("link", { name: new RegExp(`^${MESSAGES.en.common.nav.wallet} ETB`) }),
  ).toContainText(new RegExp(`ETB\\s${(8500 - spent) / 100}(?!\\d)`));
  expect(await walletSantim(page)).toBe(8500 - spent);
  await expect(galaxyCard(page, "live")).toHaveCount(0);
  await expect(galaxyCard(page, "soon")).toHaveCount(0);
  const winners = page.getByRole("region", { name: "They tapped last" });
  await expect(winners.getByRole("listitem").first()).toContainText("Galaxy A17");
  await winners.getByRole("listitem").first().getByRole("link").click();
  await expect(page).toHaveURL(WINNER_URL); // F103: everyone's Winner page
  await expect(page.getByText("The result isn't in yet")).toHaveCount(0);
  expect((await live.state()).violations).toEqual([]);
});

test("a reload mid-drop and a fresh fake live server: the room shows the drop, never a skeleton or a loop; Home's panel runs a new drop (F06h AC 5)", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(150_000);
  const fake = await openHome(page, request, testInfo);
  await demo(page, "Fast drop (~2 min)");
  // Not joined this time: live once it starts (Home's lists follow the start), the card is the lobby view — the clock
  // and the players, never a bot's handle (0.13.0, B21; design-spec §2.7): no way into the room without paying (rule 11).
  // The demo reschedules the drop (Starting soon) before it goes live (~2 min): wait for it there, then live.
  await expect(galaxyCard(page, "soon")).toBeVisible({ timeout: 30_000 });
  const lobby = galaxyCard(page, "live");
  await expect(lobby).toBeVisible({ timeout: 150_000 });
  // V3's live card (F77): the lobby's clock and "N bidding", no bid count.
  await expect(lobby.locator("[data-digits]")).toHaveText(/^\d+:\d\d$/, { timeout: 60_000 });
  await expect(lobby).toContainText(/[1-9][\d,]* bidding/);
  // No bot's handle on the card (Recent winners may name a past winner: that's a finished drop's public record).
  await expect(lobby.getByText(/(Meron_19|Abel_77|Hana_8)/)).toHaveCount(0);
  // The room by its link (a reload there below resets the mock to its fixture anyway).
  await page.goto(`/drop/live/?code=${codeOf(LIVE_DROP)}`);

  // A reload mid-drop: the mock is back to its fixture, and so is the fake server (the tab's alignment).
  const roomShowsTheFixture = async () => {
    // The room's live clock: its digits, not dimmed (never the skeleton or "Reconnecting…").
    await expect(page.locator("[data-digits]").first()).toBeVisible();
    await expect(page.locator("[data-stale]")).toHaveCount(0);
    // The fixture's room (Meron_19 leading after 312 bids), not the simulated drop's last reply (a few bids).
    await expect(page.getByRole("region", { name: "Leading now" })).toContainText("Meron_19");
    await expect(page.getByText("312", { exact: true })).toBeVisible();
    expect(
      await page.evaluate((drop) => window.__dropMocks!.db.drops[drop]!.status, LIVE_DROP),
    ).toBe("LIVE");
    await page.waitForTimeout(3_000);
    await expect(page).toHaveURL(new RegExp(`/drop/live/\\?code=${codeOf(LIVE_DROP)}`)); // no bounce
  };
  await page.reload();
  await roomShowsTheFixture();
  // A fresh fake live server (nothing held for the scope): the same.
  await fake.reset();
  await page.reload();
  await roomShowsTheFixture();

  // Home's panel starts a new drop.
  await page.goto("/");
  await demo(page, "Fast drop (~2 min)");
  await expect(galaxyCard(page, "soon").getByRole("link", { name: "Join · ETB 10" })).toBeVisible();
  expect((await fake.state()).violations).toEqual([]);
});

/** This drop's result, by its id or its own code (the V2 room links by code when the drop has one, F23b). */
const RESULT_URL = new RegExp(`/drop/result/\\?(id=${LIVE_DROP}|code=${dropCode(LIVE_DROP)})(&|$)`);
/** The drop's public Winner page (F103), where Home's winner card goes. */
const WINNER_URL = new RegExp(`/winner/\\?code=${dropCode(LIVE_DROP)}(&|$)`);

/** Home with the demo panel, in the test's own fake live scope (fresh). */
async function openHome(page: Page, request: APIRequestContext, testInfo: TestInfo) {
  await presetLocale(page, "en");
  await demoOn(page);
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const fake = fakeLive(request, scope);
  await fake.reset();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeAttached();
  return fake;
}

/**
 * The Galaxy A17's card under Home's Starting soon, live or upcoming (V3, F77: one list, live first; not its row under
 * the winners).
 */
const galaxyCard = (page: Page, state: "live" | "soon") =>
  page
    .getByRole("region", { name: /^Starting soon/ })
    .locator(state === "live" ? '[data-card^="live"]' : '[data-card^="upcoming"]')
    .filter({ has: page.getByRole("link", { name: /Galaxy A17/ }) });

const walletSantim = (page: Page) =>
  page.evaluate(() => window.__dropMocks!.db.wallet.balanceSantim);

// F28b: the V2 demo states' screens, en and am (the panel itself is English only).
for (const locale of LOCALES) {
  test.describe(`the room's V2 demo states in ${locale}`, () => {
    test.use(screenUse(locale));
    test(`live-demo-last-call-${locale}`, async ({ page, request }, testInfo) => {
      await openDemoRoom(page, request, testInfo, locale, "last-call");
      await phase(page, "LAST");
      await checkScreen(page, testInfo, { name: "live-demo-last-call", locale });
    });
    test(`live-demo-checking-${locale}`, async ({ page, request }, testInfo) => {
      const live = await openDemoRoom(page, request, testInfo, locale, "outbid");
      await chooseDemoRoom(page, live, "outbid");
      await demo(page, "Still checking (429, 6 s)");
      await page.locator('button[data-state="back"]').click();
      await expect(page.locator('button[data-state="checking"]')).toBeVisible({ timeout: 8_000 });
      await checkScreen(page, testInfo, { name: "live-demo-checking", locale });
    });
  });
}

// F06e: the room's demo panel over C5 outbid, collapsed and open, in en and am (F20e). The panel is English only.
for (const locale of LOCALES) {
  test.describe(`the room's demo panel in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of DEMO_PANEL_STATES) {
      test(`live-demo-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await openDemoRoom(page, request, testInfo, locale, "outbid");
        await expect(page.locator('[data-tone="outbid"]')).toBeVisible();
        if (state === "open") await openDemoPanel(page);
        await checkScreen(page, testInfo, { name: `live-demo-${state}`, locale });
      });
    }
  });
}

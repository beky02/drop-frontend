// F06e: the live room's demo panel in a mock build — every room state, event and next-bid answer set from the page,
// with the browser mock in step (AC 1), and the collapsed pill never over the bid button (AC 4). The panel drives the
// fake live server from the page (CORS) in the test's scope.
import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { DEMO_ROOMS, demoRoom, type DemoRoomName } from "../packages/live/src/testing/index";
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
const status = (page: Page, value: string) =>
  expect(page.locator(`[data-status="${value}"]`)).toBeVisible();
const toast = (page: Page) => page.locator(".bottom-full[role='status']");

/** What each room shows (en): each differs from the room before it in DEMO_ROOMS, so a stale view can't pass. */
const SHOWS: Record<DemoRoomName, (page: Page) => Promise<void>> = {
  leading: (page) => button(page, "leading"),
  "not-yet": (page) => status(page, "notYet"),
  outbid: (page) => status(page, "outbid"),
  final: (page) => expect(page.getByText(/^Final · /)).toBeVisible(), // the phase badge
  ended: (page) => button(page, "ended"),
  topup: (page) => button(page, "topup"),
  "topup-final": (page) => expect(page.getByText(MESSAGES.en.live.finalTopupPaused)).toBeVisible(),
  "all-used": (page) => button(page, "allused"),
  daily: (page) => button(page, "daily"),
  monthly: (page) => button(page, "monthly"),
  "near-limit": (page) => expect(page.locator('[data-today="near"]')).toBeVisible(),
  lobby: async (page) => {
    await expect(page.locator("[data-lobby]")).toBeVisible();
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

test("collapsed, the tab never covers the bid button, its toast or the leader row at 360 × 800 (F06e AC 4, F06h)", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(90_000);
  await skipC1(page);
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
    // F06h: no longer over the leader row and its bid count (LeaderRow: the label's grandparent).
    await apart(`${room}: the leader row`, page.getByText("Leading now").locator("xpath=../.."));
    expect((await pill.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  }
  await chooseDemoRoom(page, live, "outbid");
  await bid.click();
  await expect(toast(page)).toContainText("Bid #5 placed.");
  await apart("the toast", toast(page));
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
  // the final phase, so the user who bids there wins — D1 and its Claim, every run.
  await page.addInitScript(() => window.sessionStorage.setItem("drop.mocks.sim.random", "0.1"));
  const live = await openHome(page, request, testInfo);
  await demo(page, "Fast drop (~2 min)");

  // Home's Starting soon (V2, F26a) → A3 → A4: the entry fee from the mock's balance.
  await galaxyCard(page, "soon").getByRole("link", { name: "Join · ETB 10" }).click();
  await expect(page).toHaveURL(new RegExp(`/drop/\\?(id=${LIVE_DROP}|code=DR-)`));
  await page.getByRole("button", { name: "Join drop · ETB 10" }).click();
  const a4 = page.getByRole("dialog", { name: "Pay the entry fee to join" });
  await a4.getByRole("button", { name: "Pay ETB 10 & join" }).click();
  const joined = page.getByRole("dialog", { name: "You're in!" });
  await expect(joined).toBeVisible();
  await page.waitForTimeout(600); // the sheet's opening latch: a tap inside it is a double tap (F06f)
  await joined.getByRole("button", { name: "Go to waiting room" }).click();

  // B1 counts down to the start; its readiness card shows the balance after the fee (ETB 85 − 10).
  await expect(page).toHaveURL(new RegExp(`/drop/wait/\\?id=${LIVE_DROP}`));
  await expect(page.getByRole("heading", { level: 1, name: "Waiting room" })).toBeVisible();
  await expect(page.locator("[data-readiness]")).toContainText(/ETB\s75(?!\d)/); // B1's readiness card
  expect(await walletSantim(page)).toBe(7500);

  // At the start the waiting room's own move takes the user into the room: no bid yet, C1 on the first tap.
  await page.waitForURL(new RegExp(`/drop/live/\\?id=${LIVE_DROP}`), { timeout: 60_000 });
  const bid = page.locator("button[data-state]");
  await status(page, "notYet");
  await expect(bid).toHaveText("Bid · ETB 2");
  await bid.click();
  await page.waitForTimeout(600); // the sheet opened where the button was (a tap inside the latch is a double tap)
  await page.getByRole("dialog").getByRole("button", { name: "Got it, bid ETB 2" }).click();
  await expect(toast(page)).toContainText("Bid #1 placed.");
  // A bot answers within the reset (27 % of 20 s); the user bids back at bid 2's fee.
  await expect(page.locator('[data-status="outbid"]')).toBeVisible({ timeout: 30_000 });
  await expect(bid).toHaveText("Bid back · ETB 3");
  await bid.click();
  await expect(toast(page)).toContainText("Bid #2 placed.");

  // The final phase (80 s in): the user bids back until no bot answers (a bot timer armed before it may answer once).
  await expect(page.getByText(/^Final · /)).toBeVisible({ timeout: 120_000 });
  let bids = 2;
  while (bids < 5) {
    await expect(bid).toHaveText(/^Bid back · ETB \d+$/);
    await bid.click();
    bids += 1;
    await expect(toast(page)).toContainText(`Bid #${bids} placed.`);
    await page.waitForTimeout(3_000); // longer than that bot timer (27 % of the 10 s reset)
    if (page.url().includes("/drop/result/")) break;
    if (await page.locator('[data-status="leading"]').isVisible()) break;
  }

  // At 0:00 the room goes to this drop's result: D1, its Claim opening E1 for this drop — never "not in yet".
  await page.waitForURL(new RegExp(`/drop/result/\\?id=${LIVE_DROP}`), { timeout: 30_000 });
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
  await expect(page).toHaveURL(new RegExp(`/drop/result/\\?id=${LIVE_DROP}`));
  await page.getByRole("link", { name: "Claim my prize" }).click();
  await expect(page).toHaveURL(new RegExp(`/claim/\\?id=${LIVE_DROP}`));
  await expect(page.getByRole("heading", { name: "Confirm your details" })).toBeVisible();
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
  // what the user paid.
  await page.getByRole("link", { name: "Back" }).click();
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
  const winners = page.getByRole("region", { name: "Recent winners" });
  await expect(winners.getByRole("listitem").first()).toContainText("Galaxy A17");
  await winners.getByRole("listitem").first().getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/drop/result/\\?id=${LIVE_DROP}`));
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
  // Not joined this time: under Live now once it starts (Home's lists follow the start), the card is the lobby view —
  // the clock and the counts, the bots' bids counted, never their handles (0.13.0, B21; design-spec §2.7): no way
  // into the room without paying (rule 11).
  // The demo reschedules the drop (Starting soon) before it goes live (~2 min): wait for it there, then live.
  await expect(galaxyCard(page, "soon")).toBeVisible({ timeout: 30_000 });
  const lobby = galaxyCard(page, "live");
  await expect(lobby).toBeVisible({ timeout: 150_000 });
  // The card's lines run together in its text ("1,284 players5 bidsJoin live…"): no word boundaries to lean on.
  await expect(lobby).toContainText(/[1-9][\d,]* bids?/, { timeout: 60_000 });
  // No bot's handle on the card (Recent winners may name a past winner: that's a finished drop's public record).
  await expect(lobby.getByText(/(Meron_19|Abel_77|Hana_8)/)).toHaveCount(0);
  // The room by its link (a reload there below resets the mock to its fixture anyway).
  await page.goto(`/drop/live/?id=${LIVE_DROP}`);

  // A reload mid-drop: the mock is back to its fixture, and so is the fake server (the tab's alignment).
  const roomShowsTheFixture = async () => {
    await expect(page.locator('[data-look="live"]')).toBeVisible();
    // The fixture's room (Meron_19 leading after 312 bids), not the simulated drop's last reply (a few bids).
    await expect(page.getByText("Leading now")).toBeVisible();
    await expect(page.getByText("312", { exact: true })).toBeVisible();
    expect(
      await page.evaluate((drop) => window.__dropMocks!.db.drops[drop]!.status, LIVE_DROP),
    ).toBe("LIVE");
    await page.waitForTimeout(3_000);
    await expect(page).toHaveURL(new RegExp(`/drop/live/\\?id=${LIVE_DROP}`)); // no bounce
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

/** The Galaxy A17's DropCard under Home's Live now or Starting soon (V2, F26a; not its row under Recent winners). */
const galaxyCard = (page: Page, section: "live" | "soon") =>
  page
    .getByRole("region", { name: section === "live" ? /^Live now/ : /^Starting soon/ })
    .getByRole("article", { name: /Galaxy A17/ });

const walletSantim = (page: Page) =>
  page.evaluate(() => window.__dropMocks!.db.wallet.balanceSantim);

// F06e: the room's demo panel over C5 outbid, collapsed and open, in en and am (F20e). The panel is English only.
for (const locale of LOCALES) {
  test.describe(`the room's demo panel in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of DEMO_PANEL_STATES) {
      test(`live-demo-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await openDemoRoom(page, request, testInfo, locale, "outbid");
        await expect(page.locator('[data-status="outbid"]')).toBeVisible();
        if (state === "open") await openDemoPanel(page);
        await checkScreen(page, testInfo, { name: `live-demo-${state}`, locale });
      });
    }
  });
}

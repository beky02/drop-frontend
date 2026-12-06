// F76 AC2: the live socket's lifetime on the fake live server (mock build). A room hidden 2 min comes back on the same
// socket with no new ticket (its room unsubscribed while away, subscribed again on return); room → result → the lists →
// Home within 60 s follows the next live drop on the socket the room had, with no new ticket.
import type { Page } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { expect, test } from "./fixtures";
import { AT, LEADING_YOU, LIVE_DROP, openRoom } from "./live-room";
import { MESSAGES } from "./routes";

const copy = MESSAGES.en;
const bar = (page: Page) => page.locator("button[data-state]");

/** The mock's log length: the mark the tickets are counted from. */
const mark = (page: Page) => page.evaluate(() => window.__dropMocks!.log.length);
const ticketsSince = (page: Page, from: number) =>
  page.evaluate(
    (from) =>
      window.__dropMocks!.log.slice(from).filter((entry) => entry.op === "POST /live/ticket")
        .length,
    from,
  );

/** The page hidden or visible as the live client and TanStack read it (as e2e/api-calls.spec.ts does). */
async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((hidden) => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => (hidden ? "hidden" : "visible"),
    });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  }, hidden);
}

test.describe("the socket's lifetime for 10,000 players (F76)", () => {
  test("the room hidden 2 min and back: the same socket and no new ticket; its room unsubscribed while away, subscribed again on return", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(180_000);
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    const from = await mark(page);
    await setHidden(page, true);
    await page.waitForTimeout(120_000);
    const away = await live.state();
    expect(away.received.filter((message) => message.type === "unsub")).toEqual([
      { type: "unsub", dropId: LIVE_DROP },
    ]);
    expect(away.connections.map((connection) => connection.state)).toEqual(["open"]);
    // The return's `sub` gets the room as it is now (the drop ran on meanwhile), still led by the user.
    const nowS = (Date.now() - story.startedAtMs) / 1000;
    await live.reply(LIVE_DROP, [story.snapshot(3412, nowS), story.you(3412, nowS, LEADING_YOU)]);
    await setHidden(page, false);
    await expect.poll(async () => (await live.state()).subs[LIVE_DROP]).toBe(2);
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    const back = await live.state();
    expect(back.connections.map((connection) => connection.state)).toEqual(["open"]);
    expect(await ticketsSince(page, from)).toBe(0);
  });

  test("room → result → the lists → Home within 60 s: the cards follow the next live drop on the room's socket, no new ticket", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(90_000);
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, { isLeader: false })],
    });
    await expect(bar(page)).toBeVisible();
    // The mock's server after the close (one server in production), and another drop live by then: the lists' and
    // Home's cards follow it.
    const next = FIXTURE_IDS.lgTv;
    const nextStory = liveStory({ dropId: next, startedAtMs: Date.now() - AT * 1000 });
    await live.reply(next, [nextStory.lobby(100, AT)]);
    await page.evaluate(
      ({ drop, lost, next, deadlineAt }) => {
        const db = window.__dropMocks!.db;
        const now = new Date().toISOString();
        db.results[drop] = {
          ...db.results[lost]!,
          dropId: drop,
          code: db.drops[drop]!.code,
          winnerHandle: "Meron_19",
          winningBid: { seq: 3412, handle: "Meron_19", acceptedAt: now },
          totalBids: 3412,
          closedAt: now,
          endedAt: now,
        };
        db.drops[drop]!.status = "AWARDED";
        Object.assign(db.drops[next]!, { status: "LIVE", startedAt: now, deadlineAt });
      },
      {
        drop: LIVE_DROP,
        lost: FIXTURE_IDS.lost,
        next,
        deadlineAt: new Date(Date.now() + 600_000).toISOString(),
      },
    );
    const from = await mark(page);
    await live.push(story.closed(3412, AT + 1, "Meron_19"));
    await expect(page).toHaveURL(/\/drop\/result\//, { timeout: 15_000 });
    await page.locator('a[href="/drops/"]').first().click();
    await expect(page).toHaveURL(/\/drops\/$/);
    await page
      .getByRole("navigation", { name: copy.common.navLabel })
      .getByRole("link", { name: copy.common.navHome, exact: true })
      .click();
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect.poll(async () => (await live.state()).subs[next] ?? 0).toBeGreaterThan(0);
    const after = await live.state();
    expect(after.connections.map((connection) => connection.state)).toEqual(["open"]);
    expect(await ticketsSince(page, from)).toBe(0);
  });
});

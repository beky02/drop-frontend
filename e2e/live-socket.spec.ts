import { expect, test, type Page } from "@playwright/test";
// Type only: brings the `window.__dropMocks` declaration, nothing runs from it here.
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { portsFor } from "../scripts/ports.mjs";
import { fakeLive, followDrop, liveView, scopeFor, useLiveScope, whenConnection } from "./live";

// F05b AC 2: in the mock build (the static project serves one) the mini-app's live client gets a ticket from the MSW
// mock, opens a real socket to this checkout's fake live server (scripts/ports.mjs, in this test's scope), subscribes, goes
// live, shows stale when the socket drops, and comes back on a fresh snapshot. The contract validator checks every
// message in the browser (mock builds load it lazily). No screen follows a drop before F06, so the test follows one
// through `window.__dropLive`.
const DROP = FIXTURE_IDS.galaxy;

/** Every console error and page error, from the first script on. */
function errorsOf(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function open(page: Page, scope: string) {
  await useLiveScope(page, scope);
  await page.goto("/");
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
}

test.describe("the live socket in the mock build", () => {
  test("the mock build's live client connects with a mock ticket, subscribes and goes live", async ({
    page,
    request,
  }, testInfo) => {
    const live = fakeLive(request, scopeFor(testInfo));
    await live.play("duplicate", DROP); // a snapshot at 3410, then 3411, 3412 with repeats and an older bid
    const errors = errorsOf(page);
    await open(page, scopeFor(testInfo));
    await followDrop(page, DROP);

    await expect
      .poll(async () => {
        const view = await liveView(page, DROP);
        return [view.connection, view.snapshot?.seq];
      })
      .toEqual(["live", 3412]);
    // The script's 6 messages (pongs aside), the last a repeat of 3412: assert after it has gone out.
    await expect.poll(async () => (await live.state()).connections[0]?.messagesSent).toBe(6);
    await page.waitForTimeout(50);
    const view = await liveView(page, DROP);
    expect(view.snapshot?.seq).toBe(3412);
    expect(view.status).toBe("LIVE");
    // Time sync against the fake server's pongs: same machine, so near zero, in whole ms.
    expect(Number.isInteger(view.serverOffsetMs)).toBe(true);
    expect(Math.abs(view.serverOffsetMs!)).toBeLessThan(1000);

    // The ticket came from the MSW mock, with the signed-in user's token (mock telebirr signs in the sample user).
    const tickets = await page.evaluate(() =>
      window
        .__dropMocks!.log.filter((r) => r.op === "POST /live/ticket")
        .map((r) => r.authenticated),
    );
    expect(tickets).toEqual([true]);
    const state = await live.state();
    expect(state.connections.map((c) => [c.ticket, c.state])).toEqual([["mock-ticket-1", "open"]]);
    expect(state.subs).toEqual({ [DROP]: 1 }); // repeats and an older bid: no resubscribe
    expect(state.received.map((m) => m.type)).toContain("ping");
    expect(state.violations).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("a dropped socket shows stale within 3 s, then live again on a fresh snapshot", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(45_000);
    const live = fakeLive(request, scopeFor(testInfo));
    await live.play("disconnect", DROP); // a bid, then the server refuses for 5 s and drops every socket
    const errors = errorsOf(page);
    await open(page, scopeFor(testInfo));
    await followDrop(page, DROP);

    const staleAt = await whenConnection(page, DROP, "stale");
    const dropped = (await live.state()).connections[0]!;
    expect(dropped.state).toBe("closed");
    // 3 s after the last frame the server sent. The page polls every 5 ms and timers fire late under load: 150 ms of
    // slack (a stale at 3.4 s still fails).
    expect(staleAt - dropped.lastSentAt!).toBeGreaterThanOrEqual(3000 - 10);
    expect(staleAt - dropped.lastSentAt!).toBeLessThanOrEqual(3000 + 150);
    expect((await liveView(page, DROP)).snapshot?.seq).toBe(3411); // the data stays on screen

    // After the refusals (backoff 0.5, 1, 2, 4 s), a new ticket and socket, and the server's fresh snapshot.
    await expect
      .poll(
        async () => {
          const view = await liveView(page, DROP);
          return [view.connection, view.snapshot?.seq];
        },
        { timeout: 20_000 },
      )
      .toEqual(["live", 3420]);
    const { connections, subs, violations } = await live.state();
    // The client saw the socket close (it didn't just go quiet, which waits 6 s to replace it): its first attempt
    // after the drop comes one backoff step (0.5 s + up to 20 %) and a ticket later.
    expect(connections[1]!.at - dropped.closedAt!).toBeLessThan(1500);
    expect(connections.at(-1)!.state).toBe("open");
    expect(connections.slice(1, -1).every((c) => c.state === "refused")).toBe(true);
    const tickets = connections.map((c) => c.ticket);
    expect(new Set(tickets).size).toBe(tickets.length);
    expect(subs).toEqual({ [DROP]: 2 });
    expect(violations).toEqual([]);
    // Chromium logs each refused handshake itself (not the app): one per refused connection, nothing else.
    // On this checkout's fake live server (F20a), digits only, so the port is safe in the pattern as it is.
    const refusedByBrowser = new RegExp(
      `^WebSocket connection to 'ws://127\\.0\\.0\\.1:${portsFor().fakeLive}/v1/live\\?.*' failed: .*503`,
    );
    const refused = connections.filter((c) => c.state === "refused").length;
    expect(refused).toBeGreaterThan(0);
    expect(errors.filter((line) => refusedByBrowser.test(line))).toHaveLength(refused);
    expect(errors.filter((line) => !refusedByBrowser.test(line))).toEqual([]);
  });

  test("the contract validator runs in the mock build: a message it rejects is dropped and logged", async ({
    page,
    request,
  }, testInfo) => {
    const live = fakeLive(request, scopeFor(testInfo));
    await live.play("duplicate", DROP);
    const errors = errorsOf(page);
    await open(page, scopeFor(testInfo));
    await followDrop(page, DROP);
    await expect.poll(async () => (await liveView(page, DROP)).snapshot?.seq).toBe(3412);

    const bad = liveStory({ dropId: DROP, startedAtMs: Date.now() - 2_200_000 }).bid(3413, 2213);
    await live.pushRaw(JSON.stringify({ ...bad, bid: { ...bad.bid, extra: 1 } })); // BidRow takes no extra field
    await expect.poll(() => errors.length).toBe(1);
    expect(errors[0]).toMatch(/^\[live\] dropped a message the contract rejects — bid: /);
    const view = await liveView(page, DROP);
    expect([view.connection, view.snapshot?.seq]).toEqual(["live", 3412]);
  });
});

import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LIVE_DROP, LIVE_STATES, openRoom, reachLiveState } from "./live-room";
import { LOCALES } from "./routes";
import { holdRequests } from "./welcome";

// F06a AC 1 and 5 on the real fake live server: the room moves between states on the server's messages alone.

const leadingYou = {
  isLeader: true,
  bidsUsed: 5,
  spentSantim: 3800,
  nextBidNumber: 6,
  nextFeeSantim: 1500,
} as const;

test("C4 → C5 → C6 → C10 → live again after the reconnect, from the server's messages only", async ({
  page,
  request,
}, testInfo) => {
  const AT = 2200;
  const { story, live } = await openRoom(page, request, testInfo, "en", {
    messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, leadingYou)],
  });
  const button = page.locator("button[data-state]");
  await expect(button).toHaveAttribute("data-state", "leading");
  await expect(page.locator('[data-status="leading"]')).toBeVisible();

  // C5: Meron_19 outbids; the room says so before any `you` (the outbid one is best effort).
  await live.push(story.bid(3413, (Date.now() - story.startedAtMs) / 1000));
  await expect(button).toHaveAttribute("data-state", "back");
  await expect(button).toHaveText("Bid back · ETB 15");
  await expect(page.locator('[data-status="outbid"]')).toHaveText("You've been outbid by Meron_19");

  // C6: 60 s before the final phase.
  const now = (Date.now() - story.startedAtMs) / 1000;
  await live.push({ ...story.phaseSoon(3413, now, 3), at: story.at(now + 60) });
  const banner = page.getByRole("alert").filter({ hasText: "Final phase in" });
  await expect(banner).toHaveText(/^Final phase in (1:00|0:59)\. The clock drops to 0:30\.$/);
  await expect(banner).toBeHidden({ timeout: 4_000 });

  // The region "Reconnecting…" will be read in is already there and displayed while empty (S1): one that appears
  // together with its text isn't read.
  const displayed = await page.evaluate(() =>
    [...document.querySelectorAll('[role="status"][aria-live="polite"]')].map(
      (region) => getComputedStyle(region).display,
    ),
  );
  expect(displayed.length).toBeGreaterThan(0);
  expect(displayed).not.toContain("none");

  // C10: the socket goes quiet — stale after 3 s, then replaced; the new one's snapshot is the server's again.
  await live.silence();
  await expect(button).toHaveAttribute("data-state", "off", { timeout: 5_000 });
  await expect(
    page.getByRole("status").filter({ hasText: "Reconnecting… your bids are safe" }),
  ).toBeVisible();
  await expect(button).toHaveAttribute("data-state", "leading", { timeout: 15_000 });
  expect((await live.state()).connections.length).toBeGreaterThanOrEqual(2);
  expect((await live.state()).violations).toEqual([]);
});

test("a closed drop sends the room to its result (AC 5)", async ({ page, request }, testInfo) => {
  const AT = 2200;
  const { story, live } = await openRoom(page, request, testInfo, "en", {
    messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, leadingYou)],
  });
  await expect(page.locator('button[data-state="leading"]')).toBeVisible();
  await live.push(story.closed(3412, AT + 52, "Selam_42"));
  await expect(page).toHaveURL(new RegExp(`/drop/result/\\?id=${LIVE_DROP}$`));
});

// F06b on the real fake live server and the browser mock: C1 → C2 → C3, the state from the server alone.
test("the first bid: C1's max, Got it → Placing bid… until the 201 → the toast, then leading from the user's you", async ({
  page,
  request,
}, testInfo) => {
  const AT = 2200;
  const held = await holdRequests(page, `/drops/${LIVE_DROP}/bids`);
  const { story, live } = await openRoom(page, request, testInfo, "en", {
    messages: (s) => [
      { ...s.snapshot(3411, AT), leaderHandle: "Meron_19" },
      s.you(3411, AT, { bidsUsed: 0, spentSantim: 1000, nextBidNumber: 1, nextFeeSantim: 200 }),
    ],
  });
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate((drop) => {
    const db = window.__dropMocks!.db;
    Object.assign(db.myDrops[drop]!, { bidsUsed: 0, spentSantim: 1000 });
    db.bids[drop] = [];
    db.drops[drop]!.bidCount = 3411;
  }, LIVE_DROP);
  const button = page.locator("button[data-state]");
  await expect(button).toHaveText("Bid · ETB 2");

  await button.click();
  const sheet = page.getByRole("dialog", { name: "Before your first bid" });
  await expect(sheet).toContainText("Most this drop can cost");
  await expect(sheet).toContainText("ETB 168");
  // Not now: nothing sent, focus back on the bid button (a11y A4).
  await sheet.getByRole("button", { name: "Not now" }).click();
  await expect(sheet).toBeHidden();
  await expect(button).toBeFocused();
  await page.waitForTimeout(600); // past the first tap's 500 ms latch (a second tap inside it is a double tap)
  await button.click();
  await page.waitForTimeout(600); // C1 opened where the button was: a tap inside its latch is a double tap (F06f)
  await sheet.getByRole("button", { name: "Got it, bid ETB 2" }).click();
  await expect(button).toBeFocused();

  await held.held();
  await expect(button).toHaveAttribute("data-state", "sending");
  await expect(button).toHaveAttribute("aria-busy", "true");
  await expect(page.getByText(/you're leading/i)).toHaveCount(0);

  await held.release();
  const toast = page.locator(".bottom-full[role='status']");
  await expect(toast).toContainText("Bid #1 placed.");
  await expect(toast.locator(".sr-only")).toHaveText("ETB 2 · you're leading");
  const bidAt = (Date.now() - story.startedAtMs) / 1000;
  await live.push(
    story.bid(3412, bidAt),
    story.you(3412, bidAt, {
      isLeader: true,
      bidsUsed: 1,
      spentSantim: 1200,
      nextBidNumber: 2,
      nextFeeSantim: 300,
    }),
  );
  await expect(button).toHaveAttribute("data-state", "leading");
  await expect(page.locator('[data-status="leading"]')).toBeVisible();
  const sent = await page.evaluate(() =>
    window.__dropMocks!.log.filter((entry) => entry.op === "POST /drops/{dropId}/bids"),
  );
  expect(sent).toHaveLength(1);
  expect(sent[0]!.body).toEqual({ expectedBidNumber: 1, useFreeToken: false });
});

// F06a: the live room in every row of F06's plan, Screens and states, in en and am (F20e).
for (const locale of LOCALES) {
  test.describe(`the live room in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of LIVE_STATES) {
      test(`live-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await reachLiveState(page, request, testInfo, locale, state);
        await checkScreen(page, testInfo, { name: `live-${state}`, locale });
      });
    }
  });
}

import { expect, test } from "@playwright/test";
import { LIVE_DROP, openRoom } from "./live-room";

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

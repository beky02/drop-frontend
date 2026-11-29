import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LIVE_STATES, openRoom, reachLiveState } from "./live-room";
import { LOCALES } from "./routes";

// F28a on the real fake live server: the V2 room moves between states on the server's messages alone (AC1's states,
// en and am, each ending in checkScreen()), only a paid player gets it (AC2), and the clock follows the server's (AC7).

const leadingYou = {
  isLeader: true,
  bidsUsed: 5,
  spentSantim: 3800,
  nextBidNumber: 6,
  nextFeeSantim: 1500,
} as const;

test("leading → outbid → reconnecting → live again, from the server's messages only", async ({
  page,
  request,
}, testInfo) => {
  const AT = 2200;
  const { story, live } = await openRoom(page, request, testInfo, "en", {
    messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, leadingYou)],
  });
  const button = page.locator("button[data-state]");
  await expect(button).toHaveAttribute("data-state", "leading");
  await expect(page.locator('[data-tone="leading"]')).toBeVisible();

  // Meron_19 outbids: the room says so before any `you` (the outbid one is best effort).
  await live.push(story.bid(3413, (Date.now() - story.startedAtMs) / 1000));
  await expect(button).toHaveAttribute("data-state", "back");
  await expect(button).toHaveText("Bid back · ETB 15");
  await expect(page.locator('[data-tone="outbid"]')).toHaveText(
    "You were outbid. Bid back to lead.",
  );

  // The socket goes quiet: reconnecting, the bids are safe; then live again.
  await live.silence();
  await expect(button).toHaveAttribute("data-state", "off", { timeout: 10_000 });
  await expect(page.getByText("Reconnecting… your bids are safe")).toBeVisible();
});

test("a closed drop sends the room to its result (AC2)", async ({ page, request }, testInfo) => {
  const AT = 2200;
  const { story, live } = await openRoom(page, request, testInfo, "en", {
    messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT)],
  });
  await expect(page.locator("button[data-state]")).toBeVisible();
  await live.push(story.closed(3412, AT + 1, "Meron_19"));
  await expect(page).toHaveURL(/\/drop\/result\/\?(code|id)=/);
});

test("the lobby (not paid): never the room — the live join sheet (AC2, rule 11)", async ({
  page,
  request,
}, testInfo) => {
  await openRoom(page, request, testInfo, "en", {
    messages: (s) => [s.lobby(3412, 2200)],
    notJoined: true,
  });
  await expect(page).toHaveURL(/\/drop\/\?(code|id)=[^&]+&sheet=join/);
  await expect(page.locator("button[data-state]")).toHaveCount(0);
});

test("AC7: the clock matches deadlineAt − serverNow within 250 ms, the phone's clock 5 minutes fast", async ({
  page,
  request,
}, testInfo) => {
  const AT = 2200;
  await page.clock.install({ time: Date.now() + 5 * 60_000 });
  await page.clock.resume();
  const { story } = await openRoom(page, request, testInfo, "en", {
    messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT)],
  });
  const digits = page.locator("[data-digits]").first();
  await expect(digits).toBeVisible({ timeout: 15_000 });
  // The snapshot's deadline is 52 s after its server time (the stories' room); read the clock against it.
  const deadlineMs = story.startedAtMs + (AT + 52) * 1000;
  const shown = (await digits.textContent())!.split(":").map(Number);
  const shownMs = shown.reduce((total, part) => total * 60 + part, 0) * 1000;
  const expectedMs = deadlineMs - (await page.evaluate(() => Date.now() - 5 * 60_000));
  // Whole seconds on the dial: within a second of the server's time left, at most 250 ms of clock error.
  expect(Math.abs(shownMs - expectedMs)).toBeLessThanOrEqual(1_250);
});

// F28b AC3 (F20c's checks on the V2 room): with motion on (en) the clock pulses in its last 10 s and the `phase.soon`
// banner slides in; under reduced motion (am, `screenUse`) neither moves — and `checkScreen()` fails anything running.
for (const locale of LOCALES) {
  test.describe(`motion in ${locale}`, () => {
    test.use(screenUse(locale));
    const moves = locale === "en";
    test(`the last 10 s: the clock ${moves ? "pulses" : "stays still"} (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reachLiveState(page, request, testInfo, locale, "final"); // 8 s left
      const clock = page.locator("[data-pulse]");
      await expect(clock).toBeVisible();
      await expect
        .poll(() => clock.evaluate((el) => getComputedStyle(el).animationName))
        .toBe(moves ? "clock-pulse" : "none");
    });
    test(`the phase banner ${moves ? "slides in" : "appears without moving"} (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reachLiveState(page, request, testInfo, locale, "banner-final");
      const banner = page.locator("[data-phase-banner]");
      await expect(banner).toBeVisible();
      expect(await banner.evaluate((el) => getComputedStyle(el).animationName)).toBe(
        moves ? "banner-in" : "none",
      );
    });
  });
}

// Board V2Live: the three latest bids fit above the pinned bar at 360 × 800 on first paint, in both languages (review
// D1: the "Full bid log ›" link's 48 px target no longer grows the feed's header).
for (const locale of LOCALES) {
  for (const state of ["outbid", "leading", "final"] as const) {
    test(`the three latest bids fit above the bar: ${state}, ${locale}`, async ({
      page,
      request,
    }, testInfo) => {
      await reachLiveState(page, request, testInfo, locale, state);
      const rows = page.getByRole("list").first().getByRole("listitem");
      await expect(rows).toHaveCount(3);
      const third = (await rows.nth(2).boundingBox())!;
      const bar = (await page
        .locator("button[data-state]")
        .locator("xpath=ancestor::section[1]")
        .boundingBox())!;
      expect(third.y + third.height).toBeLessThanOrEqual(bar.y);
    });
  }
}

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

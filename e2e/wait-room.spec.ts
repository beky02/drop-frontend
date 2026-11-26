import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES } from "./routes";
import { SAMPLE_PHASES } from "../packages/live/src/testing/index";
import { WAIT_DROP, WAIT_STATES, openWait, reachWaitState, youBefore } from "./wait-room";

declare global {
  interface Window {
    /** Paths at which a waiting room was added to the page, from the `started` on (AC 2). */
    __waitFlashes?: string[];
    /** Every path the page showed from the `started` on, in order, each once. */
    __waitPaths?: string[];
  }
}

// AC 2 in Chromium on the mock build: the server's `started` takes the waiting room to the live room once, and the
// waiting room never shows again after it — not on the way, and not because the live room sent the user back.
test("started opens the live room once, with no waiting room after it", async ({
  page,
  request,
}, testInfo) => {
  const { story, live } = await openWait(page, request, testInfo, "en", {
    startInMs: 3_000,
    messages: (s) => [s.scheduled(-3), youBefore(s, -3)],
  });
  await expect(page.locator("[data-waiting]")).toBeVisible();
  // Any later `sub` (a new socket on the live room) gets the started drop, as the server would send it.
  await live.reply(WAIT_DROP, [
    // As the server reads it a second in: no bid yet, the first phase's clock from the start (review C1).
    story.snapshot(0, 1, { registeredCount: 2140, deadlineAt: story.at(SAMPLE_PHASES[0].resetS) }),
    youBefore(story, 1),
  ]);
  const entries = await page.evaluate(() => {
    window.__waitFlashes = [];
    window.__waitPaths = [location.pathname];
    new MutationObserver((records) => {
      const path = location.pathname;
      if (window.__waitPaths!.at(-1) !== path) window.__waitPaths!.push(path);
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (
            node instanceof Element &&
            (node.matches("[data-waiting]") || node.querySelector("[data-waiting]"))
          ) {
            window.__waitFlashes!.push(path);
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
    return history.length;
  });

  await live.push(story.started());
  await expect(page).toHaveURL(new RegExp(`/drop/live/\\?id=${WAIT_DROP}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.live.roomTitle);
  await expect(page.locator("[data-digits]")).toBeVisible();
  // At least once: the repeat changes nothing. A bid after it, on the same socket, shows in the room's feed only once
  // the client has applied everything before it: a bounce back would have begun by then (review Q7: no sleep).
  await live.push(story.started());
  await live.push(story.bid(1, 2));
  await expect(page.getByText("#1", { exact: true })).toBeVisible();

  await expect(page).toHaveURL(new RegExp(`/drop/live/\\?id=${WAIT_DROP}$`));
  const seen = await page.evaluate(() => ({
    flashes: window.__waitFlashes,
    paths: window.__waitPaths,
    entries: history.length,
  }));
  expect(seen.flashes).toEqual([]);
  expect(seen.paths).toEqual(["/drop/wait/", "/drop/live/"]);
  // Replaced, never pushed: Back doesn't return to a waiting room for a drop that started.
  expect(seen.entries).toBe(entries);
});

// F07a: B1, the waiting room, in every row of the plan's Screens and states, in en and am (F20e).
for (const locale of LOCALES) {
  test.describe(`the waiting room in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of WAIT_STATES) {
      test(`wait-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await reachWaitState(page, request, testInfo, locale, state);
        await checkScreen(page, testInfo, { name: `wait-${state}`, locale });
      });
    }
  });
}

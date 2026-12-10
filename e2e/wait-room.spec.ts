import { codeOf } from "./codes";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES } from "./routes";
import { SAMPLE_PHASES } from "../packages/live/src/testing/index";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { WAIT_DROP, WAIT_STATES, openWait, reachWaitState, youBefore } from "./wait-room";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { presetLocale } from "./routes";

declare global {
  interface Window {
    /** Paths at which a waiting room was added to the page, from the `started` on (AC 2). */
    __waitFlashes?: string[];
    /** Every path the page showed from the `started` on, in order, each once. */
    __waitPaths?: string[];
    /** Set on the waiting room's document: still there on the live room means no reload (F29b AC 3). */
    __sameDocument?: boolean;
  }
}

/** The way out by the drop's code (F29b D2a). */
const BY_CODE = (path: string) => new RegExp(`${path}/\\?code=DR-[0-9A-Z]{5}$`);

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
    window.__sameDocument = true;
    return history.length;
  });

  await live.push(story.started());
  await expect(page).toHaveURL(BY_CODE("/drop/live"));
  // The same document: no reload on the way (F29b AC 3).
  expect(await page.evaluate(() => window.__sameDocument)).toBe(true);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.live.roomTitle);
  await expect(page.locator("[data-digits]")).toBeVisible();
  // At least once: the repeat changes nothing. A bid after it, on the same socket, shows in the room's feed only once
  // the client has applied everything before it: a bounce back would have begun by then (review Q7: no sleep).
  await live.push(story.started());
  await live.push(story.bid(1, 2));
  await expect(page.getByText("#1", { exact: true })).toBeVisible();

  await expect(page).toHaveURL(BY_CODE("/drop/live"));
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

// F29b AC 2: the countdown is the server's. The phone's clock is seven minutes fast; the boxes still read
// `startAt − serverNow` (the fake live server's clock is this machine's), to the second (they round up, like every clock).
test("a phone clock off by minutes: the countdown still reads startAt − serverNow, within 1 s", async ({
  page,
  request,
}, testInfo) => {
  await page.addInitScript(() => {
    const real = Date.now.bind(Date);
    Date.now = () => real() + 7 * 60_000;
  });
  const { story } = await openWait(page, request, testInfo, "en", { startInMs: 30 * 60_000 });
  const boxes = page.locator('[data-start-boxes]:not([data-start-boxes="placeholder"])');
  await expect(boxes).toBeVisible();
  const shown = (await boxes.getAttribute("data-start-boxes"))!;
  const expectedS = Math.ceil((story.startedAtMs - Date.now()) / 1000);
  const shownS = shown
    .split(":")
    .map(Number)
    .reduce((total, part) => total * 60 + part, 0);
  expect(Math.abs(shownS - expectedS)).toBeLessThanOrEqual(1);
});

// F29b AC 1: someone who hasn't joined never waits here — the drop's page, where the join is.
test("not registered: the waiting room sends the user to Detail, by the drop's code", async ({
  page,
  request,
}, testInfo) => {
  await presetLocale(page, "en");
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  await fakeLive(request, scope).reset();
  await page.goto(`/drop/wait/?code=${codeOf(FIXTURE_IDS.lgTv)}`); // the mock has Selam_42 in no drop of it
  await expect(page).toHaveURL(BY_CODE("/drop"));
});

// F29b: C5, the waiting room, in every row of the plan's Screens and states, in en and am (F20e).
for (const locale of LOCALES) {
  test.describe(`the waiting room in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of WAIT_STATES) {
      test(`wait-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await reachWaitState(page, request, testInfo, locale, state);
        await checkScreen(page, testInfo, { name: `wait-${state}`, locale });
      });
    }

    test(`wait-connecting-${locale}`, async ({ page, request }, testInfo) => {
      // No socket yet (its ticket never answers), so no pong: Connecting… in the boxes' place (F107b, Answered 5).
      await openWait(page, request, testInfo, locale, { stall: "/live/ticket" });
      const boxes = page.locator("[data-start-boxes]");
      await expect(boxes).toHaveAttribute("data-start-boxes", "placeholder");
      await expect(boxes).toHaveText(MESSAGES[locale].wait.connecting);
      await expect(page.locator("[data-box]")).toHaveCount(0);
      await checkScreen(page, testInfo, { name: "wait-connecting", locale });
    });
  });
}

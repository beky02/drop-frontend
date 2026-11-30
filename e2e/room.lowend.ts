// F12e: the live room under the low-end profile (e2e/lowend.ts): its TTI, then the Bid tap's input-to-spinner
// (pointerdown to the first frame after the button turns busy). On the mock build with the fake live server
// (`pnpm budgets:room`, the `lowend` project): a live build can't open the room's socket on this machine, because
// drop-backend's dev gateway hands out ws: tickets and a live build takes wss: only (F12d SEC2). The mock build's REST
// is answered in the browser (no network), so its TTI leaves out the API's round trips; its JS is the room's plus MSW.
import { devices, expect, test } from "@playwright/test";
import { LIVE_DROP, openRoom } from "./live-room";
import {
  BUDGET_PROFILE,
  PROFILES,
  RUNS,
  SPINNER_BUDGET_MS,
  TTI_BUDGET_MS,
  median,
  observe,
  record,
  throttle,
  type Profile,
} from "./lowend";

/** 2,200 s in (the stories' room): joined, no bid yet, so the bar is "Bid · ETB 2". */
const AT = 2200;

for (const profile of Object.keys(PROFILES) as Profile[]) {
  test(`the live room · ${PROFILES[profile].label} · 4× CPU: TTI, then Bid's input-to-spinner, over ${RUNS} cold loads`, async ({
    browser,
    request,
  }, testInfo) => {
    test.setTimeout(RUNS * 120_000);
    const loads = [];
    const spinners: number[] = [];
    for (let i = 0; i < RUNS; i += 1) {
      const context = await browser.newContext({
        ...devices["Pixel 5"],
        viewport: { width: 360, height: 800 },
        baseURL: testInfo.project.use.baseURL,
      });
      const page = await context.newPage();
      const measure = observe(page);
      await throttle(page, profile);
      await openRoom(page, request, testInfo, "en", {
        messages: (s) => [
          s.snapshot(3411, AT),
          s.you(3411, AT, { bidsUsed: 0, spentSantim: 1000, nextBidNumber: 1, nextFeeSantim: 200 }),
        ],
      });
      const bid = page.locator('button[data-state="ready"]');
      await expect(bid).toBeVisible({ timeout: 90_000 });
      loads.push(await measure());

      // The tap: its pointerdown, then the first frame after any Bid button says busy (React may replace the node).
      await page.evaluate(() => {
        const w = window as unknown as { __tap: { down: number | null; painted: number | null } };
        w.__tap = { down: null, painted: null };
        document.addEventListener("pointerdown", (event) => (w.__tap.down = event.timeStamp), {
          capture: true,
          once: true,
        });
        const observer = new MutationObserver(() => {
          if (!document.querySelector('button[data-state][aria-busy="true"]')) return;
          observer.disconnect();
          // After the frame that paints it: a task queued from the next animation frame runs after that paint.
          requestAnimationFrame(() => {
            const channel = new MessageChannel();
            channel.port1.onmessage = () => (w.__tap.painted = performance.now());
            channel.port2.postMessage(null);
          });
        });
        observer.observe(document.body, {
          subtree: true,
          attributes: true,
          attributeFilter: ["aria-busy"],
          childList: true,
        });
      });
      await bid.click();
      const tap = await page
        .waitForFunction(
          () => {
            const t = (
              window as unknown as { __tap: { down: number | null; painted: number | null } }
            ).__tap;
            return t.down !== null && t.painted !== null ? t : null;
          },
          undefined,
          { timeout: 30_000 },
        )
        .then((handle) => handle.jsonValue());
      spinners.push(tap!.painted! - tap!.down!);
      await context.close();
    }
    const tti = record(
      testInfo,
      `Live room (${LIVE_DROP.slice(0, 8)}…, mock build)`,
      profile,
      loads,
    );
    const spinner = median(spinners);
    const line = `Live room · ${PROFILES[profile].label} · 4× CPU: input-to-spinner median ${Math.round(spinner)} ms (runs ${spinners.map((s) => Math.round(s)).join(", ")})`;
    console.log(line);
    testInfo.annotations.push({ type: "budget", description: line });
    if (profile === BUDGET_PROFILE) {
      expect.soft(tti, `the room: TTI under ${TTI_BUDGET_MS} ms`).not.toBeNull();
      if (tti !== null) expect.soft(tti).toBeLessThan(TTI_BUDGET_MS);
    }
    expect
      .soft(spinner, `the room: input-to-spinner under ${SPINNER_BUDGET_MS} ms`)
      .toBeLessThan(SPINNER_BUDGET_MS);
  });
}

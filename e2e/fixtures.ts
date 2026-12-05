import { test as base, type Page } from "@playwright/test";
import { MOCK_BASE_URL } from "../packages/api/src/constants";
import { portsFor } from "../scripts/ports.mjs";
import type { Locale } from "./routes";

export { expect } from "@playwright/test";

// The `test` every screen spec imports (F20c): an auto fixture listens to the page from its creation, so
// `checkScreen()` (e2e/check-screen.ts) can fail a screen on a console error, a page error or a missing message that
// happened while the test reached its state, not only on what is on screen at the end.

/** What went wrong in the page's console since it was created: one line each, by kind. */
export interface ScreenLog {
  consoleErrors: string[];
  pageErrors: string[];
  missingMessages: string[];
}

const logs = new WeakMap<Page, ScreenLog>();

/** The mock API's origin: its 4xx/5xx answers are the error states a test asks for, and the app handles them. */
const MOCK_API_ORIGIN = new URL(MOCK_BASE_URL).origin;

/** This checkout's fake live server (scripts/ports.mjs), whose refusals are states a test chose too. */
const FAKE_LIVE_SOCKET = `WebSocket connection to 'ws://127.0.0.1:${portsFor().fakeLive}/`;

/** What Chromium logs for an HTTP error status, or for the network failure a NETWORK scenario answers with. */
const CHOSEN_FAILURE =
  /^Failed to load resource: (the server responded with a status of [45]\d\d|net::ERR_FAILED)/;

/**
 * Chromium logs every 4xx/5xx answer as a console error ("Failed to load resource: …"), and every socket the server
 * refuses ("WebSocket connection to … failed"). An answer from the mock API or the fake live server is a state the test
 * chose (G3, G4, G5, the room offline…); the screen's own handling of it is what `checkScreen()` looks at. A failed
 * asset (script, image, font), another socket, or a request that escaped the mocks (`net::ERR_NAME_NOT_RESOLVED`)
 * still counts. So does MSW's own warning: with no handler for a request, or a handler that threw, it warns and
 * answers 500, which would otherwise pass as a chosen state.
 */
const isChosenAnswer = (text: string, url: string | undefined) =>
  (CHOSEN_FAILURE.test(text) && Boolean(url?.startsWith(MOCK_API_ORIGIN))) ||
  text.startsWith(FAKE_LIVE_SOCKET);

function listen(page: Page): ScreenLog {
  const log: ScreenLog = { consoleErrors: [], pageErrors: [], missingMessages: [] };
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() === "warning" && text.startsWith("[MSW]")) log.consoleErrors.push(text);
    if (message.type() !== "error") return;
    // use-intl's default onError logs a missing key (and shows `ns.key` in its place).
    if (text.includes("MISSING_MESSAGE")) log.missingMessages.push(text);
    else if (!isChosenAnswer(text, message.location().url)) log.consoleErrors.push(text);
  });
  page.on("pageerror", (error) => log.pageErrors.push(error.message));
  return log;
}

/** The log of a page that came from this file's `test`; `checkScreen()` refuses a page it can't vouch for. */
export function screenLogOf(page: Page): ScreenLog {
  const log = logs.get(page);
  if (!log) {
    throw new Error(
      "checkScreen() needs a page from e2e/fixtures.ts: import { test, expect } from './fixtures', not from @playwright/test",
    );
  }
  return log;
}

/**
 * The browser options a screen test runs with in a locale: Amharic with reduced motion, so `checkScreen()` checks
 * that nothing moves; English with motion on, as most phones run (docs/v2/plan.md §5). `test.use(screenUse(locale))`
 * in a `describe` per locale.
 */
export const screenUse = (locale: Locale) =>
  ({ reducedMotion: locale === "am" ? "reduce" : "no-preference" }) as const;

export const test = base.extend<{ screenLog: ScreenLog }>({
  screenLog: [
    async ({ page }, use) => {
      // The live room opens the result right after a close, as before F75: its random delay (F75 D1, up to 10 s) only in
      // F75's own budgets (e2e/api-calls-live.spec.ts), which set it themselves. Mock builds only read it.
      await page.addInitScript(() => window.sessionStorage.setItem("drop.mocks.closeDelayMs", "0"));
      const log = listen(page);
      logs.set(page, log);
      await use(log);
    },
    { auto: true },
  ],
});

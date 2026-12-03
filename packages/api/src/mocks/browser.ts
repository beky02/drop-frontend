// @drop/api/mocks/browser — F01c's mocks in the browser, through MSW's service worker (F01d). Only the mini-app's
// mock mode reaches this module, by a lazy import() that a live build drops (scripts/api-mode.mjs checks the output):
//
//   const mocks = await startMockWorker({ baseUrl: MOCK_BASE_URL });
//   // Playwright: sessionStorage["drop.mocks"] = '["drop:NOT_FOUND"]' before load, or at runtime
//   await page.evaluate(() => window.__dropMocks!.use("join:JOIN_CLOSED"));
import { http } from "msw";
import { setupWorker } from "msw/browser";
import { MOCK_BASE_URL } from "../constants";
import {
  LIVE_SCOPE_STORAGE_KEY,
  SCENARIO_STORAGE_KEY,
  USER_STORAGE_KEY,
  isApiRequest,
  liveTicketUrl,
  parseScenarioList,
  parseUserPreset,
  placeholderImageResponse,
} from "./browser-support";
import { PLACEHOLDER_IMAGE_BASE } from "./fixtures";
import { LOCAL_LIVE_URL, createMockApi, type MockApi } from "./index";
import type { ScenarioName, ScenarioOptions } from "./scenarios";

export interface MockControls {
  /** True once the worker answers requests. */
  readonly ready: true;
  /** The mock server's state (replaced by reset()). */
  readonly db: MockApi["db"];
  readonly log: MockApi["log"];
  /** API requests no handler answered (refused with a 500 by the worker; they never reached a network). */
  readonly unhandled: readonly string[];
  /** The fake live server's scope the mock's tickets point at (`sessionStorage["drop.mocks.live"]`); null: its default. */
  readonly liveScope: string | null;
  /** Apply a scenario on top of the mock server, e.g. `use("bid:TOO_LATE")`. */
  use(name: ScenarioName, options?: ScenarioOptions): void;
  /** Drop the scenarios added with use(), keeping the state: back to those the page started with (F06e). */
  clearScenarios(): void;
  /**
   * Drop runtime scenarios: back to the sample data, an empty log, and the scenarios and user (consent,
   * preferences) the page started with.
   */
  reset(): void;
}

declare global {
  interface Window {
    /** Only in a mock build: the mock server's controls, for Playwright. */
    __dropMocks?: MockControls;
  }
}

export interface StartMockWorkerOptions {
  /** The API base the app's client uses. Default MOCK_BASE_URL. */
  baseUrl?: string;
  /** Default "/mockServiceWorker.js" (copied into the build by scripts/api-mode.mjs). */
  serviceWorkerUrl?: string;
  /**
   * Where live tickets point. Default LOCAL_LIVE_URL (the fake live server, F05b), in the scope from
   * `sessionStorage["drop.mocks.live"]`.
   */
  liveUrl?: string;
}

/** Registers the worker, answers the API from F01c's mock server, and exposes `window.__dropMocks`. */
export async function startMockWorker({
  baseUrl = MOCK_BASE_URL,
  serviceWorkerUrl = "/mockServiceWorker.js",
  liveUrl = LOCAL_LIVE_URL,
}: StartMockWorkerOptions = {}): Promise<MockControls> {
  // Read and checked before anything is registered: a bad preset or list fails the start with no worker left behind.
  const startingUser = parseUserPreset(sessionStorage.getItem(USER_STORAGE_KEY));
  const saveUser = (user: object | undefined) => {
    if (user) sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    else sessionStorage.removeItem(USER_STORAGE_KEY);
  };
  const liveScope = sessionStorage.getItem(LIVE_SCOPE_STORAGE_KEY) || null;
  const api = createMockApi({
    baseUrl,
    liveUrl: liveTicketUrl(liveUrl, liveScope),
    user: startingUser,
    onUserChange: saveUser,
    earlierPages: true,
  });
  const images = http.get(
    `${PLACEHOLDER_IMAGE_BASE}*`,
    ({ request }) => placeholderImageResponse(request.url, api.db) ?? undefined,
  );
  const initial = parseScenarioList(sessionStorage.getItem(SCENARIO_STORAGE_KEY));
  const startingScenarios = () => initial.map(([name, options]) => api.scenario(name, options));
  startingScenarios();

  const worker = setupWorker(...api.handlers, images);
  const unhandled: string[] = [];

  await worker.start({
    quiet: true,
    serviceWorker: { url: serviceWorkerUrl },
    // An API request no handler answers is recorded and refused: throwing makes MSW answer it with a 500 naming
    // the request, so it never reaches a network (returning would pass it through — `defaults.error()` only
    // prints). Anything else — the app's own files, fonts — goes through untouched.
    onUnhandledFrame({ frame }) {
      const request = (frame as { data?: { request?: Request } }).data?.request;
      if (request && isApiRequest(request.url, baseUrl)) {
        unhandled.push(`${request.method} ${request.url}`);
        throw new Error(`No mock answers ${request.method} ${request.url}`);
      }
    },
  });

  let controls: MockControls;
  try {
    worker.use(...startingScenarios());
    controls = {
      ready: true,
      get db() {
        return api.db;
      },
      log: api.log,
      unhandled,
      liveScope,
      use: (name, options) => worker.use(api.scenario(name, options)),
      clearScenarios() {
        worker.resetHandlers();
        worker.use(...startingScenarios());
      },
      // Back to the sample data, an empty log and the scenarios the page started with.
      reset() {
        api.reset();
        saveUser(startingUser);
        unhandled.length = 0;
        controls.clearScenarios();
      },
    };
  } catch (error) {
    worker.stop();
    throw error;
  }
  window.__dropMocks = controls;
  return controls;
}

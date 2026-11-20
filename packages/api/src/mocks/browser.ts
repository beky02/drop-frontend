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
  SCENARIO_STORAGE_KEY,
  isApiRequest,
  parseScenarioList,
  placeholderImageResponse,
} from "./browser-support";
import { PLACEHOLDER_IMAGE_BASE } from "./fixtures";
import { createMockApi, type MockApi } from "./index";
import type { ScenarioName, ScenarioOptions } from "./scenarios";

export interface MockControls {
  /** True once the worker answers requests. */
  readonly ready: true;
  /** The mock server's state (replaced by reset()). */
  readonly db: MockApi["db"];
  readonly log: MockApi["log"];
  /** API requests no handler answered (they failed as NETWORK and never reached a network). */
  readonly unhandled: readonly string[];
  /** Apply a scenario on top of the mock server, e.g. `use("bid:TOO_LATE")`. */
  use(name: ScenarioName, options?: ScenarioOptions): void;
  /** Drop runtime scenarios and go back to the sample data with an empty log. */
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
}

/** Registers the worker, answers the API from F01c's mock server, and exposes `window.__dropMocks`. */
export async function startMockWorker({
  baseUrl = MOCK_BASE_URL,
  serviceWorkerUrl = "/mockServiceWorker.js",
}: StartMockWorkerOptions = {}): Promise<MockControls> {
  const api = createMockApi({ baseUrl });
  const images = http.get(
    `${PLACEHOLDER_IMAGE_BASE}*`,
    ({ request }) => placeholderImageResponse(request.url, api.db) ?? undefined,
  );
  const worker = setupWorker(...api.handlers, images);
  const unhandled: string[] = [];

  await worker.start({
    quiet: true,
    serviceWorker: { url: serviceWorkerUrl },
    // An API request no handler answers fails (never reaching a network); everything else — the app's own
    // files, fonts — goes through untouched.
    onUnhandledFrame({ frame, defaults }) {
      const request = (frame as { data?: { request?: Request } }).data?.request;
      if (request && isApiRequest(request.url, baseUrl)) {
        unhandled.push(`${request.method} ${request.url}`);
        defaults.error();
      }
    },
  });

  const initial = parseScenarioList(sessionStorage.getItem(SCENARIO_STORAGE_KEY));
  const applyInitial = () => {
    for (const [name, options] of initial) worker.use(api.scenario(name, options));
  };
  applyInitial();

  const controls: MockControls = {
    ready: true,
    get db() {
      return api.db;
    },
    log: api.log,
    unhandled,
    use: (name, options) => worker.use(api.scenario(name, options)),
    reset() {
      worker.resetHandlers();
      api.reset();
      unhandled.length = 0;
    },
  };
  window.__dropMocks = controls;
  return controls;
}

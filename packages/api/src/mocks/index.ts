// @drop/api/mocks — contract-true MSW mocks for every user-facing operation (F01c). Environment-neutral: the
// Node server is `@drop/api/mocks/node`, the browser worker `@drop/api/mocks/browser` (F01d). Never imported
// by @drop/api's main entry (entry.test.ts), so the mini-app's live build can't reach it.
import type { HttpHandler } from "msw";
import { MOCK_BASE_URL } from "../constants";
import { createHandlers } from "./handlers";
import type { MockContext } from "./respond";
import { scenarioHandler, type ScenarioName, type ScenarioOptions } from "./scenarios";
import {
  applyMockUser,
  createMockDb,
  mockUserOf,
  type LoggedRequest,
  type MockDb,
  type MockUser,
} from "./store";

export { MOCK_BASE_URL };
/**
 * In every mock server, so a build that bundles the handlers or fixtures carries it: scripts/api-mode.mjs fails a
 * live build that contains it (the browser worker has markers of its own).
 */
export const MOCK_API_MARKER = "__dropMockApi__";

/** Where the mock's live tickets point by default (Node tests): nothing listens there, so set `liveUrl`. */
export const MOCK_LIVE_URL = "wss://api.drop.test/v1/live";

/** The local fake live server's port (`e2e/fake-live-server.ts`, F05b): `pnpm dev` and Playwright start it. */
export const LOCAL_LIVE_PORT = 4175;
/**
 * Where the browser mock's tickets point (F05b): the local fake live server. Plain `ws:` on loopback, which the live
 * client opens only in development and mock builds (`allowLoopbackWs`); a live build never contains it.
 */
export const LOCAL_LIVE_URL = "ws://127.0.0.1:4175/v1/live"; // one literal: the live build check looks for it

export interface MockApiOptions {
  /** Default MOCK_BASE_URL. Point the API client at the same URL. */
  baseUrl?: string;
  /** The `url` in live tickets. Default MOCK_LIVE_URL. */
  liveUrl?: string;
  /** The mock server's clock: every sample time is relative to it. Default: the real clock. */
  now?: () => Date;
  /**
   * The user's own consent and preferences instead of the sample's (a first-time user: `{ consentVersion: null }`),
   * applied on first use and after every reset(). Checked: only fields the contract has (F02b).
   */
  user?: MockUser;
  /** Called with the user's consent and preferences after `POST /me/consent` or `PATCH /me/preferences`. */
  onUserChange?: (user: Required<MockUser>) => void;
}

export interface MockApi {
  /**
   * The current state, built at the mock's clock on first use after creation or reset(). Change it to set up a
   * test (`db.wallet.balanceSantim = 600`); read it through the mock each time, since reset() replaces it.
   */
  readonly db: MockDb;
  /** Every request, in arrival order (cleared by reset()). */
  readonly log: readonly LoggedRequest[];
  /** One handler per user-facing operation. */
  readonly handlers: HttpHandler[];
  /** The handler that makes an operation answer an error code (or fail as NETWORK). */
  scenario(name: ScenarioName, options?: ScenarioOptions): HttpHandler;
  /** Back to the sample data, an empty log and no stored Idempotency-Keys. */
  reset(): void;
  readonly baseUrl: string;
  /** MOCK_API_MARKER, for the mock-free check. */
  readonly marker: typeof MOCK_API_MARKER;
}

export function createMockApi(options: MockApiOptions = {}): MockApi {
  const now = options.now ?? (() => new Date());
  const baseUrl = (options.baseUrl ?? MOCK_BASE_URL).replace(/\/+$/, "");
  const liveUrl = options.liveUrl ?? MOCK_LIVE_URL;
  // Built on first use after creation or reset(), so the sample data follows the clock of the test that reads
  // it (fake timers set in beforeEach), not the moment the mock was created at import time.
  let db: MockDb | null = null;
  const current = () => (db ??= applyMockUser(createMockDb(now()), options.user));
  const log: LoggedRequest[] = [];
  const ctx: MockContext = {
    db: current,
    log,
    now,
    baseUrl,
    liveUrl,
    inFlight: new Map(),
    lost: new Map(),
    onUserChange: options.onUserChange && (() => options.onUserChange?.(mockUserOf(current()))),
  };
  const handlers = Object.values(createHandlers(ctx));

  return {
    get db() {
      return current();
    },
    log,
    handlers,
    scenario: (name, scenarioOptions) => scenarioHandler(ctx, name, scenarioOptions),
    reset() {
      db = null;
      log.length = 0;
      ctx.inFlight.clear();
      ctx.lost.clear();
    },
    baseUrl,
    marker: MOCK_API_MARKER,
  };
}

export { FIXTURE_IDS, OWN_PHONE, PLACEHOLDER_IMAGE_BASE, placeholderImageSvg } from "./fixtures";
export { OPERATIONS, USER_OPERATIONS, type UserOperation } from "./operations";
export {
  SCENARIOS,
  SCENARIO_NAMES,
  isScenarioName,
  type ScenarioName,
  type ScenarioOptions,
} from "./scenarios";
export { checkMockUser } from "./store";
export type { LoggedRequest, MockDb, MockUser, TopupOutcome } from "./store";

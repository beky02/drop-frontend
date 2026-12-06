// @drop/api/mocks — contract-true MSW mocks for every user-facing operation (F01c). Environment-neutral: the
// Node server is `@drop/api/mocks/node`, the browser worker `@drop/api/mocks/browser` (F01d). Never imported
// by @drop/api's main entry (entry.test.ts), so the mini-app's live build can't reach it.
import { getResponse, type HttpHandler } from "msw";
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

export { LOCAL_LIVE_PORT, LOCAL_LIVE_URL } from "./live-url";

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
  /**
   * The browser mock (F63, "Stay signed in"): a page load starts a fresh mock, so a refresh token an earlier page load
   * issued (numbered past this one's sessions) is honoured, as drop-backend honours a kept token. Node tests: off.
   */
  earlierPages?: boolean;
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
  /**
   * Answer one request from the mock without patching the network (MSW's `getResponse`): for a Node process that also
   * opens real sockets, e.g. F05b's live client on the real fake live server. Unhandled → a 500 naming it.
   */
  fetch(request: Request): Promise<Response>;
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
    earlierPages: options.earlierPages ?? false,
    inFlight: new Map(),
    repeats: new Map(),
    before: new Map(),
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
    fetch: async (request) => {
      const response = await getResponse(handlers, request);
      if (response) return response;
      // Loudly (review C4): a wrong base URL or path must not read as a refused answer that a test then waits out.
      const missing = `No mock answers ${request.method} ${request.url}`;
      console.error(`[mock] ${missing}`);
      return new Response(missing, { status: 500 });
    },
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

export {
  FIXTURE_IDS,
  OWN_PHONE,
  PLACEHOLDER_IMAGE_BASE,
  POLL_IDS,
  placeholderImageSvg,
} from "./fixtures";
/** The mock's one right login code (F33). */
export { MOCK_OTP_CODE } from "./areas/auth/store";
/** A fixture drop's public code, as the mock store gives it (F41: tests link by code). */
export { dropCode } from "./areas/drops/fixtures";
export { OPERATIONS, USER_OPERATIONS, type UserOperation } from "./operations";
export {
  SCENARIOS,
  SCENARIO_NAMES,
  isScenarioName,
  type ScenarioName,
  type ScenarioOptions,
} from "./scenarios";
export { mockHash, publicBid } from "./chain";
export { checkMockUser, closeDrop } from "./store";
/** H3's other four notice types, for tests and screens that draw every type (F32a; the sample holds four). */
export { otherTypeNotices } from "./areas/notifications/fixtures";
export type { DropClose, LoggedRequest, MockDb, MockUser, TopupOutcome } from "./store";

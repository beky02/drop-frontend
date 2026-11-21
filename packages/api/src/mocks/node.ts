// @drop/api/mocks/node — the mock server for Vitest (MSW's Node interceptor):
//
//   const mock = setupMockServer();
//   beforeAll(() => mock.listen()); afterEach(() => mock.reset()); afterAll(() => mock.close());
//   mock.use("bid:TOO_LATE");                   // until reset()
//   mock.use("join:NETWORK", { once: true });   // the next request only
//   mock.db.wallet.balanceSantim = 600;         // any state
//   mock.log                                    // every request: op, path, Idempotency-Key, body, status
import { setupServer } from "msw/node";
import { createMockApi, type MockApi, type MockApiOptions } from "./index";
import type { ScenarioName, ScenarioOptions } from "./scenarios";

export interface MockServer extends Omit<MockApi, "reset"> {
  readonly server: ReturnType<typeof setupServer>;
  /** Start intercepting. A request no handler answers fails (NETWORK) and is recorded in `unhandled`. */
  listen(): void;
  /** `"GET https://…"` for each request no handler answered since the last reset(). */
  readonly unhandled: readonly string[];
  close(): void;
  /** Apply a scenario on top of the mock server. */
  use(name: ScenarioName, options?: ScenarioOptions): void;
  /** Drop the scenarios and go back to the sample data with an empty log; throws if a request went unhandled. */
  reset(): void;
}

export function setupMockServer(options: MockApiOptions = {}): MockServer {
  const api = createMockApi(options);
  const server = setupServer(...api.handlers);
  const unhandled: string[] = [];
  return {
    get db() {
      return api.db;
    },
    log: api.log,
    handlers: api.handlers,
    baseUrl: api.baseUrl,
    marker: api.marker,
    scenario: api.scenario,
    fetch: api.fetch,
    server,
    unhandled,
    // A wrong base URL or path would otherwise read as NETWORK (G3) and let the test pass for the wrong reason.
    listen: () =>
      server.listen({
        onUnhandledFrame({ frame, defaults }) {
          const request = (frame as { data?: { request?: Request } }).data?.request;
          unhandled.push(request ? `${request.method} ${request.url}` : String(frame));
          defaults.error();
        },
      }),
    close: () => server.close(),
    use: (name, scenarioOptions) => server.use(api.scenario(name, scenarioOptions)),
    reset() {
      server.resetHandlers();
      api.reset();
      if (unhandled.length > 0) {
        const missed = unhandled.splice(0);
        throw new Error(`No mock handler answered: ${missed.join(", ")}`);
      }
    },
  };
}

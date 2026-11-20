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
  /** Start intercepting; a request no handler answers fails the test. */
  listen(): void;
  close(): void;
  /** Apply a scenario on top of the mock server. */
  use(name: ScenarioName, options?: ScenarioOptions): void;
  /** Drop the scenarios and go back to the sample data with an empty log. */
  reset(): void;
}

export function setupMockServer(options: MockApiOptions = {}): MockServer {
  const api = createMockApi(options);
  const server = setupServer(...api.handlers);
  return {
    get db() {
      return api.db;
    },
    log: api.log,
    handlers: api.handlers,
    baseUrl: api.baseUrl,
    scenario: api.scenario,
    server,
    listen: () => server.listen({ onUnhandledFrame: "error" }),
    close: () => server.close(),
    use: (name, scenarioOptions) => server.use(api.scenario(name, scenarioOptions)),
    reset() {
      server.resetHandlers();
      api.reset();
    },
  };
}

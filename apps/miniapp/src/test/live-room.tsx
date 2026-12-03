// Test helpers for the live room (F06a), never imported by app code: `/drop/live?code=` as the app mounts it — the
// app's API client and session, its QueryClient, its live store (the refetch after snapshots) on F05a's in-memory
// fake live server, I18nProvider and SessionGate — against the shared mock API, called directly (no interception, so
// fake timers drive everything). The copy as the app loads it (F21d, ./copy.tsx): `/drop/live`'s set unless the test
// names another page's, or "all" for a router over several screens.
import { MOCK_BASE_URL } from "@drop/api";
import {
  createMockApi,
  type MockApi,
  type ScenarioName,
  type ScenarioOptions,
} from "@drop/api/mocks";
import { I18nProvider, createLocaleStore, type Locale } from "@drop/i18n";
import { createLiveClient, type ChannelError, type DropMessage } from "@drop/live";
import type { FakeLive } from "@drop/live/testing";
import { FAKE_LIVE_URL } from "@drop/live/testing";
import { createSchemaValidator } from "@drop/live/validate";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import { Fragment, type ReactNode } from "react";
import { LiveRoute } from "../features/live/room-screen";
import { createAppApi } from "../lib/api";
import { AppLiveProvider, createAppLive, markDropChanged, refetchUserState } from "../lib/live";
import { PAGE_MESSAGES } from "../lib/page-messages";
import { createAppQueryClient } from "../lib/query-client";
import type { Session } from "../lib/session";
import { SessionGate } from "../lib/session-gate";
import type { ApiClient } from "@drop/api";
import { memoryStorage, problem } from "./app";
import { ForgetPreviousUser } from "./providers";
import { PageCopy, rootCopy, type TestCopy } from "./copy";

/** What a route under test is mounted with: the app's API client and session (no bid prompts since F28a: O38). */
export interface RouteDeps {
  api: ApiClient;
  session: Session;
}

export interface LiveRoomOptions {
  locale?: Locale;
  /** The contract validator on every message (development and mock builds); a live build has none. */
  devTools?: boolean;
  /** Hold a request (by path, without `/v1`) until the promise resolves. */
  delay?: (path: string) => Promise<void> | undefined;
  /** The mock API to answer with (default: a new one with the fake live server's ticket URL). */
  mock?: MockApi;
  /** This tab's sessionStorage (default: a new one): pass the same one again for a reload. */
  storage?: Storage;
  /** The route to mount (default `/drop/live`): the waiting room (F07a), or a test router over several. */
  route?: (deps: RouteDeps) => ReactNode;
  /** The page's copy (default `/drop/live`'s, strict): the route's own `PAGE_MESSAGES` set, or "all" for a router. */
  copy?: TestCopy;
  /** The telebirr bridge (default the mock's, inside telebirr): outside it the session is anonymous (F23a). */
  bridge?: () => ReturnType<typeof createMockTelebirr>;
  /** As the mock build runs (F26a): what drop-backend hasn't built yet reaches the mock (see app.ts `bootApp`). */
  mocked?: boolean;
}

/** One page load of the room (the caller sets `?code=` in its next/navigation mock first). */
export async function renderLiveRoom(
  fake: FakeLive,
  {
    locale = "en",
    devTools = true,
    delay,
    mock = createMockApi({ liveUrl: FAKE_LIVE_URL }),
    storage = memoryStorage(),
    route = (deps) => <LiveRoute {...deps} />,
    copy = PAGE_MESSAGES.live,
    bridge = createMockTelebirr,
    mocked = false,
  }: LiveRoomOptions = {},
) {
  /** Every request that left the app, in order: whose token it carried and its key (F06f SEC1). */
  const sent: { path: string; authorization: string | null; idempotencyKey: string | null }[] = [];
  /** The next `/me` answers 401 once: the start of a hand-over (`handOver`). */
  let refuseMe = false;
  const app = createAppApi({
    baseUrl: MOCK_BASE_URL,
    loadBridge: async () => bridge(),
    insideTelebirr: true, // the mock world's start (F33a D3): inside the mock telebirr, already signed in
    ...(mocked ? { startMocks: () => Promise.resolve() } : {}),
    storage: () => storage,
    send: async (request) => {
      const path = new URL(request.url).pathname.replace("/v1", "");
      sent.push({
        path,
        authorization: request.headers.get("Authorization"),
        idempotencyKey: request.headers.get("Idempotency-Key"),
      });
      await delay?.(path);
      if (refuseMe && path === "/me") {
        refuseMe = false;
        return problem(401, "UNAUTHENTICATED");
      }
      const response = await mock.fetch(request);
      // `Response.error()` (a NETWORK or LOST scenario) is what a failed fetch rejects with.
      if (response.type === "error") throw new TypeError("Failed to fetch");
      return response;
    },
  });
  const client = createAppQueryClient(app.session);
  const live = createAppLive({
    api: app.api,
    session: app.session,
    refetch: refetchUserState(client),
    dropChanged: markDropChanged(client), // as the app's (createMiniappLive; F66b item 9)
    devTools,
    loadValidator: async () => createSchemaValidator(),
    random: () => 0, // the ended refetch at once (its jitter is tested in lib/live.test.tsx)
    createClient: (options) =>
      createLiveClient({ ...options, WebSocket: fake.WebSocket, random: () => 0 }),
  });
  const store = createLocaleStore(() => memoryStorage());
  store.setLocale(locale);
  /** Each mount of the route: a new `n` unmounts the room and mounts it again (Back and forward). */
  const tree = (n: number) => (
    <QueryClientProvider client={client}>
      {/* Providers' hand-over rule (F02d): the previous identity's reads leave the cache, as in the app (F57: with
          lifetimes, a remount no longer reads them again on its own). */}
      <ForgetPreviousUser client={client} session={app.session}>
        <I18nProvider {...rootCopy(copy)} store={store}>
          <AppLiveProvider live={live}>
            <SessionGate session={app.session}>
              <PageCopy copy={copy}>
                <Fragment key={n}>{route({ api: app.api, session: app.session })}</Fragment>
              </PageCopy>
            </SessionGate>
          </AppLiveProvider>
        </I18nProvider>
      </ForgetPreviousUser>
    </QueryClientProvider>
  );
  let mounts = 0;
  const view = render(tree(mounts));
  await act(() => app.session.start());
  return {
    ...app,
    mock,
    client,
    live,
    view,
    storage,
    /**
     * Answer through a mock scenario (`bid:TOO_LATE`, `bid:NETWORK`…): in front of the mock's own handlers, as
     * `server.use()` prepends it, so a LOST scenario falls through to the mock server.
     */
    use(name: ScenarioName, options?: ScenarioOptions) {
      mock.handlers.unshift(mock.scenario(name, options));
    },
    sent,
    /** The room unmounted and mounted again on the same app: Back and forward, a hand-over's remount. */
    remount() {
      view.rerender(tree(++mounts));
    },
    /**
     * A hand-over (F02d): `/me` answers 401 once, the refresh is refused, and the session signs in again through
     * the mock telebirr as a new identity — as `userId` when given (another person), else the same user. The old
     * access token keeps working, so a request already on its way still lands (as `revocableSession` in app.ts).
     * Returns the request that starts it; the caller runs the timers until it settles.
     */
    handOver({ userId }: { userId?: string } = {}) {
      if (userId) mock.db.me.userId = userId;
      refuseMe = true;
      mock.handlers.unshift(mock.scenario("refresh:UNAUTHENTICATED", { once: true }));
      return app.api.GET("/me");
    },
  };
}

/** Every `sub` of the drop gets these messages (a snapshot, a `you`…): the room's starting point. */
export function serve(fake: FakeLive, dropId: string, messages: (DropMessage | ChannelError)[]) {
  fake.play({ name: "room", dropId, subReplies: [{ messages }], steps: [] });
}

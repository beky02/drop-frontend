// Test helpers for the live room (F06a), never imported by app code: `/drop/live?id=` as the app mounts it — the
// app's API client and session, its QueryClient, its live store (the refetch after snapshots) on F05a's in-memory
// fake live server, I18nProvider and SessionGate — against the shared mock API, called directly (no interception, so
// fake timers drive everything).
import { MOCK_BASE_URL } from "@drop/api";
import { createMockApi, type MockApi } from "@drop/api/mocks";
import { I18nProvider, createLocaleStore, type Locale } from "@drop/i18n";
import { createLiveClient, type DropMessage } from "@drop/live";
import type { FakeLive } from "@drop/live/testing";
import { FAKE_LIVE_URL } from "@drop/live/testing";
import { createSchemaValidator } from "@drop/live/validate";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import { LiveRoute } from "../features/live/live-room-screen";
import { createAppApi } from "../lib/api";
import { AppLiveProvider, createAppLive, refetchUserState } from "../lib/live";
import { createAppQueryClient } from "../lib/query-client";
import { SessionGate } from "../lib/session-gate";
import { memoryStorage } from "./app";

export interface LiveRoomOptions {
  locale?: Locale;
  /** The contract validator on every message (development and mock builds); a live build has none. */
  devTools?: boolean;
  /** Hold a request (by path, without `/v1`) until the promise resolves. */
  delay?: (path: string) => Promise<void> | undefined;
  /** The mock API to answer with (default: a new one with the fake live server's ticket URL). */
  mock?: MockApi;
}

/** One page load of the room (the caller sets `?id=` in its next/navigation mock first). */
export async function renderLiveRoom(
  fake: FakeLive,
  {
    locale = "en",
    devTools = true,
    delay,
    mock = createMockApi({ liveUrl: FAKE_LIVE_URL }),
  }: LiveRoomOptions = {},
) {
  const storage = memoryStorage();
  const app = createAppApi({
    baseUrl: MOCK_BASE_URL,
    loadBridge: async () => createMockTelebirr(),
    storage: () => storage,
    send: async (request) => {
      await delay?.(new URL(request.url).pathname.replace("/v1", ""));
      return mock.fetch(request);
    },
  });
  const client = createAppQueryClient(app.session);
  const live = createAppLive({
    api: app.api,
    session: app.session,
    refetch: refetchUserState(client),
    devTools,
    loadValidator: async () => createSchemaValidator(),
    createClient: (options) =>
      createLiveClient({ ...options, WebSocket: fake.WebSocket, random: () => 0 }),
  });
  const store = createLocaleStore(() => memoryStorage());
  store.setLocale(locale);
  const view = render(
    <QueryClientProvider client={client}>
      <I18nProvider store={store}>
        <AppLiveProvider live={live}>
          <SessionGate session={app.session}>
            <LiveRoute api={app.api} session={app.session} />
          </SessionGate>
        </AppLiveProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
  await act(() => app.session.start());
  return { ...app, mock, client, live, view };
}

/** Every `sub` of the drop gets these messages (a snapshot, a `you`…): the room's starting point. */
export function serve(fake: FakeLive, dropId: string, messages: DropMessage[]) {
  fake.play({ name: "room", dropId, subReplies: [{ messages }], steps: [] });
}

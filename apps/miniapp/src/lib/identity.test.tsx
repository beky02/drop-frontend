// F02d AC 2 and AC 3 end to end: when the session's identity changes, the live socket and every query answered for
// the previous token go at once. The real session against the shared mock API (MSW), the app's query client with
// forgetPreviousUser, the app's live store on F05a's in-memory fake socket, and a mounted screen that reads the wallet
// and follows a drop, as Home and the live room do.
import { queryKeys, walletQuery, type ApiClient } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { createLiveClient, useLiveDrop } from "@drop/live";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { createMockTelebirr, type MockTelebirr } from "@drop/telebirr/mock";
import { QueryClientProvider, useQuery, type QueryClient } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bootApp } from "../test/app";
import { AppLiveProvider, createAppLive, refetchUserState } from "./live";
import { createAppQueryClient, forgetPreviousUser } from "./query-client";
import type { Session } from "./session";
import { useSettledSession } from "./use-settled-session";

const DROP = "d0000000-0000-4000-8000-0000000a1700";

const mock = setupMockServer({ liveUrl: FAKE_LIVE_URL });
beforeAll(() => mock.listen());
afterAll(() => mock.close());

let fake: FakeLive;
const stops: (() => void)[] = [];
beforeEach(() => {
  fake = createFakeLive();
  const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
  fake.play({
    name: "room",
    dropId: DROP,
    subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
    steps: [],
  });
});
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  mock.reset();
});

/** One render of the screen: the session then, and the balance it showed. */
type Render = { status: string; identity: number; balance: number | null };

function Screen({
  api,
  session,
  renders,
}: {
  api: ApiClient;
  session: Session;
  renders: Render[];
}) {
  const { signedIn } = useSettledSession(session);
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  const { connection } = useLiveDrop(DROP);
  const balance = wallet.data?.balanceSantim ?? null;
  const { status, identity } = session.getSnapshot();
  renders.push({ status, identity, balance });
  return (
    <p>
      {connection} {balance ?? "no balance"}
    </p>
  );
}

/** The queries a screen may have cached: the first five were answered for the user's token, the last two weren't. */
const SEEDED = [
  queryKeys.me,
  queryKeys.dropMe(DROP),
  queryKeys.share(DROP, "am"),
  queryKeys.drops("live", true),
  queryKeys.drop(DROP, true),
  queryKeys.drops("live", false),
  queryKeys.drop(DROP, false),
] as const;
const PUBLIC = SEEDED.slice(5);
const seed = (queryClient: QueryClient) => {
  for (const key of SEEDED) queryClient.setQueryData(key, { seeded: true });
};
const cachedSeeds = (queryClient: QueryClient) =>
  SEEDED.filter((key) => queryClient.getQueryData(key) !== undefined);

/** The app as Providers wires it, mounted; resolves once the screen is live (and signed in, if it can). */
async function mount(bridge: MockTelebirr = createMockTelebirr()) {
  const app = bootApp({ bridge });
  const queryClient = createAppQueryClient(app.session);
  const live = createAppLive({
    api: app.api,
    session: app.session,
    refetch: refetchUserState(queryClient),
    devTools: false,
    createClient: (options) =>
      createLiveClient({ ...options, WebSocket: fake.WebSocket, random: () => 0 }),
  });
  stops.push(forgetPreviousUser(queryClient, app.session), () => live.getClient().close());
  const renders: Render[] = [];
  render(
    <QueryClientProvider client={queryClient}>
      <AppLiveProvider live={live}>
        <Screen api={app.api} session={app.session} renders={renders} />
      </AppLiveProvider>
    </QueryClientProvider>,
  );
  await act(() => app.session.start());
  await screen.findByText(/^live /);
  seed(queryClient);
  return { app, queryClient, renders };
}

const sockets = () => fake.connections.map((connection) => connection.state);
const tickets = () =>
  mock.log.filter((entry) => entry.op === "POST /live/ticket").map((entry) => entry.authenticated);
const expireSessions = () => {
  mock.db.auth.accessTokensValidFrom = mock.db.counters.session + 1;
};
/** The next request's refresh is refused: the session signs in again through telebirr. */
const refuseNextRefresh = () => {
  expireSessions();
  mock.use("refresh:UNAUTHENTICATED", { once: true });
};
/** The balances shown from the moment the hand-over began (the first render not signed in) after `from`. */
const shownSinceHandOver = (renders: Render[], from: number) => {
  const since = renders.slice(from);
  const start = since.findIndex((r) => r.status !== "signed-in");
  expect(start).toBeGreaterThanOrEqual(0);
  return since.slice(start).map((r) => r.balance);
};
/** Any request as the user: the wallet's refetch. */
const request = (queryClient: QueryClient) =>
  act(() => queryClient.refetchQueries({ queryKey: queryKeys.wallet }));

describe("a token refresh: the same identity", () => {
  it("keeps the socket and every cached query", async () => {
    const { app, queryClient } = await mount();
    const balance = mock.db.wallet.balanceSantim;
    expireSessions();
    await request(queryClient);
    expect(mock.log.map((entry) => `${entry.op} ${entry.status}`)).toContain(
      "POST /auth/refresh 200",
    );
    expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 0 });
    expect(sockets()).toEqual(["open"]);
    expect(cachedSeeds(queryClient)).toEqual(SEEDED);
    expect(screen.getByText(`live ${balance}`)).toBeInTheDocument();
  });
});

describe("a hand-over to another identity", () => {
  it("a refused refresh: the old socket closes, useLiveDrop resubscribes, the user's queries go, and the previous balance never renders again", async () => {
    const { app, queryClient, renders } = await mount();
    const previous = mock.db.wallet.balanceSantim;
    const next = previous + 12_300; // whoever signs in now
    mock.db.wallet.balanceSantim = next;
    const from = renders.length;
    refuseNextRefresh();
    await request(queryClient);
    await screen.findByText(`live ${next}`);

    expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    expect(sockets()).toEqual(["closed", "open"]);
    expect(fake.subs(DROP)).toBe(2);
    expect(tickets()).toEqual([true, true]);
    expect(cachedSeeds(queryClient)).toEqual(PUBLIC);
    const shown = shownSinceHandOver(renders, from);
    expect(shown).not.toContain(previous);
    expect(shown[0]).toBeNull(); // rendered while signing in, with nothing to show
  });

  it("a fall to anonymous: the same, and the new socket's ticket has no token", async () => {
    const bridge = createMockTelebirr();
    const { app, queryClient, renders } = await mount(bridge);
    const previous = mock.db.wallet.balanceSantim;
    const from = renders.length;
    refuseNextRefresh();
    bridge.isInTelebirr = () => false;
    await request(queryClient);
    await waitFor(() => expect(sockets()).toEqual(["closed", "open"]));
    await screen.findByText("live no balance");

    expect(app.session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 1 });
    expect(tickets()).toEqual([true, false]);
    expect(cachedSeeds(queryClient)).toEqual(PUBLIC);
    expect(shownSinceHandOver(renders, from)).not.toContain(previous);
  });

  it.each([
    ["anonymous", (bridge: MockTelebirr) => (bridge.isInTelebirr = () => false)],
    ["an error", (bridge: MockTelebirr) => (bridge.authOutcome = "failed")],
  ])(
    "a sign-in after %s: the spectator's socket is replaced by the user's",
    async (_, unavailable) => {
      const bridge = createMockTelebirr();
      const undo = { isInTelebirr: bridge.isInTelebirr, authOutcome: bridge.authOutcome };
      unavailable(bridge);
      const { app, queryClient } = await mount(bridge);
      expect(tickets()).toEqual([false]);
      Object.assign(bridge, undo);
      await act(() => app.session.retry());
      await screen.findByText(`live ${mock.db.wallet.balanceSantim}`);

      expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
      expect(sockets()).toEqual(["closed", "open"]);
      expect(tickets()).toEqual([false, true]);
      expect(cachedSeeds(queryClient)).toEqual(PUBLIC);
    },
  );
});

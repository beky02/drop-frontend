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
import { memo, useEffect, type ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bootApp, expireSessions, refuseNextRefresh } from "../test/app";
import { AppLiveProvider, createAppLive } from "./live";
import { createAppQueryClient, forgetPreviousUser } from "./query-client";
import type { Session } from "./session";
import { refetchUserState } from "./user-numbers";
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

/**
 * A reader that doesn't follow the session (a memoised balance chip, say): nothing re-renders it on a hand-over but
 * the cache itself (review Q2). Enabled throughout: its requests wait for a sign-in in progress.
 */
const Chip = memo(function Chip({
  api,
  session,
  renders,
}: {
  api: ApiClient;
  session: Session;
  renders: Render[];
}) {
  const wallet = useQuery(walletQuery(api));
  const balance = wallet.data?.balanceSantim ?? null;
  const { status, identity } = session.getSnapshot();
  renders.push({ status, identity, balance });
  return <span>chip {balance ?? "none"}</span>;
});

/**
 * The queries a screen may have cached: the first four were answered for the user's token, the last two are the
 * token-less public reads (B31; F64), every identity's alike.
 */
const SEEDED = [
  queryKeys.me,
  queryKeys.dropMe(DROP),
  queryKeys.myDrops("active"),
  queryKeys.myDrops("finished"),
  queryKeys.drops("live"),
  queryKeys.drop(DROP),
] as const;
const PUBLIC = SEEDED.slice(4);
const seed = (queryClient: QueryClient) => {
  for (const key of SEEDED) queryClient.setQueryData(key, { seeded: true });
};
const cachedSeeds = (queryClient: QueryClient) =>
  SEEDED.filter((key) => queryClient.getQueryData(key) !== undefined);

/**
 * The app as Providers wires it, mounted (the cache follows the session from an effect, after the screen's own
 * listeners); resolves once the screen is live and, when signed in, shows the balance.
 */
async function mount(bridge: MockTelebirr = createMockTelebirr(), { chip = false } = {}) {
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
  stops.push(() => live.getClient().close());
  const renders: Render[] = [];
  const chips: Render[] = [];
  /** Providers' effect: a parent's, so it subscribes after everything below it, as in the app. */
  function Root({ children }: { children: ReactNode }) {
    useEffect(() => forgetPreviousUser(queryClient, app.session), []);
    return children;
  }
  render(
    <QueryClientProvider client={queryClient}>
      <Root>
        <AppLiveProvider live={live}>
          <Screen api={app.api} session={app.session} renders={renders} />
          {chip && <Chip api={app.api} session={app.session} renders={chips} />}
        </AppLiveProvider>
      </Root>
    </QueryClientProvider>,
  );
  await act(() => app.session.start());
  const signedIn = app.session.getSnapshot().status === "signed-in";
  // Signed out there is no socket (0.13.0: no spectator tickets), so nothing goes live.
  await screen.findByText(
    signedIn ? `live ${mock.db.wallet.balanceSantim}` : "connecting no balance",
  );
  seed(queryClient);
  return { app, queryClient, live, renders, chips };
}

const sockets = () => fake.connections.map((connection) => connection.state);
const tickets = () =>
  mock.log.filter((entry) => entry.op === "POST /live/ticket").map((entry) => entry.authenticated);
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
    expireSessions(mock);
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
    const { app, queryClient, renders, chips } = await mount(undefined, { chip: true });
    const previous = mock.db.wallet.balanceSantim;
    await screen.findByText(`chip ${previous}`);
    const next = previous + 12_300; // whoever signs in now
    mock.db.wallet.balanceSantim = next;
    const from = renders.length;
    const fromChip = chips.length;
    refuseNextRefresh(mock);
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
    // A reader the session doesn't re-render is told by the cache (review Q2), then reads the next identity's.
    await screen.findByText(`chip ${next}`);
    expect(chips.slice(fromChip).map((r) => r.balance)).not.toContain(previous);
  });

  // 0.13.0 (B21): no spectator tickets: signed out, the new client asks for none and opens no socket.
  it("a fall to anonymous: the same, and the new client asks for no ticket (no spectators)", async () => {
    const bridge = createMockTelebirr();
    const { app, queryClient, renders, live } = await mount(bridge);
    const previous = mock.db.wallet.balanceSantim;
    const from = renders.length;
    refuseNextRefresh(mock);
    bridge.isInTelebirr = () => false;
    await request(queryClient);
    await waitFor(() => expect(sockets()).toEqual(["closed"]));
    await screen.findByText("connecting no balance");

    expect(app.session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 1 });
    // The new client's one ticket waited for the session, which settled signed out (a 401): then it waits for one.
    await waitFor(() => expect(live.getClient().view(DROP).stopped).toBe("noSession"));
    expect(tickets()).toEqual([true, false]);
    expect(cachedSeeds(queryClient)).toEqual(PUBLIC);
    expect(shownSinceHandOver(renders, from)).not.toContain(previous);
  });

  it.each([
    ["anonymous", (bridge: MockTelebirr) => (bridge.isInTelebirr = () => false)],
    ["an error", (bridge: MockTelebirr) => (bridge.authOutcome = "failed")],
  ])(
    "a sign-in after %s: no socket before it (0.13.0: no spectators), then the user's, whose ticket waits for the sign-in",
    async (_, unavailable) => {
      const bridge = createMockTelebirr();
      const undo = { isInTelebirr: bridge.isInTelebirr, authOutcome: bridge.authOutcome };
      unavailable(bridge);
      const { app, queryClient, live } = await mount(bridge);
      // Its ticket waited for the session, which settled without one (a 401): then no socket, no retry.
      await waitFor(() => expect(live.getClient().view(DROP).stopped).toBe("noSession"));
      expect(tickets()).toEqual([false]);
      expect(sockets()).toEqual([]);
      Object.assign(bridge, undo);
      // telebirr takes its time: the new client subscribes and asks for a ticket meanwhile (review L2).
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      const getAuthCode = bridge.getAuthCode.bind(bridge);
      bridge.getAuthCode = async () => {
        await held;
        return getAuthCode();
      };
      const retried = app.session.retry();
      await waitFor(() =>
        // The mount's refused ticket; the new client's waits inside the sign-in (not sent yet).
        expect(app.sent.filter((r) => r.path === "/live/ticket")).toHaveLength(1),
      );
      expect(live.getClient().view(DROP).connection).toBe("connecting");
      expect(sockets()).toEqual([]);
      release();
      await act(() => retried);
      await screen.findByText(`live ${mock.db.wallet.balanceSantim}`);

      expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
      expect(sockets()).toEqual(["open"]);
      expect(tickets()).toEqual([false, true]);
      expect(cachedSeeds(queryClient)).toEqual(PUBLIC);
    },
  );
});

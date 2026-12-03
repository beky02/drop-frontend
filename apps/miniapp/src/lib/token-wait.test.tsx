// F05d end to end: the wait for a token always ends, and a slow token isn't a dead network. The app's real session,
// API client, live store and live client on fake timers; only the network, telebirr and the socket are fakes. The
// fake network ignores aborts for the auth requests, as a step that can't be cancelled does (getAuthCode).
import { createLiveClient, useLiveDrop } from "@drop/live";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStorage, problem } from "../test/app";
import { createAppApi } from "./api";
import { AppLiveProvider, createAppLive } from "./live";
import { SESSION_STORAGE_KEY, SESSION_TIMING } from "./session";

const DROP = "d0000000-0000-4000-8000-0000000a1700";

let fake: FakeLive;
const stops: (() => void)[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 22, 17, 36, 40));
  fake = createFakeLive();
});
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.useRealTimers();
});

const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const never = <T,>() => new Promise<T>(() => {});
const after = <T,>(ms: number, value: () => T) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(value()), ms));
const issue = (name: string) =>
  Response.json({
    accessToken: `A-${name}`,
    refreshToken: `R-${name}`,
    expiresIn: 900,
    consentRequired: false,
  });
/** No answer on the network: like fetch, it ends only with its abort. */
const hung = (request: Request) =>
  new Promise<Response>((_, reject) =>
    request.signal.addEventListener("abort", () =>
      reject(new DOMException("The operation was aborted.", "AbortError")),
    ),
  );
/** An answer whose headers arrive and whose body never ends. */
const stalledBody = () =>
  new Response(new ReadableStream({ start() {} }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

interface World {
  /** A session from a reload, its access token expired. */
  stored?: boolean;
  code?: (call: number) => Promise<string>;
  exchange?: (call: number) => Promise<Response>;
  refresh?: () => Promise<Response>;
  /** Any other request, answered here instead. */
  answer?: (
    path: string,
    bearer: string | null,
    request: Request,
  ) => Response | Promise<Response> | undefined;
}

/** The app at a cold start, with a screen following a drop unless `follow` is false. */
async function open(world: World, { follow = true } = {}) {
  const storage = memoryStorage();
  if (world.stored) {
    const session = { accessToken: "A-old", refreshToken: "R-old", consentRequired: false };
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }
  const requests: { path: string; bearer: string | null; request: Request }[] = [];
  let codes = 0;
  let exchanges = 0;
  const send = async (request: Request): Promise<Response> => {
    if (request.signal.aborted) throw new DOMException("aborted", "AbortError"); // fetch sends nothing
    const path = new URL(request.url).pathname.replace("/v1", "");
    const bearer = request.headers.get("Authorization");
    requests.push({ path, bearer, request });
    if (path === "/auth/refresh") return world.refresh?.() ?? issue("refreshed");
    if (path === "/auth/telebirr") return world.exchange?.(++exchanges) ?? issue("login");
    const answered = world.answer?.(path, bearer, request);
    if (answered) return answered;
    if (bearer === "Bearer A-old") return problem(401, "UNAUTHENTICATED");
    if (path !== "/live/ticket") return Response.json({});
    const expiresAt = new Date(Date.now() + 60_000).toISOString();
    return Response.json({ ticket: `ticket-${requests.length}`, url: FAKE_LIVE_URL, expiresAt });
  };
  const app = createAppApi({
    baseUrl: "http://api.test/v1",
    storage: () => storage,
    send,
    insideTelebirr: true, // inside a telebirr that signs in by itself (F33a D3)
    loadBridge: async () => ({
      isInTelebirr: () => true,
      getAuthCode: () => (world.code ?? (async () => "test-code"))(++codes),
      pay: async () => "success" as const,
      close: () => {},
    }),
  });
  void app.session.start();

  /** Every connection the screen rendered. */
  const shown: string[] = [];
  if (follow) {
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const live = createAppLive({
      api: app.api,
      session: app.session,
      refetch: () => {},
      devTools: false,
      createClient: (options) =>
        createLiveClient({ ...options, WebSocket: fake.WebSocket, random: () => 0 }),
    });
    stops.push(() => live.getClient().close());
    function Room() {
      shown.push(useLiveDrop(DROP).connection);
      return null;
    }
    render(
      <AppLiveProvider live={live}>
        <Room />
      </AppLiveProvider>,
    );
  }
  await run(0);
  const sent = (path: string) => requests.filter((r) => r.path === path);
  return { ...app, sent, shown, codes: () => codes };
}

describe("a wait that never ended (F05d AC 1, AC 3)", () => {
  it("telebirr never answers: the sign-in error at 60 s, requests settle, and a late code is never sent", async () => {
    let lateCode = (_code: string) => {};
    const app = await open({
      code: (call) =>
        call === 1
          ? new Promise<string>((resolve) => (lateCode = resolve))
          : Promise.resolve("new"),
    });
    const wallet = vi.fn();
    void app.api.GET("/wallet").then(wallet, wallet);

    await run(59_999);
    expect(app.session.getSnapshot().status).toBe("signing-in");
    expect(wallet).not.toHaveBeenCalled();
    expect(app.shown).not.toContain("offline");
    await run(1);
    expect(app.session.getSnapshot()).toMatchObject({ status: "error", error: "failed" });
    expect(wallet).toHaveBeenCalled();
    await run(100);
    expect(app.shown.at(-1)).toBe("live"); // as a spectator
    expect(app.sent("/live/ticket").map((r) => r.bearer)).toEqual([null]);

    lateCode("too-late");
    await run(0);
    expect(app.sent("/auth/telebirr")).toEqual([]);

    act(() => void app.session.retry()); // publishes at once: the live store rebuilds
    await run(0);
    expect(app.session.getSnapshot().status).toBe("signed-in");
    expect(app.codes()).toBe(2);
  });

  it.each([
    ["sends no answer", () => never<Response>()],
    ["never ends its answer's body", async () => stalledBody()],
  ])(
    "the exchange never answers: %s → the offline error at 20 s, and Try again works",
    async (_, hung) => {
      const app = await open({ exchange: async (call) => (call === 1 ? hung() : issue("login")) });
      const wallet = vi.fn();
      void app.api.GET("/wallet").then(wallet, wallet);

      await run(19_999);
      expect(app.session.getSnapshot().status).toBe("signing-in");
      expect(wallet).not.toHaveBeenCalled();
      await run(1);
      expect(app.session.getSnapshot()).toMatchObject({ status: "error", error: "offline" });
      expect(app.sent("/auth/telebirr")[0]!.request.signal.aborted).toBe(true);
      expect(wallet).toHaveBeenCalled();
      await run(100);
      expect(app.shown.at(-1)).toBe("live"); // as a spectator
      expect(app.sent("/live/ticket").map((r) => r.bearer)).toEqual([null]);

      act(() => void app.session.retry()); // publishes at once: the live store rebuilds
      await run(0);
      expect(app.session.getSnapshot().status).toBe("signed-in");
      expect(app.codes()).toBe(2);
    },
  );

  it("the refresh never answers, nor its one retry: offline at 2 × 12 s, then a new sign-in, live on its token; a late answer is ignored", async () => {
    let lateAnswer = (_response: Response) => {};
    const app = await open({
      stored: true,
      refresh: () => new Promise<Response>((resolve) => (lateAnswer = resolve)),
    });
    // Each refresh request ends at 12 s and a lost answer is retried once, at once (0.13.37, F68).
    await run(2 * SESSION_TIMING.refreshRequestMs - 1);
    expect(app.shown.at(-1)).toBe("connecting");
    await run(1);
    expect(app.sent("/auth/refresh").map((r) => r.request.signal.aborted)).toEqual([true, true]);
    expect(app.shown.at(-1)).toBe("offline");
    expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 0 });

    await run(600); // the next attempt's 401: no third refresh, a new code
    expect(app.sent("/auth/refresh")).toHaveLength(2);
    expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    expect(app.shown.at(-1)).toBe("live");
    expect(app.sent("/live/ticket").at(-1)!.bearer).toBe("Bearer A-login");

    lateAnswer(issue("too-late"));
    await run(0);
    await expect(app.session.getToken()).resolves.toBe("A-login");
  });

  it("auth steps that answer leave no timer behind", async () => {
    const signedIn = await open({}, { follow: false });
    expect(signedIn.session.getSnapshot().status).toBe("signed-in");
    expect(vi.getTimerCount()).toBe(0);

    const refreshed = await open({ stored: true }, { follow: false });
    void refreshed.api.GET("/wallet");
    await run(0);
    expect(refreshed.sent("/auth/refresh")).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("a slow token isn't a dead network (F05d AC 3)", () => {
  it("a sign-in that takes 13 s: live when it arrives, never offline, one ticket with its token", async () => {
    const app = await open({ code: () => after(13_000, () => "test-code") });
    await run(13_100);
    expect(app.shown).not.toContain("offline");
    expect(app.shown.at(-1)).toBe("live");
    expect(app.sent("/live/ticket").map((r) => r.bearer)).toEqual(["Bearer A-login"]);
    expect(fake.connections).toHaveLength(1);
  });

  it("a refresh that takes 11 s (under its 12 s, F68): live when it arrives, never offline, the ticket sent again with its token", async () => {
    const app = await open({
      stored: true,
      refresh: () => after(11_000, () => issue("refreshed")),
    });
    await run(11_100);
    expect(app.shown).not.toContain("offline");
    expect(app.shown.at(-1)).toBe("live");
    expect(app.sent("/live/ticket").map((r) => r.bearer)).toEqual([
      "Bearer A-old",
      "Bearer A-refreshed",
    ]);
    expect(fake.connections).toHaveLength(1);
  });
});

describe("the ticket's timeout through the app (F05e AC 4)", () => {
  it("a hung ticket is abandoned at 10 s through the app (S2)", async () => {
    const app = await open({
      answer: (path, _bearer, request) => (path === "/live/ticket" ? hung(request) : undefined),
    });
    await run(9_999);
    const first = app.sent("/live/ticket")[0]!;
    expect(first.request.signal.aborted).toBe(false);
    expect(app.shown).not.toContain("offline");
    await run(1);
    expect(first.request.signal.aborted).toBe(true);
    expect(app.shown.at(-1)).toBe("offline");
  });

  it.each([
    [6100, 800, 4000],
    [9050, 600, 1000],
    [100, 9400, 4000],
  ])(
    "a slow 401 (%i ms), a refresh (%i ms) and a resend (%i ms): live, never offline (F05f L1)",
    async (first, refresh, resend) => {
      /** Answers after `ms`, unless aborted first (as fetch does). */
      const slow = (request: Request, ms: number, value: () => Response) =>
        Promise.race([hung(request), after(ms, value)]);
      const app = await open({
        stored: true,
        refresh: () => after(refresh, () => issue("refreshed")),
        answer: (path, bearer, request) =>
          path !== "/live/ticket"
            ? undefined
            : bearer === "Bearer A-old"
              ? slow(request, first, () => problem(401, "UNAUTHENTICATED"))
              : slow(request, resend, () =>
                  Response.json({
                    ticket: "ticket-late",
                    url: FAKE_LIVE_URL,
                    expiresAt: new Date(Date.now() + 60_000).toISOString(),
                  }),
                ),
      });
      await run(first + refresh + resend + 100);
      expect(app.shown).not.toContain("offline");
      expect(app.shown.at(-1)).toBe("live");
      expect(fake.connections).toHaveLength(1);
    },
  );

  it("a hung resend is abandoned 10 s after the refresh it waited for", async () => {
    const app = await open({
      stored: true,
      refresh: () => after(11_000, () => issue("refreshed")), // under the refresh's 12 s (F68)
      answer: (path, bearer, request) =>
        path === "/live/ticket" && bearer === "Bearer A-refreshed" ? hung(request) : undefined,
    });
    await run(20_999);
    expect(app.shown).not.toContain("offline");
    await run(1);
    expect(app.shown.at(-1)).toBe("offline");
  });
});

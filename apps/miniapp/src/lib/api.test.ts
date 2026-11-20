import { MOCK_BASE_URL, toProblem, unwrap } from "@drop/api";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppApi } from "./api";

const LIVE = "https://api.example.test/v1";
const me = { handle: "Selam_42" };

/** A startMocks the test opens when it wants, counting its calls. */
function controllableStart() {
  let open!: () => void;
  let fail!: (error: Error) => void;
  const calls = { count: 0 };
  const start = vi.fn(() => {
    calls.count += 1;
    return new Promise<void>((resolve, reject) => {
      open = resolve;
      fail = reject;
    });
  });
  return { start, open: () => open(), fail: (e: Error) => fail(e), calls };
}

function stubFetch() {
  const fetch = vi.fn(async (request: Request) => {
    void request;
    return Response.json(me);
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("the mini-app's API client", () => {
  it("mock mode: the first request starts the mocks and is sent only once they are ready", async () => {
    const fetch = stubFetch();
    const mocks = controllableStart();
    const { api } = createAppApi({ mode: "mock", liveBaseUrl: LIVE, startMocks: mocks.start });

    const first = unwrap(api.GET("/me"));
    const second = unwrap(api.GET("/me"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mocks.start).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled(); // nothing leaves before the worker answers

    mocks.open();
    await expect(first).resolves.toEqual(me);
    await expect(second).resolves.toEqual(me);
    expect(fetch.mock.calls.map(([request]) => request.url)).toEqual([
      `${MOCK_BASE_URL}/me`,
      `${MOCK_BASE_URL}/me`,
    ]);
    expect(mocks.start).toHaveBeenCalledTimes(1);
  });

  it("a failed start fails the request without sending it, and the next request tries again", async () => {
    const fetch = stubFetch();
    const mocks = controllableStart();
    const { api } = createAppApi({ mode: "mock", liveBaseUrl: LIVE, startMocks: mocks.start });

    const failed = unwrap(api.GET("/me")).catch((error: unknown) => error);
    await new Promise((resolve) => setTimeout(resolve, 0));
    mocks.fail(new Error("no service worker"));
    expect(toProblem(await failed).code).toBe("UNKNOWN");
    expect(fetch).not.toHaveBeenCalled();

    const retried = unwrap(api.GET("/me"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mocks.start).toHaveBeenCalledTimes(2);
    mocks.open();
    await expect(retried).resolves.toEqual(me);
  });

  it("live mode never starts the mocks and uses the configured base URL", async () => {
    const fetch = stubFetch();
    const mocks = controllableStart();
    const { api, ready } = createAppApi({
      mode: "live",
      liveBaseUrl: LIVE,
      startMocks: mocks.start,
    });

    await ready();
    await unwrap(api.GET("/me"));
    expect(mocks.start).not.toHaveBeenCalled();
    expect(fetch.mock.calls[0]?.[0].url).toBe(`${LIVE}/me`);
  });

  it("API_MODE is mock only when NEXT_PUBLIC_API_MODE says so", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "mock");
    expect((await import("./api")).API_MODE).toBe("mock");
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_API_MODE", "live");
    expect((await import("./api")).API_MODE).toBe("live");
  });
});

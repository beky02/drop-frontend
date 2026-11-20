import { MOCK_BASE_URL, toProblem, unwrap } from "@drop/api";
import { createTelebirrBridge } from "@drop/telebirr";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppApi } from "./api";

const LIVE = "https://api.example.test/v1";
const me = { handle: "Selam_42" };
/** Outside telebirr: no session, so these requests go out without a sign-in first. */
const loadBridge = async () => createTelebirrBridge(undefined);

/** A startMocks the test opens (or fails) when it wants. */
function controllableStart() {
  let open: (() => void) | undefined;
  let fail: ((error: Error) => void) | undefined;
  const start = vi.fn(
    () =>
      new Promise<void>((resolve, reject) => {
        open = resolve;
        fail = reject;
      }),
  );
  return { start, open: () => open?.(), fail: (error: Error) => fail?.(error) };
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
  it("mock mode: the first request starts the mocks and is sent only once they are ready; they start only once", async () => {
    const fetch = stubFetch();
    const mocks = controllableStart();
    const { api } = createAppApi({ baseUrl: MOCK_BASE_URL, startMocks: mocks.start, loadBridge });

    const first = unwrap(api.GET("/me"));
    const second = unwrap(api.GET("/me"));
    await vi.waitFor(() => expect(mocks.start).toHaveBeenCalledTimes(1));
    expect(fetch).not.toHaveBeenCalled(); // both wait on the start: nothing leaves before the worker answers

    mocks.open();
    await expect(first).resolves.toEqual(me);
    await expect(second).resolves.toEqual(me);
    await expect(unwrap(api.GET("/me"))).resolves.toEqual(me); // after a successful start
    expect(mocks.start).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls.map(([request]) => request.url)).toEqual(
      Array(3).fill(`${MOCK_BASE_URL}/me`),
    );
  });

  it("a failed start fails the request without sending it, and the next request tries again", async () => {
    const fetch = stubFetch();
    const mocks = controllableStart();
    const { api } = createAppApi({ baseUrl: MOCK_BASE_URL, startMocks: mocks.start, loadBridge });

    const failed = unwrap(api.GET("/me")).catch((error: unknown) => error);
    await vi.waitFor(() => expect(mocks.start).toHaveBeenCalledTimes(1));
    mocks.fail(new Error("no service worker"));
    expect(toProblem(await failed).code).toBe("UNKNOWN");
    expect(fetch).not.toHaveBeenCalled();

    const retried = unwrap(api.GET("/me"));
    await vi.waitFor(() => expect(mocks.start).toHaveBeenCalledTimes(2));
    mocks.open();
    await expect(retried).resolves.toEqual(me);
  });

  it("live mode (no startMocks) never waits and uses its base URL", async () => {
    const fetch = stubFetch();
    const { api, ready } = createAppApi({ baseUrl: LIVE, loadBridge });

    await ready();
    await unwrap(api.GET("/me"));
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

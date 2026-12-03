// F21c's drop from the URL, and F25's `?code=` links resolved through `GET /drops/by-code/{code}`.
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { Suspense, createElement, type ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ApiError, MOCK_BASE_URL, createApiClient, dropQuery, type ApiClient } from "@drop/api";
import { bootApp } from "../test/app";
import { dropFromParams, useDropId, useV1DropId } from "./use-drop-id";
import type { Session, SessionSnapshot } from "./session";

let search = new URLSearchParams();
const replace = vi.fn();
let pathname = "/drop/";
vi.mock("next/navigation", () => ({
  useSearchParams: () => search,
  usePathname: () => pathname,
  useRouter: () => ({ replace }),
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  replace.mockReset();
  pathname = "/drop/";
});
afterAll(() => mock.close());

/** A session that has settled (the lookup waits for it, F57b): signed out, or signed in with a token. */
function settledSession(status: "anonymous" | "signed-in"): Session {
  const snapshot = { status, consentRequired: false, identity: 1 } as SessionSnapshot;
  return { subscribe: () => () => {}, getSnapshot: () => snapshot } as unknown as Session;
}
const anonymous = settledSession("anonymous");

const ID = "0b7a1c2e-4d5f-4a6b-8c9d-0e1f2a3b4c5d";
const at = (query: string) => {
  search = new URLSearchParams(query);
};
const galaxyCode = () => mock.db.drops[FIXTURE_IDS.galaxy]!.code!;

/** A mock-mode client (no `x-implemented` gate: the mocks answer B19's by-code), logging what it sent. */
function mockModeApi() {
  const sent: { path: string; authorization: string | null }[] = [];
  const api = createApiClient({
    baseUrl: MOCK_BASE_URL,
    getToken: () => "token",
    fetch: (request) => {
      sent.push({
        path: new URL(request.url).pathname.replace("/v1", ""),
        authorization: request.headers.get("Authorization"),
      });
      return globalThis.fetch(request);
    },
  });
  return { api, sent };
}

function setup() {
  const app = mockModeApi();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  const byCode = () => app.sent.filter((s) => s.path.startsWith("/drops/by-code/"));
  return { app, wrapper, byCode };
}

describe("useDropId (F21c; F25 resolves ?code= in it)", () => {
  // F41: links are by code only; an old shared ?id= link reads the drop, then is the same page by its ?code=.
  it("an old ?id= link: the drop is read, then the same page by its ?code= (other params kept, no id)", async () => {
    const { app, wrapper, byCode } = setup();
    pathname = "/drop/live/";
    at(`id=${FIXTURE_IDS.galaxy}&sheet=join`);
    const { result, rerender } = renderHook(() => useDropId(app.api, anonymous), { wrapper });
    expect(result.current).toEqual({ kind: "resolving" });
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(`/drop/live/?code=${galaxyCode()}&sheet=join`),
    );
    expect(result.current).toEqual({ kind: "resolving" }); // never the page by its id
    expect(byCode()).toHaveLength(0);
    rerender(); // a render more replaces nothing again (review Q7)
    expect(replace).toHaveBeenCalledTimes(1);
  });

  // F41 security SEC1: the new URL is a path of the app's own, whatever the router says the path is.
  it("an old ?id= link on a path that would leave the app (//host): not available, no request, no redirect", async () => {
    for (const path of ["//evil.example/drop/live/", "/\\evil.example/drop/live/"]) {
      const { app, wrapper } = setup();
      replace.mockReset();
      pathname = path;
      at(`id=${FIXTURE_IDS.galaxy}`);
      const { result } = renderHook(() => useDropId(app.api, anonymous), { wrapper });
      expect(result.current).toEqual({ kind: "unavailable" });
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(result.current).toEqual({ kind: "unavailable" });
      expect(replace).not.toHaveBeenCalled();
    }
  });

  it("an old ?id= link to no drop: not found, no redirect", async () => {
    const { app, wrapper } = setup();
    at(`id=${ID}`);
    const { result } = renderHook(() => useDropId(app.api, anonymous), { wrapper });
    await waitFor(() => expect(result.current).toEqual({ kind: "unavailable" }));
    expect(replace).not.toHaveBeenCalled();
  });

  it("an old ?id= link while offline: the lookup's offline error, which reads it again", async () => {
    const { app, wrapper } = setup();
    mock.use("drop:NETWORK", { once: true });
    at(`id=${FIXTURE_IDS.galaxy}`);
    const { result } = renderHook(() => useDropId(app.api, anonymous), { wrapper });
    await waitFor(() => expect(result.current).toMatchObject({ kind: "error", offline: true }));
    act(() => (result.current as { retry: () => void }).retry());
    await waitFor(() => expect(replace).toHaveBeenCalledWith(`/drop/?code=${galaxyCode()}`));
  });

  it("no ?id= and no ?code= is no drop", () => {
    const { app, wrapper } = setup();
    at("sheet=join");
    expect(renderHook(() => useDropId(app.api, anonymous), { wrapper }).result.current).toEqual({
      kind: "none",
    });
  });

  it("an ?id= that isn't a drop id is not available", () => {
    for (const id of ["demo-drop", "", `${ID}x`]) {
      expect(dropFromParams(new URLSearchParams({ id }))).toEqual({ kind: "unavailable" });
    }
  });

  it.each([
    ["as given", (code: string) => code],
    ["lower case", (code: string) => code.toLowerCase()],
    ["without DR-", (code: string) => code.slice(3)],
    ["lower case without dr-", (code: string) => code.slice(3).toLowerCase()],
  ])("a ?code= %s resolves to its drop: resolving, then the id", async (_, spell) => {
    const { app, wrapper, byCode } = setup();
    at(`code=${encodeURIComponent(spell(galaxyCode()))}`);
    const { result } = renderHook(() => useDropId(app.api, anonymous), { wrapper });
    expect(result.current).toEqual({ kind: "resolving" });
    await waitFor(() =>
      expect(result.current).toEqual({ kind: "id", id: FIXTURE_IDS.galaxy, code: galaxyCode() }),
    );
    // Asked once, by the code the API keys (upper case, with DR-), without a token.
    expect(byCode().map((s) => [s.path, s.authorization])).toEqual([
      [`/drops/by-code/${galaxyCode()}`, null],
    ]);
  });

  it("a ?code= no drop has is not available (404)", async () => {
    const { app, wrapper, byCode } = setup();
    at("code=DR-ZZZZZ");
    const { result } = renderHook(() => useDropId(app.api, anonymous), { wrapper });
    await waitFor(() => expect(result.current).toEqual({ kind: "unavailable" }));
    expect(byCode()).toHaveLength(1);
  });

  it("a ?code= that can't be a code is not available, with no request", () => {
    const { app, wrapper, byCode } = setup();
    at("code=DR-7KQ2");
    expect(renderHook(() => useDropId(app.api, anonymous), { wrapper }).result.current).toEqual({
      kind: "unavailable",
    });
    expect(byCode()).toHaveLength(0);
  });

  it("a ?code= that can't be looked up (offline) is an error the page can retry, not 'not available'", async () => {
    const { app, wrapper, byCode } = setup();
    mock.use("dropByCode:NETWORK", { once: true });
    at(`code=${galaxyCode()}`);
    const { result } = renderHook(() => useDropId(app.api, anonymous), { wrapper });
    await waitFor(() => expect(result.current.kind).toBe("error"));
    // Offline, so the page shows G3, not the generic error (F12a Q2).
    expect(result.current).toMatchObject({ kind: "error", offline: true });
    // Back online: Try again looks it up once more and opens the drop.
    act(() => (result.current as { retry: () => void }).retry());
    await waitFor(() =>
      expect(result.current).toEqual({ kind: "id", id: FIXTURE_IDS.galaxy, code: galaxyCode() }),
    );
    expect(byCode()).toHaveLength(2);
  });

  it("a lookup the server refused is an error that isn't offline: the generic error (F12a Q2)", async () => {
    const { app, wrapper } = setup();
    mock.use("dropByCode:FORBIDDEN", { once: true });
    at(`code=${galaxyCode()}`);
    const { result } = renderHook(() => useDropId(app.api, anonymous), { wrapper });
    await waitFor(() => expect(result.current.kind).toBe("error"));
    expect(result.current).toMatchObject({ kind: "error", offline: false });
  });

  it("a ?code= the live gate refuses (NOT_AVAILABLE_YET) is not available, not an error, and nothing is sent", async () => {
    // F12a Q4. 0.13.7 built by-code, so the contract's own marks no longer refuse it: this answer throws what the live
    // gate (`notImplementedGate`) throws for a marked operation, before the request leaves.
    const { app, wrapper, byCode } = setup();
    app.api.use({
      onRequest({ request }) {
        if (new URL(request.url).pathname.includes("/drops/by-code/")) {
          throw new ApiError({
            code: "NOT_AVAILABLE_YET",
            key: "GET /drops/by-code/{code}",
            task: "B19",
          });
        }
        return request;
      },
    });
    at(`code=${galaxyCode()}`);
    const { result } = renderHook(() => useDropId(app.api, anonymous), { wrapper });
    expect(result.current).toEqual({ kind: "resolving" });
    await waitFor(() => expect(result.current).toEqual({ kind: "unavailable" }));
    expect(byCode()).toHaveLength(0);
  });

  // 0.13.7 (B19a) built by-code, so a live build sends it now. Paths are logged: only text that reads as a code leaves,
  // and only in its normal form (F23b AC 3).
  const byCodeSent = (sent: { path: string }[]) =>
    sent.filter((request) => request.path.includes("/drops/by-code/")).map((r) => r.path);

  it("live mode: a typed code (any case, spaces, no DR-) is sent normalised, and opens the drop", async () => {
    const live = bootApp(); // the app's live wiring: the contract's marks gate what isn't built
    const { wrapper } = setup();
    const code = galaxyCode();
    at(`code=${encodeURIComponent(` ${code.slice(3).toLowerCase()} `)}`);
    const { result } = renderHook(() => useDropId(live.api, anonymous), { wrapper });
    await waitFor(() =>
      expect(result.current).toEqual({ kind: "id", id: FIXTURE_IDS.galaxy, code: galaxyCode() }),
    );
    expect(byCodeSent(live.sent)).toEqual([
      expect.stringMatching(new RegExp(`/drops/by-code/${code}$`)),
    ]);
  });

  it("live mode: text that isn't a code (a phone number) is never sent", async () => {
    const live = bootApp();
    const { wrapper } = setup();
    at("code=0911234567");
    const { result } = renderHook(() => useDropId(live.api, anonymous), { wrapper });
    await waitFor(() => expect(result.current).toEqual({ kind: "unavailable" }));
    expect(byCodeSent(live.sent)).toEqual([]);
  });

  it("signed in, a ?code= costs one call: by-code with the session's token, its answer seeding the drop's read (F57b)", async () => {
    const app = mockModeApi();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);
    at(`code=${galaxyCode()}`);
    const { result } = renderHook(
      () => {
        const drop = useDropId(app.api, settledSession("signed-in"));
        // The page's own read of the drop, as Detail mounts it once the id is known.
        const read = useQuery({
          ...dropQuery(app.api, drop.kind === "id" ? drop.id : "", true),
          enabled: drop.kind === "id",
        });
        return { drop, read };
      },
      { wrapper },
    );
    await waitFor(() => expect(result.current.read.data?.id).toBe(FIXTURE_IDS.galaxy));
    expect(result.current.read.data).toHaveProperty("isRegistered"); // the session's answer
    expect(app.sent.map((request) => request.path)).toEqual([`/drops/by-code/${galaxyCode()}`]);
    expect(app.sent[0]!.authorization).toBe("Bearer token");
  });

  it("a valid ?id= wins over a ?code=; an invalid ?id= stays not available", () => {
    expect(dropFromParams(new URLSearchParams(`code=DR-7KQ2M&id=${ID}`))).toEqual({
      kind: "id",
      id: ID,
      code: null,
    });
    const { app, wrapper, byCode } = setup();
    at(`code=${galaxyCode()}&id=demo-drop`);
    expect(renderHook(() => useDropId(app.api, anonymous), { wrapper }).result.current).toEqual({
      kind: "unavailable",
    });
    expect(byCode()).toHaveLength(0);
  });
});

describe("useV1DropId (the V1 screens' string, until they're deleted)", () => {
  it("the id; null for no drop; '' for one that isn't available (every V1 screen reads it as not available)", () => {
    const v1 = (query: string) => {
      const { app, wrapper } = setup();
      at(query);
      return renderHook(() => useV1DropId(app.api, anonymous), { wrapper }).result.current;
    };
    expect(v1(`id=${ID}`)).toBe(ID);
    expect(v1("")).toBeNull();
    expect(v1("id=demo-drop")).toBe("");
    expect(v1("code=DR-7KQ2")).toBe("");
  });

  function Page({ api }: { api: ApiClient }) {
    const id = useV1DropId(api, anonymous);
    return createElement("p", null, `drop:${id}`);
  }

  it("suspends while a ?code= is looked up (the page's loading state), then gives the id", async () => {
    const { app, wrapper } = setup();
    at(`code=${galaxyCode().toLowerCase()}`);
    render(
      createElement(
        Suspense,
        { fallback: createElement("p", null, "loading") },
        createElement(Page, { api: app.api }),
      ),
      {
        wrapper,
      },
    );
    expect(screen.getByText("loading")).toBeTruthy();
    expect(await screen.findByText(`drop:${FIXTURE_IDS.galaxy}`)).toBeTruthy();
  });

  it("an unknown ?code= suspends, then reads as not available ('')", async () => {
    const { app, wrapper } = setup();
    at("code=DR-ZZZZZ");
    render(
      createElement(
        Suspense,
        { fallback: createElement("p", null, "loading") },
        createElement(Page, { api: app.api }),
      ),
      {
        wrapper,
      },
    );
    expect(await screen.findByText("drop:")).toBeTruthy();
  });

  it("offline: suspends, then gives '' (V1 reads it as not available), and never suspends again", async () => {
    const { app, wrapper } = setup();
    mock.use("dropByCode:NETWORK");
    at(`code=${galaxyCode()}`);
    render(
      createElement(
        Suspense,
        { fallback: createElement("p", null, "loading") },
        createElement(Page, { api: app.api }),
      ),
      { wrapper },
    );
    expect(await screen.findByText("drop:")).toBeTruthy();
    expect(screen.queryByText("loading")).toBeNull();
  });

  it("live mode (0.13.7: by-code served): gives the drop's id from a ?code=", async () => {
    const live = bootApp();
    const { wrapper } = setup();
    at(`code=${galaxyCode()}`);
    render(
      createElement(
        Suspense,
        { fallback: createElement("p", null, "loading") },
        createElement(Page, { api: live.api }),
      ),
      { wrapper },
    );
    expect(await screen.findByText(`drop:${FIXTURE_IDS.galaxy}`)).toBeTruthy();
  });
});

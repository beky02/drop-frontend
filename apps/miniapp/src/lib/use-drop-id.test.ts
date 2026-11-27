// F21c's drop from the URL, and F25's `?code=` links resolved through `GET /drops/by-code/{code}`.
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { Suspense, createElement, type ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MOCK_BASE_URL, createApiClient, type ApiClient } from "@drop/api";
import { bootApp } from "../test/app";
import { dropFromParams, useDropId, useV1DropId } from "./use-drop-id";

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({ useSearchParams: () => search }));

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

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
  it("?id= resolves to the drop, with no request", () => {
    const { app, wrapper, byCode } = setup();
    at(`id=${ID}`);
    expect(renderHook(() => useDropId(app.api), { wrapper }).result.current).toEqual({
      kind: "id",
      id: ID,
    });
    expect(byCode()).toHaveLength(0);
  });

  it("no ?id= and no ?code= is no drop", () => {
    const { app, wrapper } = setup();
    at("sheet=join");
    expect(renderHook(() => useDropId(app.api), { wrapper }).result.current).toEqual({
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
    const { result } = renderHook(() => useDropId(app.api), { wrapper });
    expect(result.current).toEqual({ kind: "resolving" });
    await waitFor(() => expect(result.current).toEqual({ kind: "id", id: FIXTURE_IDS.galaxy }));
    // Asked once, by the code the API keys (upper case, with DR-), without a token.
    expect(byCode().map((s) => [s.path, s.authorization])).toEqual([
      [`/drops/by-code/${galaxyCode()}`, null],
    ]);
  });

  it("a ?code= no drop has is not available (404)", async () => {
    const { app, wrapper, byCode } = setup();
    at("code=DR-ZZZZZ");
    const { result } = renderHook(() => useDropId(app.api), { wrapper });
    await waitFor(() => expect(result.current).toEqual({ kind: "unavailable" }));
    expect(byCode()).toHaveLength(1);
  });

  it("a ?code= that can't be a code is not available, with no request", () => {
    const { app, wrapper, byCode } = setup();
    at("code=DR-7KQ2");
    expect(renderHook(() => useDropId(app.api), { wrapper }).result.current).toEqual({
      kind: "unavailable",
    });
    expect(byCode()).toHaveLength(0);
  });

  it("a ?code= that can't be looked up (offline) is an error the page can retry, not 'not available'", async () => {
    const { app, wrapper, byCode } = setup();
    mock.use("dropByCode:NETWORK", { once: true });
    at(`code=${galaxyCode()}`);
    const { result } = renderHook(() => useDropId(app.api), { wrapper });
    await waitFor(() => expect(result.current.kind).toBe("error"));
    // Back online: Try again looks it up once more and opens the drop.
    act(() => (result.current as { retry: () => void }).retry());
    await waitFor(() => expect(result.current).toEqual({ kind: "id", id: FIXTURE_IDS.galaxy }));
    expect(byCode()).toHaveLength(2);
  });

  it("live mode before B19: the gate refuses by-code, so a ?code= is not available and nothing is sent", async () => {
    const live = bootApp(); // the app's live wiring: the contract's marks gate unbuilt operations
    const { wrapper } = setup();
    at(`code=${galaxyCode()}`);
    const { result } = renderHook(() => useDropId(live.api), { wrapper });
    await waitFor(() => expect(result.current).toEqual({ kind: "unavailable" }));
    expect(live.sent).toHaveLength(0);
  });

  it("a valid ?id= wins over a ?code=; an invalid ?id= stays not available", () => {
    expect(dropFromParams(new URLSearchParams(`code=DR-7KQ2M&id=${ID}`))).toEqual({
      kind: "id",
      id: ID,
    });
    const { app, wrapper, byCode } = setup();
    at(`code=${galaxyCode()}&id=demo-drop`);
    expect(renderHook(() => useDropId(app.api), { wrapper }).result.current).toEqual({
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
      return renderHook(() => useV1DropId(app.api), { wrapper }).result.current;
    };
    expect(v1(`id=${ID}`)).toBe(ID);
    expect(v1("")).toBeNull();
    expect(v1("id=demo-drop")).toBe("");
    expect(v1("code=DR-7KQ2")).toBe("");
  });

  function Page({ api }: { api: ApiClient }) {
    const id = useV1DropId(api);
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

  it("live mode before B19 (the gate refuses by-code): gives '' and sends nothing", async () => {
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
    expect(await screen.findByText("drop:")).toBeTruthy();
    expect(live.sent).toHaveLength(0);
  });
});

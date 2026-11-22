// F02d: Providers subscribes the query cache to the session's identity, so a hand-over removes every query answered
// for the previous token. The real Providers and app modules; only ./api's client and session point at the shared
// mock API (MSW) and a bridge inside telebirr.
import { MOCK_BASE_URL, queryKeys } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { act, render, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { session } from "../src/lib/api";
import { Providers } from "./providers";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("../src/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/lib/api")>();
  // Inside telebirr, with the mock API's sign-in code for its one user (the mock bridge's, F02b).
  const bridge = {
    isInTelebirr: () => true,
    getAuthCode: async () => "test-+251912345142",
    pay: async () => "success" as const,
    close: () => {},
  };
  const app = actual.createAppApi({ baseUrl: MOCK_BASE_URL, loadBridge: async () => bridge });
  return { ...actual, api: app.api, session: app.session, apiReady: app.ready };
});

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  window.sessionStorage.clear();
});
afterAll(() => mock.close());

it("a hand-over removes the previous identity's queries from the app's cache, and keeps the spectator's", async () => {
  let queryClient: QueryClient | undefined;
  function Probe() {
    queryClient = useQueryClient();
    return null;
  }
  render(
    <Providers>
      <Probe />
    </Providers>,
  );
  await waitFor(() => expect(session.getSnapshot().status).toBe("signed-in"));
  const user = [
    queryKeys.wallet,
    queryKeys.dropMe("d1"),
    queryKeys.share("d1", "am"),
    queryKeys.drops("live", true),
    queryKeys.drop("d1", true),
  ];
  const spectator = [queryKeys.drops("live", false), queryKeys.drop("d1", false)];
  for (const key of [...user, ...spectator]) queryClient!.setQueryData(key, { seeded: true });
  const cached = () =>
    [...user, ...spectator].filter((key) => queryClient!.getQueryData(key) !== undefined);
  expect(cached()).toEqual([...user, ...spectator]);

  // The next request's refresh is refused: the session signs in again through telebirr, maybe as someone else.
  mock.db.auth.accessTokensValidFrom = mock.db.counters.session + 1;
  mock.use("refresh:UNAUTHENTICATED", { once: true });
  await act(() => queryClient!.refetchQueries({ queryKey: queryKeys.me }));
  await waitFor(() =>
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 }),
  );
  expect(cached()).toEqual(spectator);
});

// F21c: Providers renders every page inside the session gate › F25's config gate › F24's shell. The three render no
// element of their own, so they are swapped for markers here to see the nesting (providers.test.tsx keeps the real
// ones: a slot that dropped its children would fail it).
import { MOCK_BASE_URL } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { Providers } from "./providers";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("../src/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/lib/api")>();
  // Inside telebirr, with the mock API's sign-in code for its one user (as providers.test.tsx).
  const bridge = {
    isInTelebirr: () => true,
    getAuthCode: async () => "test-+251912345142",
    pay: async () => "success" as const,
    close: () => {},
  };
  const app = actual.createAppApi({
    baseUrl: MOCK_BASE_URL,
    loadBridge: async () => bridge,
    insideTelebirr: true, // the mock world (F33a D3)
  });
  return { ...actual, api: app.api, session: app.session, apiReady: app.ready };
});
vi.mock("../src/config/config-gate", () => ({
  ConfigGate: ({ children }: { children: ReactNode }) => (
    <div data-testid="config-gate">{children}</div>
  ),
}));
vi.mock("../src/lib/session-gate", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/session-gate")>()),
  SessionGate: ({ children }: { children: ReactNode }) => (
    <div data-testid="session-gate">{children}</div>
  ),
}));
vi.mock("../src/shell/app-shell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => (
    <div data-testid="app-shell">{children}</div>
  ),
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  window.sessionStorage.clear();
});
afterAll(() => mock.close());

it("every page renders inside the session gate › the config gate › the shell", async () => {
  render(
    <Providers>
      <p>the page</p>
    </Providers>,
  );
  const page = await screen.findByText("the page");
  const shell = screen.getByTestId("app-shell");
  expect(page.parentElement).toBe(shell);
  const config = screen.getByTestId("config-gate");
  expect(shell.parentElement).toBe(config);
  expect(config.parentElement).toBe(screen.getByTestId("session-gate"));
});

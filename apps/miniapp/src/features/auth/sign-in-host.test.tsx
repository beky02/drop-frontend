// F79 review Q1: the sign-in sheet's chunk fails to load (a dropped 3G connection): the page stays, the sheet goes, and
// the player is told they're offline. Never the app's root error screen.
import { setupMockServer } from "@drop/api/mocks/node";
import { screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { useToasts } from "../../state/toasts";
import { openScreen } from "../../test/screen";
import { SignInHost } from "./sign-in-host";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
// The chunk as a dropped connection leaves it: its import rejects.
vi.mock("./sign-in-sheet", () => {
  throw new Error("Failed to load chunk");
});

const mock = setupMockServer();
beforeAll(() => mock.listen());
beforeEach(() => {
  useToasts.setState({ toasts: [] });
  window.history.replaceState(null, "", "/?sheet=signin&step=start&reason=general");
});
afterEach(() => mock.reset());
afterAll(() => mock.close());

it("a sheet whose chunk can't load: You're offline, the sheet taken away, the page still there", async () => {
  await openScreen(
    () => (
      <>
        <h1>The page</h1>
        <SignInHost />
      </>
    ),
    { insideTelebirr: false },
  );
  await waitFor(() =>
    expect(useToasts.getState().toasts).toEqual([
      expect.objectContaining({ title: "You're offline", tone: "warn" }),
    ]),
  );
  // Nobody pushed it here (a link opened it): the sheet leaves the URL in place, its own params with it.
  expect(window.location.search).toBe("");
  expect(screen.getByRole("heading", { name: "The page" })).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).toBeNull();
});

// F108: the bell's panel when its chunk can't load (a dropped 3G connection, or a page from an earlier deploy whose
// chunk is gone): the panel closes and the bell opens the page instead, never Next's error page or a panel stuck
// loading. Its own file: the failing module is mocked for the whole file.
import { setupMockServer } from "@drop/api/mocks/node";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { DesktopTopBar } from "../../../shell/desktop/top-bar";
import { openScreen } from "../../../test/screen";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  usePathname: () => "/drops/",
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));
// The panel's chunk: its import rejects.
vi.mock("./bell-panel", () => {
  throw new Error("chunk failed to load");
});

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  push.mockReset();
  vi.restoreAllMocks();
});
afterAll(() => mock.close());

it("the panel's chunk failing: closed, and the bell's page opened instead", async () => {
  // React reports the caught error; the boundary handles it.
  vi.spyOn(console, "error").mockImplementation(() => {});
  await openScreen((deps) => <DesktopTopBar deps={deps} lined />);
  await screen.findByRole("link", { name: /^Your account, / });
  const bell = screen.getByRole("link", { name: /^Notifications/ });
  fireEvent.click(bell);
  // The frame while it loads.
  expect(bell).toHaveAttribute("aria-expanded", "true");
  await waitFor(() => expect(push).toHaveBeenCalledWith("/me/notifications/"));
  expect(push).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(bell).toHaveAttribute("aria-expanded", "false"));
  expect(document.querySelector("[data-bell-panel]")).toBeNull();
});

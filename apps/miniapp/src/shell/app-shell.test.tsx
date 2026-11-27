import { setupMockServer } from "@drop/api/mocks/node";
import { createTelebirrBridge } from "@drop/telebirr";
import { act, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { RoutePlaceholder } from "../components/RoutePlaceholder";
import { useDevicePrefs } from "../state/device-prefs";
import { useToasts } from "../state/toasts";
import { openScreen } from "../test/screen";
import { AppShell, tabFor } from "./app-shell";

const where = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => where.path,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
// next/link needs Next's router; a plain anchor keeps the href the shell built.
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

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  useDevicePrefs.setState(useDevicePrefs.getInitialState(), true);
  useToasts.setState(useToasts.getInitialState(), true);
});
afterAll(() => mock.close());

const open = (path: string, options: Parameters<typeof openScreen>[1] = {}) => {
  where.path = path;
  return openScreen(
    (deps) => (
      <AppShell {...deps}>
        <main>the page</main>
      </AppShell>
    ),
    options,
  );
};
const header = () => screen.queryAllByRole("banner");
const nav = () => screen.queryAllByRole("navigation", { name: "Main" });

describe("tabFor", () => {
  it("the four tab routes, with or without the export's trailing slash; nothing else", () => {
    expect(tabFor("/")).toBe("home");
    expect(tabFor("/drops/")).toBe("drops");
    expect(tabFor("/winners")).toBe("winners");
    expect(tabFor("/me/")).toBe("me");
    for (const path of ["/me/wallet/", "/drop/", "/drop/live/", "/settings/", "/dropsx/", null])
      expect(tabFor(path)).toBeNull();
  });
});

describe("AppShell (F24b)", () => {
  it.each([
    ["/", "Home"],
    ["/drops/", "Drops"],
    ["/winners/", "Winners"],
    ["/me/", "Me"],
  ])("%s: one AppHeader and the BottomNav, its own tab current", async (path, tab) => {
    await open(path);
    expect(header()).toHaveLength(1);
    expect(nav()).toHaveLength(1);
    const current = within(nav()[0]!).getByRole("link", { current: "page" });
    expect(current).toHaveAccessibleName(tab);
    expect(screen.getByText("the page")).toBeInTheDocument();
  });

  it("Home shows the DROP wordmark; Drops, Winners and Me their title as the page's h1", async () => {
    const home = await open("/");
    expect(within(header()[0]!).queryByRole("heading")).toBeNull();
    expect(header()[0]!.querySelector("[data-logo]")).not.toBeNull();
    home.view.unmount();
    await open("/winners/");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Winners");
  });

  it("every other route: no AppHeader and no BottomNav (each screen places its own BackBar)", async () => {
    for (const path of ["/drop/", "/me/wallet/", "/settings/"]) {
      const { view } = await open(path);
      expect(header()).toHaveLength(0);
      expect(nav()).toHaveLength(0);
      expect(screen.getByText("the page")).toBeInTheDocument();
      view.unmount();
    }
  });

  it("signed in: the bell to the notifications and the chip with the balance, both from the server", async () => {
    await open("/drops/");
    const chip = await screen.findByRole("link", { name: "Wallet ETB 85" });
    expect(chip).toHaveAttribute("href", "/me/wallet/");
    // No `unreadNotifications` from /me (not implemented yet, B22): no count.
    expect(screen.getByRole("link", { name: "Notifications" })).toHaveAttribute(
      "href",
      "/me/notifications/",
    );
  });

  it("the bell's count is Me.unreadNotifications when the API sends it", async () => {
    mock.db.me.unreadNotifications = 3;
    await open("/");
    expect(await screen.findByRole("link", { name: "Notifications, 3 new" })).toBeInTheDocument();
  });

  it("signed out (a browser outside telebirr): the wordmark or title alone, no bell, no chip", async () => {
    await open("/drops/", { bridge: createTelebirrBridge(undefined) });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Drops");
    expect(screen.queryByRole("link", { name: /^Notifications/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /^Wallet/ })).toBeNull();
  });

  it("the device's hide-balance preference masks the chip", async () => {
    useDevicePrefs.getState().setHideBalance(true);
    await open("/");
    const chip = await screen.findByRole("link", { name: "Wallet" });
    expect(chip).toHaveTextContent("ETB •••");
    expect(chip).not.toHaveTextContent("85");
  });

  it("toasts from the store show on any route, the tab routes and the others", async () => {
    const { view } = await open("/drop/");
    act(() => void useToasts.getState().push({ title: "You're in", tone: "success" }));
    expect(screen.getByRole("status")).toHaveTextContent("You're in");
    view.unmount();
    await open("/");
    act(() => void useToasts.getState().push({ title: "Reconnecting…" }));
    expect(screen.getByRole("status")).toHaveTextContent("Reconnecting…");
  });

  it("a placeholder under a titled tab leaves its own h1 out: one h1 a page", async () => {
    where.path = "/drops/";
    await openScreen((deps) => (
      <AppShell {...deps}>
        <RoutePlaceholder path="/drops" />
      </AppShell>
    ));
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Drops");
  });

  it("speaks Amharic", async () => {
    await open("/me/", { locale: "am" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("እኔ");
    const main = screen.getByRole("navigation", { name: "ዋና" });
    expect(within(main).getByRole("link", { current: "page" })).toHaveAccessibleName("እኔ");
  });
});

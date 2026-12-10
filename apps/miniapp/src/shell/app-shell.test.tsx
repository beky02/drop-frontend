import { queryKeys } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { BOTTOM_NAV_SPACE } from "@drop/ui/kit";
import { createTelebirrBridge } from "@drop/telebirr";
import { defaultScheduler, notifyManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { RoutePlaceholder } from "../components/RoutePlaceholder";
import { DEVICE_PREFS_KEY, useDevicePrefs } from "../state/device-prefs";
import { writeJson } from "../state/storage";
import { useToasts } from "../state/toasts";
import { refuseNextRefresh } from "../test/app";
import { holdRequests, openScreen } from "../test/screen";
import { AppShell, COLUMN, DESKTOP_CHROME, navTabFor, tabFor } from "./app-shell";
import { reportDesktopFailure, resetDesktopFailure } from "./desktop-pages";
import { DESKTOP_QUERY } from "./use-desktop";
// The desktop chrome's lazy chunk, loaded up front so a wide test finds it ready.
import "./desktop/desktop-chrome";

/** While `on`, the chrome's chunk throws as it renders: a chrome chunk that failed (F94 D19, review Q2). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop/desktop-chrome", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop/desktop-chrome")>();
  function DesktopBar(props: Parameters<typeof real.DesktopBar>[0]) {
    if (boom.on) throw new Error("the chrome's chunk failed");
    return <real.DesktopBar {...props} />;
  }
  return { ...real, DesktopBar };
});

// The path, as a tiny store: `go()` moves to another route in the same render, as a client-side navigation does.
const where = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    path: "/",
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    go(path: string) {
      this.path = path;
      for (const listener of listeners) listener();
    },
  };
});
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    usePathname: () =>
      useSyncExternalStore(
        (listener) => where.subscribe(listener),
        () => where.path,
      ),
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
  };
});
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
  boom.on = false;
  mock.reset();
  useDevicePrefs.setState(useDevicePrefs.getInitialState(), true);
  writeJson(DEVICE_PREFS_KEY, { sound: true, hideBalance: false });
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
    for (const path of ["/me/wallet/", "/drop/", "/drop/live/", "/settings/how/", "/dropsx/", null])
      expect(tabFor(path)).toBeNull();
  });
});

describe("navTabFor (F103 plan D8)", () => {
  it("a tab route's own tab; the Winner page shows Winners current; every other route none", () => {
    expect(navTabFor("/drops/")).toBe("drops");
    expect(navTabFor("/winner/")).toBe("winners");
    expect(navTabFor("/winner")).toBe("winners");
    for (const path of ["/drop/", "/drop/result/", "/winnerx/", "/me/limits/", null])
      expect(navTabFor(path)).toBeNull();
    // F105: Wallet and Transactions, with Me current (the row-11 boards).
    for (const path of ["/me/wallet/", "/me/wallet", "/me/transactions/", "/me/transactions"])
      expect(navTabFor(path)).toBe("me");
  });
});

describe("AppShell (F24b)", () => {
  it.each([
    ["/", "Home"],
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

  it("/drops/: no AppHeader (the page draws its own, F92 plan D1), the BottomNav with Drops current", async () => {
    for (const bridge of [undefined, createTelebirrBridge(undefined)]) {
      const { view } = await open("/drops/", bridge ? { bridge } : {});
      expect(header()).toHaveLength(0);
      expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
      expect(within(nav()[0]!).getByRole("link", { current: "page" })).toHaveAccessibleName(
        "Drops",
      );
      expect(screen.getByText("the page")).toBeInTheDocument();
      view.unmount();
    }
  });

  it("Home shows the DROP wordmark; Drops, Winners and Me their title as the page's h1", async () => {
    const home = await open("/");
    expect(within(header()[0]!).queryByRole("heading")).toBeNull();
    expect(header()[0]!.querySelector("[data-logo]")).not.toBeNull();
    home.view.unmount();
    await open("/winners/");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Winners");
  });

  it("/winner/: no AppHeader (the page's own BackBar), the BottomNav with Winners current, on paper (F103 plan D8)", async () => {
    await open("/winner/");
    expect(header()).toHaveLength(0);
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(within(nav()[0]!).getByRole("link", { current: "page" })).toHaveAccessibleName(
      "Winners",
    );
    const page = screen.getByText("the page").closest("[data-shell-page]")!;
    expect(page.parentElement).toHaveClass("bg-paper");
    expect(page).toHaveClass(...BOTTOM_NAV_SPACE.split(" "));
  });

  it("every other route: no AppHeader and no BottomNav (each screen places its own BackBar)", async () => {
    for (const path of ["/drop/", "/me/limits/", "/settings/how/"]) {
      const { view } = await open(path);
      expect(header()).toHaveLength(0);
      expect(nav()).toHaveLength(0);
      expect(screen.getByText("the page")).toBeInTheDocument();
      view.unmount();
    }
  });

  it("signed in: the bell to the notifications and the chip with the balance, both from the server", async () => {
    await open("/winners/");
    const chip = await screen.findByRole("link", { name: "Wallet ETB 85" });
    expect(chip).toHaveAttribute("href", "/me/wallet/");
    // The mock's `/me` counts its inbox's unread notices (F32a: the sample's outbid and prize).
    expect(screen.getByRole("link", { name: "Notifications, 2 new" })).toHaveAttribute(
      "href",
      "/me/notifications/",
    );
  });

  it("the bell's count is Me.unreadNotifications when the API sends it", async () => {
    // Three unread in the inbox: the mock's `/me` derives the count from it (F32a).
    for (const notice of mock.db.notifications.slice(0, 3)) notice.readAt = null;
    for (const notice of mock.db.notifications.slice(3)) notice.readAt = new Date().toISOString();
    await open("/");
    expect(await screen.findByRole("link", { name: "Notifications, 3 new" })).toBeInTheDocument();
  });

  it("signed out (a browser outside telebirr): the wordmark or title alone, no bell, no chip", async () => {
    await open("/winners/", { bridge: createTelebirrBridge(undefined) });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Winners");
    expect(screen.queryByRole("link", { name: /^Notifications/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /^Wallet/ })).toBeNull();
  });

  it("the chip turns amber when the balance can't cover the cheapest open drop loaded; no list fetched for it, nor My drops (F64)", async () => {
    const dear = (entryFeeSantim: number) => ({
      items: [
        {
          id: "d1",
          status: "SCHEDULED",
          startAt: "2026-11-28T17:00:00.000Z",
          registrationOpensAt: "2026-11-27T00:00:00.000Z",
          product: { name: "TV", image: "https://img.test/tv.png" },
          entryFeeSantim,
          registeredCount: 1,
          isRegistered: false,
          joinOpen: true,
        },
      ],
      nextCursor: null,
    });
    const { client, sent } = await open("/winners/", {
      prepare: (client) => {
        client.setQueryData(queryKeys.drops("upcoming"), dear(9000));
        // "Joined" from the user's own active drops, as loaded (the lists are token-less, F64): in none.
        client.setQueryData(queryKeys.myDrops("active"), {
          items: [],
          nextCursor: null,
          readAtServerMs: null,
        });
      },
    });
    const chip = await screen.findByRole("link", { name: /^Wallet ETB 85/ });
    expect(chip.querySelector("[data-chip]")).toHaveClass("bg-amber-tint");
    expect(sent.some((request) => request.path === "/drops")).toBe(false);
    expect(sent.some((request) => request.path === "/me/drops")).toBe(false);
    // ETB 85 covers an ETB 85 drop exactly: not low.
    act(() => client.setQueryData(queryKeys.drops("upcoming"), dear(8500)));
    await waitFor(() =>
      expect(
        screen.getByRole("link", { name: /^Wallet ETB 85/ }).querySelector("[data-chip]"),
      ).not.toHaveClass("bg-amber-tint"),
    );
  });

  it("a drop the user is in (their /me/drops) is never the cheapest open one; without My drops loaded, no fee: not amber (F64)", async () => {
    const tv = {
      items: [
        {
          id: "d1",
          code: "DR-TV001",
          status: "SCHEDULED",
          startAt: "2026-11-28T17:00:00.000Z",
          registrationOpensAt: "2026-11-27T00:00:00.000Z",
          product: { name: "TV", image: "https://img.test/tv.png" },
          entryFeeSantim: 9000,
          registeredCount: 1,
          joinOpen: true,
        },
      ],
      nextCursor: null,
    };
    const { client } = await open("/winners/", {
      prepare: (client) => client.setQueryData(queryKeys.drops("upcoming"), tv),
    });
    const chip = () =>
      screen.getByRole("link", { name: /^Wallet ETB 85/ }).querySelector("[data-chip]");
    await screen.findByRole("link", { name: /^Wallet ETB 85/ });
    expect(chip()).not.toHaveClass("bg-amber-tint"); // "joined" unknown: no fee
    const mine = (items: { dropId: string }[], nextCursor: string | null = null) =>
      act(() =>
        client.setQueryData(queryKeys.myDrops("active"), {
          items,
          nextCursor,
          readAtServerMs: null,
        }),
      );
    mine([]);
    await waitFor(() => expect(chip()).toHaveClass("bg-amber-tint")); // not in it: open, and ETB 85 can't cover 90
    mine([], "c2"); // one page of more (review C3): the TV may be on the next, so unknown
    await waitFor(() => expect(chip()).not.toHaveClass("bg-amber-tint"));
    mine([]);
    await waitFor(() => expect(chip()).toHaveClass("bg-amber-tint"));
    mine([{ dropId: "d1" }]);
    await waitFor(() => expect(chip()).not.toHaveClass("bg-amber-tint")); // in it: its fee is behind them
  });

  it("a failed read of the user's drops leaves the cheapest open fee unknown: not amber (F64 review Q1)", async () => {
    const { client } = await open("/winners/", {
      prepare: (client) =>
        client.setQueryData(queryKeys.drops("upcoming"), {
          items: [
            {
              id: "d1",
              code: "DR-TV001",
              status: "SCHEDULED",
              startAt: "2026-11-28T17:00:00.000Z",
              registrationOpensAt: "2026-11-27T00:00:00.000Z",
              product: { name: "TV", image: "https://img.test/tv.png" },
              entryFeeSantim: 9000,
              registeredCount: 1,
              joinOpen: true,
            },
          ],
          nextCursor: null,
        }),
    });
    await screen.findByRole("link", { name: /^Wallet ETB 85/ });
    await act(() =>
      client.prefetchQuery({
        queryKey: queryKeys.myDrops("active"),
        queryFn: () => Promise.reject(new Error("down")),
        retry: false,
      }),
    );
    expect(client.getQueryState(queryKeys.myDrops("active"))?.status).toBe("error");
    // The chip has drawn the failed read's state (a render or two).
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(
      screen.getByRole("link", { name: /^Wallet ETB 85/ }).querySelector("[data-chip]"),
    ).not.toHaveClass("bg-amber-tint");
  });

  it("never amber while the balance is hidden (amber would hint at it)", async () => {
    useDevicePrefs.getState().setHideBalance(true);
    const { client } = await open("/winners/", {
      prepare: (client) =>
        client.setQueryData(queryKeys.drops("upcoming"), {
          items: [
            {
              id: "d1",
              status: "SCHEDULED",
              startAt: "2026-11-28T17:00:00.000Z",
              registrationOpensAt: "2026-11-27T00:00:00.000Z",
              product: { name: "TV", image: "https://img.test/tv.png" },
              entryFeeSantim: 9000,
              registeredCount: 1,
              isRegistered: false,
              joinOpen: true,
            },
          ],
          nextCursor: null,
        }),
    });
    await waitFor(() => expect(client.getQueryData(queryKeys.wallet)).toBeDefined());
    const chip = screen.getByRole("link", { name: "Wallet" });
    expect(chip.querySelector("[data-chip]")).not.toHaveClass("bg-amber-tint");
  });

  it("no open drop loaded: never amber", async () => {
    await open("/");
    const chip = await screen.findByRole("link", { name: /^Wallet ETB 85/ });
    expect(chip.querySelector("[data-chip]")).not.toHaveClass("bg-amber-tint");
  });

  it("the device's hide-balance preference masks the chip, with the balance already known", async () => {
    useDevicePrefs.getState().setHideBalance(true);
    const { client } = await open("/");
    // The chip looks the same while the wallet loads: assert once the server's answer is in.
    await waitFor(() => expect(client.getQueryData(queryKeys.wallet)).toBeDefined());
    const chip = screen.getByRole("link", { name: "Wallet" });
    expect(chip).toHaveTextContent("ETB •••");
    expect(chip).not.toHaveTextContent("85");
  });

  it("reads the device's saved preferences after mount: a saved hide-balance masks the chip", async () => {
    writeJson(DEVICE_PREFS_KEY, { sound: true, hideBalance: true });
    const { client } = await open("/");
    await waitFor(() => expect(client.getQueryData(queryKeys.wallet)).toBeDefined());
    expect(useDevicePrefs.getState()).toMatchObject({ hydrated: true, hideBalance: true });
    expect(screen.getByRole("link", { name: "Wallet" })).toHaveTextContent("ETB •••");
  });

  it("a failed wallet read: the masked chip, still leading to the wallet (its screen shows the error)", async () => {
    mock.use("wallet:NETWORK");
    const { sent } = await open("/winners/", {
      prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }),
    });
    await waitFor(() => expect(sent.some((request) => request.path === "/wallet")).toBe(true));
    const chip = await screen.findByRole("link", { name: "Wallet" });
    expect(chip).toHaveTextContent("ETB •••");
    expect(chip).toHaveAttribute("href", "/me/wallet/");
  });

  it("a hand-over: the chip shows the next identity's balance, fetched with its token", async () => {
    const { client, sent, session } = await open("/");
    expect(await screen.findByRole("link", { name: "Wallet ETB 85" })).toBeInTheDocument();
    const before = sent.filter((request) => request.path === "/wallet").at(-1)!.authorization;
    mock.db.wallet.balanceSantim = 4200;
    refuseNextRefresh(mock);
    await act(() => client.refetchQueries({ queryKey: queryKeys.me }));
    await waitFor(() => expect(session.getSnapshot()).toMatchObject({ identity: 1 }));
    expect(await screen.findByRole("link", { name: "Wallet ETB 42" })).toBeInTheDocument();
    const after = sent.filter((request) => request.path === "/wallet").at(-1)!.authorization;
    expect(after).not.toBe(before);
  });

  it("a settled guest on Home (F84): Home's own header, the BottomNav with Home current, padded clear of it, never removed while the session starts", async () => {
    // Any nav taken out of the page between the first paint and the settled guest is the flash F84 forbids.
    const removed: Node[] = [];
    const note = (records: MutationRecord[]) => {
      for (const record of records)
        for (const node of record.removedNodes)
          if (
            node instanceof Element &&
            (node.matches("[data-shell=nav]") || node.querySelector("[data-shell=nav]"))
          )
            removed.push(node);
    };
    const watch = new MutationObserver(note);
    watch.observe(document.body, { childList: true, subtree: true });
    const { session } = await open("/", { bridge: createTelebirrBridge(undefined) });
    await screen.findByText("the page");
    expect(session.getSnapshot()).toMatchObject({ status: "anonymous" });
    note(watch.takeRecords()); // the records not delivered yet, which disconnect() would drop (review Q2)
    watch.disconnect();
    expect(header()).toHaveLength(0); // the guest header is Home's own (F77)
    expect(nav()).toHaveLength(1);
    expect(within(nav()[0]!).getByRole("link", { current: "page" })).toHaveAccessibleName("Home");
    expect(within(nav()[0]!).getByRole("link", { name: "Me" })).toHaveAttribute("href", "/me/");
    expect(screen.getByText("the page").parentElement!.className).toContain(BOTTOM_NAV_SPACE);
    expect(removed).toHaveLength(0);
  });

  describe("the 480 px column from 600 px (F93 plan D14)", () => {
    const column = () => screen.getByText("the page").closest("[data-shell-page]")!.parentElement!;

    // Pages with no desktop board yet (F107b put `/drop/joined` on the desktop list: its pop-up over the drop page).
    it.each(["/me/notifications/", "/drop/bids/", "/practice/"])(
      "%s: the phone layout in the column, signed in; a tab route on paper, the others on white",
      async (path) => {
        await open(path);
        await screen.findByText("the page");
        for (const name of COLUMN.split(" ")) expect(column()).toHaveClass(name);
        for (const name of DESKTOP_CHROME.split(" ")) expect(column()).not.toHaveClass(name);
        expect(column()).toHaveClass(tabFor(path) ? "bg-paper" : "frame:bg-white");
        for (const box of document.querySelectorAll("[data-shell=nav]"))
          expect(box).not.toHaveClass("lg:hidden");
      },
    );

    it("Home signed in (F97): no column and no BottomNav from 1024 px, the phone header hidden there", async () => {
      await open("/");
      await screen.findByText("the page");
      expect(column()).toHaveClass(...DESKTOP_CHROME.split(" "));
      expect(column()).toHaveClass(...COLUMN.split(" ")); // below 1024 px it is still the column
      expect(document.querySelector("[data-shell=nav]")).toHaveClass("lg:hidden");
      expect(document.querySelector("[data-shell=header]")).toHaveClass("lg:hidden");
      expect(screen.getByText("the page").parentElement).toHaveClass(BOTTOM_NAV_SPACE, "lg:pb-0");
    });

    it("Me signed in (F104): the desktop page from 1024 px, the phone header and BottomNav hidden there", async () => {
      await open("/me/");
      await screen.findByText("the page");
      expect(column()).toHaveClass(...DESKTOP_CHROME.split(" "));
      expect(document.querySelector("[data-shell=header]")).toHaveClass("lg:hidden");
      expect(document.querySelector("[data-shell=nav]")).toHaveClass("lg:hidden");
    });

    it("My drops (F104, the owner's row 11): its own back bar and no AppHeader, the BottomNav with Me current, hidden from 1024 px (the desktop page)", async () => {
      await open("/me/drops/");
      await screen.findByText("the page");
      expect(header()).toHaveLength(0);
      expect(nav()).toHaveLength(1);
      expect(within(nav()[0]!).getByRole("link", { current: "page" })).toHaveAccessibleName("Me");
      expect(document.querySelector("[data-shell=nav]")).toHaveClass("lg:hidden");
      expect(column()).toHaveClass(...DESKTOP_CHROME.split(" "));
    });

    it("a settled guest on Home: no column and no BottomNav from 1024 px (the desktop page), the nav kept in the page", async () => {
      await open("/", { bridge: createTelebirrBridge(undefined) });
      await screen.findByText("the page");
      await waitFor(() => expect(column()).toHaveClass(...DESKTOP_CHROME.split(" ")));
      expect(column()).toHaveClass(...COLUMN.split(" ")); // below 1024 px it is still the column
      expect(nav()).toHaveLength(1);
      expect(document.querySelector("[data-shell=nav]")).toHaveClass("lg:hidden");
      expect(screen.getByText("the page").parentElement).toHaveClass(BOTTOM_NAV_SPACE, "lg:pb-0");
    });

    it.each([
      ["signed in", {}],
      ["a guest", { bridge: createTelebirrBridge(undefined) }],
    ])(
      "a drop's page, %s: the desktop page from 1024 px on paper, its box growing to keep the footer down (F95, F94 D6)",
      async (_, options) => {
        await open("/drop/", options);
        await screen.findByText("the page");
        await waitFor(() => expect(column()).toHaveClass(...DESKTOP_CHROME.split(" ")));
        expect(column()).toHaveClass("lg:flex", "lg:min-h-dvh", "lg:flex-col", "lg:bg-paper");
        expect(column()).toHaveClass(...COLUMN.split(" ")); // below 1024 px still the column
        expect(screen.getByText("the page").parentElement).toHaveClass("lg:flex-1");
        expect(screen.getByText("the page").parentElement).not.toHaveClass(BOTTOM_NAV_SPACE);
      },
    );

    it.each([
      ["signed in", {}],
      ["a guest", { bridge: createTelebirrBridge(undefined) }],
    ])(
      "All drops, %s: the desktop page from 1024 px, the BottomNav hidden there (F94 AC4)",
      async (_, options) => {
        await open("/drops/", options);
        await screen.findByText("the page");
        await waitFor(() => expect(column()).toHaveClass(...DESKTOP_CHROME.split(" ")));
        expect(column()).toHaveClass(...COLUMN.split(" "));
        expect(document.querySelector("[data-shell=nav]")).toHaveClass("lg:hidden");
        expect(screen.getByText("the page").parentElement).toHaveClass(BOTTOM_NAV_SPACE, "lg:pb-0");
      },
    );
  });

  describe("the desktop chrome from 1024 px (F94 plan D1, D19)", () => {
    let wide = true;
    const native = window.matchMedia;
    beforeEach(() => {
      wide = true;
      window.matchMedia = ((media: string) => ({
        get matches() {
          return media === DESKTOP_QUERY && wide;
        },
        media,
        addEventListener: () => {},
        removeEventListener: () => {},
      })) as unknown as typeof window.matchMedia;
    });
    afterEach(() => {
      window.matchMedia = native;
      resetDesktopFailure();
    });
    const bar = () => document.querySelector("[data-desktop-bar]");
    const footer = () => document.querySelector("[data-desktop-footer]");

    it("All drops signed in: the signed-in top bar with its hairline and the footer; no phone header", async () => {
      await open("/drops/");
      await screen.findByText("the page");
      await waitFor(() => expect(bar()).not.toBeNull());
      expect(bar()).toHaveAttribute("data-lined", "true");
      expect(await screen.findByRole("link", { name: "My drops" })).toHaveAttribute(
        "href",
        "/me/drops/",
      );
      expect(footer()).not.toBeNull();
      expect(screen.getAllByRole("banner")).toHaveLength(1);
    });

    it("the guest Home: the bar without its hairline; signed in on Notifications (no desktop page): no desktop chrome", async () => {
      const guest = await open("/", { bridge: createTelebirrBridge(undefined) });
      await waitFor(() => expect(bar()).not.toBeNull());
      expect(bar()).not.toHaveAttribute("data-lined");
      guest.view.unmount();
      const signedIn = await open("/me/notifications/");
      await screen.findByText("the page");
      expect(bar()).toBeNull();
      expect(footer()).toBeNull();
      signedIn.view.unmount();
    });

    it.each([
      ["signed in", {}],
      ["a guest", { bridge: createTelebirrBridge(undefined) }],
    ])(
      "Winners, %s (F100): the top bar with its hairline, Winners current, the footer; no phone header or BottomNav",
      async (_, options) => {
        await open("/winners/", options);
        await screen.findByText("the page");
        await waitFor(() => expect(bar()).not.toBeNull());
        expect(bar()).toHaveAttribute("data-lined", "true");
        await waitFor(() =>
          expect(
            within(bar() as HTMLElement).getByRole("link", { name: "Winners", current: "page" }),
          ).toHaveAttribute("href", "/winners/"),
        );
        expect(footer()).not.toBeNull();
        expect(document.querySelector("[data-shell=header]")).toHaveClass("lg:hidden");
        expect(document.querySelector("[data-shell=nav]")).toHaveClass("lg:hidden");
      },
    );

    it("the signed-in Home (F97): the signed-in bar with its hairline, Home current, and the footer", async () => {
      await open("/");
      await screen.findByText("the page");
      await waitFor(() => expect(bar()).not.toBeNull());
      await waitFor(() => expect(bar()).toHaveAttribute("data-lined", "true"));
      expect(await screen.findByRole("link", { name: "My drops" })).toHaveAttribute(
        "href",
        "/me/drops/",
      );
      expect(
        within(bar() as HTMLElement).getByRole("link", { name: "Home", current: "page" }),
      ).toHaveAttribute("href", "/");
      expect(footer()).not.toBeNull();
    });

    it("narrower than 1024 px: no chrome chunk, the bar's height held only from 1024 px (CSS)", async () => {
      wide = false;
      await open("/drops/");
      await screen.findByText("the page");
      expect(bar()).toBeNull();
      expect(footer()).toBeNull();
      expect(document.querySelector("[data-shell-page]")!.previousElementSibling).toHaveClass(
        "hidden",
        "lg:block",
      );
    });

    it("the chrome's own chunk that throws: reported, so the phone column and the BottomNav come back", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      boom.on = true;
      await open("/drops/");
      await waitFor(() =>
        expect(document.querySelector("[data-shell=nav]")).not.toHaveClass("lg:hidden"),
      );
      expect(bar()).toBeNull();
      expect(footer()).toBeNull();
      const column = screen.getByText("the page").closest("[data-shell-page]")!.parentElement!;
      expect(column).not.toHaveClass("lg:max-w-none");
    });

    it("a desktop chunk that failed: the phone column and the BottomNav back at every width for the visit", async () => {
      await open("/drops/");
      await waitFor(() => expect(bar()).not.toBeNull());
      act(() => reportDesktopFailure());
      await waitFor(() => expect(bar()).toBeNull());
      expect(footer()).toBeNull();
      const column = screen.getByText("the page").closest("[data-shell-page]")!.parentElement!;
      expect(column).not.toHaveClass("lg:max-w-none");
      expect(document.querySelector("[data-shell=nav]")).not.toHaveClass("lg:hidden");
    });
  });

  it("from the first paint (F84, review Q1): the BottomNav on Home while the session is still starting, the same one once it settles", async () => {
    // The sign-in held: the session hasn't settled, as in the exported HTML and the first render.
    const gate = holdRequests("/auth/telebirr");
    let settled = false;
    const opening = open("/", { delay: gate.delay }).then((opened) => {
      settled = true;
      return opened;
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    // Read while it starts, asserted once the sign-in is let go and awaited: a failure never leaves it pending.
    const starting = {
      settled,
      navs: nav().length,
      current: nav()[0]?.querySelector('[aria-current="page"]')?.textContent,
      node: nav()[0],
    };
    gate.release();
    const { session } = await opening;
    expect(starting).toMatchObject({ settled: false, navs: 1, current: "Home" });
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in" });
    expect(nav()).toHaveLength(1);
    expect(nav()[0]).toBe(starting.node);
  });

  it("signed out on another tab keeps today's header and the nav; signed in on Home, the nav and no guest chip", async () => {
    const winners = await open("/winners/", { bridge: createTelebirrBridge(undefined) });
    expect(nav()).toHaveLength(1);
    expect(header()).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    winners.view.unmount();
    await open("/");
    expect(nav()).toHaveLength(1);
    expect(header()).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Language/ })).toBeNull();
  });

  describe("the live dot on Drops (F88): from the live list the app already holds, never read for it", () => {
    const liveList = (...statuses: string[]) => ({
      items: statuses.map((status, i) => ({
        id: `d${i}`,
        status,
        startAt: "2026-11-28T17:00:00.000Z",
        registrationOpensAt: "2026-11-27T00:00:00.000Z",
        product: { name: "TV", image: "https://img.test/tv.png" },
        entryFeeSantim: 1000,
        registeredCount: 60,
        isRegistered: false,
        joinOpen: true,
      })),
      nextCursor: null,
    });
    const dot = () =>
      within(nav()[0]!).getByRole("link", { name: "Drops" }).querySelector("[data-live-dot]");

    it("no list cached: no dot; it follows the cached list (LIVE or PAUSED rows), with no request sent for it", async () => {
      const { client, sent } = await open("/winners/");
      await screen.findByText("the page");
      expect(dot()).toBeNull();
      // Home or Drops read the live list: a live drop in it.
      act(() => client.setQueryData(queryKeys.drops("live"), liveList("LIVE")));
      await waitFor(() => expect(dot()).not.toBeNull());
      // The live store wrote the drop's end into its row (F75): it no longer counts.
      act(() => client.setQueryData(queryKeys.drops("live"), liveList("AWARDED")));
      await waitFor(() => expect(dot()).toBeNull());
      // A paused drop is still in the live tab.
      act(() => client.setQueryData(queryKeys.drops("live"), liveList("CLOSED", "PAUSED")));
      await waitFor(() => expect(dot()).not.toBeNull());
      act(() => client.setQueryData(queryKeys.drops("live"), liveList()));
      await waitFor(() => expect(dot()).toBeNull());
      // The list gone from the cache (its lifetime over): unknown, so no dot.
      act(() => client.setQueryData(queryKeys.drops("live"), liveList("LIVE")));
      await waitFor(() => expect(dot()).not.toBeNull());
      act(() => client.removeQueries({ queryKey: queryKeys.drops("live") }));
      await waitFor(() => expect(dot()).toBeNull());
      // Only the upcoming list says nothing about live: the cache's notices run at once here (review Q2), so the
      // check below comes after the shell has seen the change, not after a guessed wait.
      notifyManager.setScheduler((run) => run());
      try {
        act(() => client.setQueryData(queryKeys.drops("upcoming"), liveList("LIVE")));
      } finally {
        notifyManager.setScheduler(defaultScheduler);
      }
      expect(dot()).toBeNull();
      expect(sent.some((request) => request.path === "/drops")).toBe(false);
    });

    it("a guest on Home sees it too, from a list already cached at the first paint", async () => {
      const { sent } = await open("/", {
        bridge: createTelebirrBridge(undefined),
        prepare: (client) => client.setQueryData(queryKeys.drops("live"), liveList("LIVE")),
      });
      await screen.findByText("the page");
      expect(dot()).not.toBeNull();
      expect(sent.some((request) => request.path === "/drops")).toBe(false);
    });
  });

  it("the tab routes' page is padded clear of the bottom nav; other routes are not", async () => {
    const tabbed = await open("/winners/");
    expect(screen.getByText("the page").parentElement!.className).toContain(BOTTOM_NAV_SPACE);
    tabbed.view.unmount();
    await open("/drop/");
    expect(screen.getByText("the page").parentElement!.className).not.toContain(BOTTOM_NAV_SPACE);
  });

  it("moving between a tab and another route keeps the page and the toasts mounted", async () => {
    await open("/");
    act(() => void useToasts.getState().push({ title: "You're in", tone: "success" }));
    const page = screen.getByText("the page");
    const toast = screen.getByRole("status");
    act(() => where.go("/drop/"));
    expect(header()).toHaveLength(0);
    expect(screen.getByText("the page")).toBe(page);
    expect(screen.getByRole("status")).toBe(toast);
    act(() => where.go("/me/"));
    expect(header()).toHaveLength(1);
    expect(screen.getByText("the page")).toBe(page);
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
    where.path = "/winners/";
    await openScreen((deps) => (
      <AppShell {...deps}>
        <RoutePlaceholder path="/winners" />
      </AppShell>
    ));
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Winners");
  });

  it("speaks Amharic", async () => {
    await open("/me/", { locale: "am" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("እኔ");
    const main = screen.getByRole("navigation", { name: "ዋና" });
    expect(within(main).getByRole("link", { current: "page" })).toHaveAccessibleName("እኔ");
  });
});

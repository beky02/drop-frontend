// F93 AC4 and F94 AC4: the desktop top bar, the shell's since F94. A guest's nav pills (the page's own current), Drops'
// red dot from the live list the app already holds (never a read of its own, the BottomNav's source), the language
// button to the other language, Sign in to the sign-in modal over this page, and `data-scrolled` once a mark at the
// page's top has left the screen. Signed in: Home · Drops · Winners · My drops, the bell with its unread dot, the wallet
// pill and the avatar with the nickname, all from the shell's account reads (no read of the bar's own).
import { queryKeys, type Schemas } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { createTelebirrBridge } from "@drop/telebirr";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { FALLBACK_CONFIG } from "../../config/fallback";
import type { Session } from "../../lib/session";
import { openScreen } from "../../test/screen";
import { DesktopTopBar } from "./top-bar";

const where = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => where.path,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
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

// The mark's IntersectionObserver, to say the page has scrolled.
let seen: ((entries: Partial<IntersectionObserverEntry>[]) => void) | null = null;
const native = window.IntersectionObserver;
const mock = setupMockServer();
beforeAll(() => {
  mock.listen();
  window.IntersectionObserver = class {
    constructor(callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
      seen = callback;
    }
    observe() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});
afterEach(() => {
  mock.reset();
  seen = null;
  where.path = "/";
  window.history.replaceState(null, "", "/");
});
afterAll(() => {
  mock.close();
  window.IntersectionObserver = native;
});

const liveList = (...statuses: string[]) => ({
  items: statuses.map((status) => ({ status })),
});
const guest = { bridge: createTelebirrBridge(undefined) };
const bar = () => document.querySelector<HTMLElement>('header[data-shell="header"]')!;
const dot = () =>
  within(screen.getByRole("navigation", { name: "Main" }))
    .getByRole("link", { name: "Drops" })
    .querySelector("[data-live-dot]");

describe("the desktop top bar for a guest (F93 AC4)", () => {
  it("the nav: Home (this page), Drops, Winners, How it works, Fairness; Sign in opens the modal over Home", async () => {
    await openScreen((deps) => <DesktopTopBar deps={deps} lined={false} />, guest);
    const links = within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Home", "/"],
      ["Drops", "/drops/"],
      ["Winners", "/winners/"],
      ["How it works", "/how-it-works/"],
      ["Fairness", "/fairness/"],
    ]);
    expect(links[0]).toHaveAttribute("aria-current", "page");
    expect(links.slice(1).every((link) => !link.hasAttribute("aria-current"))).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(window.location.pathname + window.location.search).toBe(
      "/?sheet=signin&step=start&reason=general",
    );
  });

  it("on a drop's page: Drops is its section (aria-current true), no link the page (F95 plan D14)", async () => {
    where.path = "/drop/";
    window.history.replaceState(null, "", "/drop/?code=DR-0AM00");
    await openScreen((deps) => <DesktopTopBar deps={deps} lined />, guest);
    const links = within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual([
      null,
      "true",
      null,
      null,
      null,
    ]);
  });

  it("on a Winner page: Winners is its section (aria-current true), no link the page (F103 plan D8)", async () => {
    where.path = "/winner/";
    window.history.replaceState(null, "", "/winner/?code=DR-0AM00");
    await openScreen((deps) => <DesktopTopBar deps={deps} lined />, guest);
    const links = within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual([
      null,
      null,
      "true",
      null,
      null,
    ]);
  });

  it("on All drops: Drops is the page, and Sign in opens the modal over it, the week's filter kept (F94 plan D4)", async () => {
    where.path = "/drops/";
    window.history.replaceState(null, "", "/drops/?type=kit");
    await openScreen((deps) => <DesktopTopBar deps={deps} lined />, guest);
    const nav = within(screen.getByRole("navigation", { name: "Main" }));
    expect(nav.getByRole("link", { current: "page" })).toHaveAccessibleName("Drops");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(window.location.pathname + window.location.search).toBe(
      "/drops/?type=kit&sheet=signin&step=start&reason=general",
    );
    expect(bar()).toHaveAttribute("data-lined", "true");
  });

  it("Drops' dot follows the cached live list (LIVE or PAUSED), with no request sent for it", async () => {
    const { client, sent } = await openScreen(
      (deps) => <DesktopTopBar deps={deps} lined={false} />,
      guest,
    );
    expect(dot()).toBeNull();
    act(() => client.setQueryData(queryKeys.drops("live"), liveList("LIVE")));
    await waitFor(() => expect(dot()).not.toBeNull());
    expect(dot()).toHaveAttribute("aria-hidden", "true");
    act(() => client.setQueryData(queryKeys.drops("live"), liveList("AWARDED")));
    await waitFor(() => expect(dot()).toBeNull());
    act(() => client.setQueryData(queryKeys.drops("live"), liveList("CLOSED", "PAUSED")));
    await waitFor(() => expect(dot()).not.toBeNull());
    expect(sent.some((request) => request.path === "/drops")).toBe(false);
  });

  it("the language button switches to Amharic and back, its short name in its name", async () => {
    await openScreen((deps) => <DesktopTopBar deps={deps} lined={false} />, guest);
    fireEvent.click(screen.getByRole("button", { name: "Language, አማ" }));
    expect(await screen.findByRole("button", { name: "ቋንቋ, EN" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ይግቡ" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ቋንቋ, EN" }));
    expect(await screen.findByRole("button", { name: "Language, አማ" })).toBeInTheDocument();
  });

  it("transparent at the top; `data-scrolled` once the page has scrolled, gone back at the top", async () => {
    await openScreen((deps) => <DesktopTopBar deps={deps} lined={false} />, guest);
    expect(bar()).not.toHaveAttribute("data-scrolled");
    act(() => seen!([{ isIntersecting: false }]));
    expect(bar()).toHaveAttribute("data-scrolled", "true");
    act(() => seen!([{ isIntersecting: true }]));
    expect(bar()).not.toHaveAttribute("data-scrolled");
  });
});

describe("the desktop top bar while the session settles (F98 scope 1.2)", () => {
  it("the neutral bar: the mark and grey pills, never a guest's Sign in nor a player's account", async () => {
    // A session still signing in: neither guest nor signed in is known yet.
    const snapshot = { status: "signing-in", consentRequired: false };
    const settling = {
      subscribe: () => () => {},
      getSnapshot: () => snapshot,
    } as unknown as Session;
    await openScreen((deps) => <DesktopTopBar deps={{ ...deps, session: settling }} lined />);
    expect(document.querySelector("[data-bar-skeleton]")).not.toBeNull();
    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    expect(screen.queryByRole("link", { name: /^Your account, / })).toBeNull();
  });
});

describe("the desktop top bar signed in (F94 AC4)", () => {
  const nav = () => within(screen.getByRole("navigation", { name: "Main" }));

  it("Home · Drops · Winners · My drops, the bell, the wallet pill and the avatar with the nickname; no Sign in", async () => {
    where.path = "/drops/";
    const { client } = await openScreen((deps) => <DesktopTopBar deps={deps} lined />);
    const me = await screen.findByRole("link", { name: /^Your account, / });
    const answer = client.getQueryData<Schemas["Me"]>(queryKeys.me)!;
    const wallet = client.getQueryData<Schemas["Wallet"]>(queryKeys.wallet)!;
    expect(
      nav()
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Home", "/"],
      ["Drops", "/drops/"],
      ["Winners", "/winners/"],
      ["My drops", "/me/drops/"],
    ]);
    expect(nav().getByRole("link", { current: "page" })).toHaveAccessibleName("Drops");
    // The nickname on screen and in the link's name; the avatar's initial beside it.
    await waitFor(() => expect(me).toHaveAccessibleName(`Your account, ${answer.handle}`));
    expect(me).toHaveAttribute("href", "/me/");
    // The wallet pill: the wallet's own balance (8,500 santim in the mock), exactly, to the wallet.
    expect(wallet.balanceSantim).toBe(8500);
    const chip = screen.getByRole("link", { name: /^Wallet/ });
    expect(chip).toHaveAccessibleName("Wallet ETB 85");
    expect(chip).toHaveAttribute("href", "/me/wallet/");
    // Top-ups off (phase 1, no `/config` cached): no `+`.
    expect(chip.querySelector("[data-plus]")).toBeNull();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Language/ })).toBeNull();
  });

  it("on Your account (/me) the avatar pill is the current page; My drops on /me/drops (F104)", async () => {
    where.path = "/drops/";
    const away = await openScreen((deps) => <DesktopTopBar deps={deps} lined />);
    expect(await screen.findByRole("link", { name: /^Your account, / })).not.toHaveAttribute(
      "aria-current",
    );
    away.view.unmount();
    where.path = "/me/";
    const onMe = await openScreen((deps) => <DesktopTopBar deps={deps} lined />);
    expect(await screen.findByRole("link", { name: /^Your account, / })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(nav().queryByRole("link", { current: "page" })).toBeNull();
    onMe.view.unmount();
    where.path = "/me/drops/";
    await openScreen((deps) => <DesktopTopBar deps={deps} lined />);
    expect(nav().getByRole("link", { current: "page" })).toHaveAccessibleName("My drops");
    expect(await screen.findByRole("link", { name: /^Your account, / })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("in the waiting room Drops is its section, on a result My drops (aria-current true, F107 plan D14)", async () => {
    where.path = "/drop/wait/";
    const wait = await openScreen((deps) => <DesktopTopBar deps={deps} lined />);
    await screen.findByRole("link", { name: /^Your account, / });
    expect(nav().queryByRole("link", { current: "page" })).toBeNull();
    expect(nav().getByRole("link", { current: true })).toHaveAccessibleName("Drops");
    wait.view.unmount();
    where.path = "/drop/result/";
    await openScreen((deps) => <DesktopTopBar deps={deps} lined />);
    await screen.findByRole("link", { name: /^Your account, / });
    expect(nav().queryByRole("link", { current: "page" })).toBeNull();
    expect(nav().getByRole("link", { current: true })).toHaveAccessibleName("My drops");
  });

  it("the bell: its count in its name and the red dot while there are unread notices; none at 0", async () => {
    const { client } = await openScreen((deps) => <DesktopTopBar deps={deps} lined />);
    await screen.findByRole("link", { name: /^Your account, / });
    const answer = client.getQueryData<Schemas["Me"]>(queryKeys.me)!;
    act(() => client.setQueryData(queryKeys.me, { ...answer, unreadNotifications: 2 }));
    const bell = await screen.findByRole("link", { name: "Notifications, 2 new" });
    expect(bell).toHaveAttribute("href", "/me/notifications/");
    expect(bell.querySelector("[data-unread]")).not.toBeNull();
    act(() => client.setQueryData(queryKeys.me, { ...answer, unreadNotifications: 0 }));
    await waitFor(() =>
      expect(
        screen.getByRole("link", { name: "Notifications" }).querySelector("[data-unread]"),
      ).toBeNull(),
    );
  });

  it("the wallet masked while its read fails (never a made-up amount); `+` with top-ups on, from the cached `/config`", async () => {
    mock.use("wallet:NETWORK");
    const { sent } = await openScreen((deps) => <DesktopTopBar deps={deps} lined />, {
      // The ConfigGate's read at the app's start, as cached: the bar takes it and sends none of its own.
      prepare: (client) =>
        client.setQueryData(queryKeys.config, {
          ...FALLBACK_CONFIG,
          flags: { ...FALLBACK_CONFIG.flags, topup: true },
        }),
    });
    await screen.findByRole("link", { name: /^Your account, / });
    const chip = await screen.findByRole("link", { name: /^Wallet, top up/ });
    await waitFor(() => expect(chip).toHaveTextContent("ETB •••"));
    expect(chip.querySelector("[data-plus]")).not.toBeNull();
    expect(sent.some((request) => request.path === "/config")).toBe(false);
  });
});

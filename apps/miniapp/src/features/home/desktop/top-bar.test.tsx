// F93 AC4: the desktop top bar. Its nav pills (Home is this page), Drops' red dot from the live list the app already
// holds (never a read of its own, the BottomNav's source), the language button to the other language, Sign in to the
// sign-in modal over Home, and `data-scrolled` once a mark at the page's top has left the screen.
import { queryKeys } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { createTelebirrBridge } from "@drop/telebirr";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { openScreen } from "../../../test/screen";
import { DesktopTopBar } from "./top-bar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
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

describe("the desktop top bar (F93 AC4)", () => {
  it("the nav: Home (this page), Drops, Winners, How it works, Fairness; Sign in opens the modal over Home", async () => {
    await openScreen((deps) => <DesktopTopBar deps={deps} />, guest);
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
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/?sheet=signin&step=start&reason=general",
    );
  });

  it("Drops' dot follows the cached live list (LIVE or PAUSED), with no request sent for it", async () => {
    const { client, sent } = await openScreen((deps) => <DesktopTopBar deps={deps} />, guest);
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
    await openScreen((deps) => <DesktopTopBar deps={deps} />, guest);
    fireEvent.click(screen.getByRole("button", { name: "Language, አማ" }));
    expect(await screen.findByRole("button", { name: "ቋንቋ, EN" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ይግቡ" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ቋንቋ, EN" }));
    expect(await screen.findByRole("button", { name: "Language, አማ" })).toBeInTheDocument();
  });

  it("transparent at the top; `data-scrolled` once the page has scrolled, gone back at the top", async () => {
    await openScreen((deps) => <DesktopTopBar deps={deps} />, guest);
    expect(bar()).not.toHaveAttribute("data-scrolled");
    act(() => seen!([{ isIntersecting: false }]));
    expect(bar()).toHaveAttribute("data-scrolled", "true");
    act(() => seen!([{ isIntersecting: true }]));
    expect(bar()).not.toHaveAttribute("data-scrolled");
  });
});

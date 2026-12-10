// F100: Winners on desktop. From 1024 px WinnersScreen shows the owner's board in its own chunk (the header, the cards
// three across, Show more by cursor, the "Check any win" band); narrower, the phone page; a failed chunk brings the phone
// page back. On the app's real wiring against the shared mock server (winners.test.tsx's harness): the sample's two
// winners, newest first (D2 lost: Abel_77, LG 55" TV worth ETB 150,000, spent ETB 63; D1 won: Selam_42, Galaxy A17 worth
// ETB 33,000, spent ETB 15). Every state on screen in e2e/desktop-winners.spec.ts.
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { TAP_LATCH_MS } from "@drop/ui";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { holdRequests, openScreen } from "../../../test/screen";
import { WinnersScreen } from "../winners-screen";
// The desktop chunk, loaded up front so a wide test finds it ready.
import "./desktop-winners";

/** While `on`, the desktop chunk throws as it renders: a chunk that failed (F94 plan D19). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop-winners", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-winners")>();
  function DesktopWinners(props: Parameters<typeof real.DesktopWinners>[0]) {
    if (boom.on) throw new Error("the desktop chunk failed");
    return <real.DesktopWinners {...props} />;
  }
  return { ...real, DesktopWinners };
});

/**
 * The URL's query (`?type=` for a chip, F100b) and the router's replace, which a chip tap calls. `go` changes the query
 * and re-renders its readers, as the router would (a test that switches chips makes `replace` call it).
 */
const nav = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const nav = {
    params: new URLSearchParams(),
    replace: vi.fn(),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    go: (url: string) => {
      nav.params = new URLSearchParams(url.split("?")[1] ?? "");
      listeners.forEach((listener) => listener());
    },
  };
  return nav;
});
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    usePathname: () => "/winners/",
    useRouter: () => ({ push: vi.fn(), replace: nav.replace, prefetch: vi.fn() }),
    useSearchParams: () => useSyncExternalStore(nav.subscribe, () => nav.params),
  };
});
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
afterEach(() => mock.reset());
afterAll(() => mock.close());

const { lost: LOST, won: WON } = FIXTURE_IDS;
let wide = true;
const widthListeners = new Set<() => void>();
/** The window crosses 1024 px: the media query tells its listeners. */
const widen = () => {
  wide = true;
  act(() => widthListeners.forEach((listener) => listener()));
};
const native = window.matchMedia;
beforeEach(() => {
  wide = true;
  boom.on = false;
  nav.params = new URLSearchParams();
  nav.replace.mockReset();
  widthListeners.clear();
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: (_: string, listener: () => void) => widthListeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => widthListeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  window.matchMedia = native;
  resetDesktopFailure();
});

const text = (node: Element | null | undefined) =>
  node?.textContent?.replace(/\u00a0/g, " ") ?? null;
const winnerReads = () => mock.log.filter((entry) => entry.op === "GET /winners");
const pastLatch = () => new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50));
const cards = () => [...document.querySelectorAll("[data-winner-card]")];
const cardOf = (handle: string) => cards().find((card) => card.textContent?.includes(handle))!;

function open(options: Parameters<typeof openScreen>[1] = {}) {
  return openScreen((deps) => <WinnersScreen api={deps.api} />, {
    copy: PAGE_MESSAGES.winners,
    ...options,
  });
}

/** 25 winners: the sample's two and 23 copies of D2, a minute apart (pages of 20). */
function manyWinners(copies = 23) {
  const lost = mock.db.results[LOST]!;
  for (let i = 0; i < copies; i += 1) {
    const id = `d0000000-0000-4000-8000-${String(900000000000 + i)}`;
    mock.db.drops[id] = { ...mock.db.drops[LOST]!, id };
    mock.db.results[id] = {
      ...lost,
      dropId: id,
      closedAt: new Date(Date.parse(lost.closedAt!) - (i + 1) * 60_000).toISOString(),
    };
  }
}

describe("Winners on desktop (F100)", () => {
  it("from 1024 px: the board's page (the h1 and line, the chips, the cards, the band); no phone hero, no stats below 10", async () => {
    await open();
    await waitFor(() => expect(cards()).toHaveLength(2));
    const page = document.querySelector("[data-desktop-winners]")!;
    expect(within(page as HTMLElement).getByRole("heading", { level: 1 })).toHaveTextContent(
      "Winners",
    );
    expect(page).toHaveTextContent(
      "Real people, real prizes. Every bid of every drop is public, so you can check any win.",
    );
    // Newest first: Abel_77's LG TV, then Selam_42's Galaxy.
    expect(cards()[0]).toHaveTextContent("Abel_77");
    expect(cards()[1]).toHaveTextContent("Selam_42");
    expect(document.querySelector("[data-hero]")).toBeNull();
    // F100b: two winners, so no number cards (the server's null below 10); the chips from `filters`, All chosen.
    expect(page.querySelector("[data-stats]")).toBeNull();
    expect(page).not.toHaveTextContent("prizes won");
    const chips = within(screen.getByRole("group", { name: "Filter winners" }));
    expect(chips.getAllByRole("button").map(text)).toEqual(["All", "Phones · 1", "TVs · 1"]);
    expect(chips.getByRole("button", { pressed: true })).toHaveTextContent("All");
    // The band → the desktop Fairness page.
    const band = page.querySelector("[data-check-band]") as HTMLElement;
    expect(within(band).getByRole("heading", { level: 2 })).toHaveTextContent("Check any win");
    expect(band).toHaveTextContent(
      "Open a result and see every bid, second by second. DROP never bids.",
    );
    expect(within(band).getByRole("link", { name: "How fairness works" })).toHaveAttribute(
      "href",
      "/fairness/",
    );
    expect(winnerReads().every((entry) => !entry.authenticated && !entry.query.q)).toBe(true);
  });

  it("narrower than 1024 px: the phone page, no desktop page", async () => {
    wide = false;
    await open();
    await waitFor(() => expect(document.querySelector("[data-hero]")).not.toBeNull());
    expect(document.querySelector("[data-desktop-winners]")).toBeNull();
    expect(cards()).toHaveLength(0);
    // Hidden from 1024 px (CSS) only while the desktop chunk can take its place.
    expect(screen.getByRole("main")).toHaveClass("lg:hidden");
  });

  it("a desktop chunk that fails: the phone page at every width, shown from 1024 px too", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    boom.on = true;
    await open();
    await waitFor(() => expect(document.querySelector("[data-hero]")).not.toBeNull());
    expect(document.querySelector("[data-desktop-winners]")).toBeNull();
    expect(screen.getByRole("main")).not.toHaveClass("lg:hidden");
  });

  it("AC2: the phone mask only when the API sends it, otherwise Verified · number hidden", async () => {
    mock.db.results[LOST]!.winnerPhoneMask = "+251 9•• ••• •21";
    // Selam_42 is the mock user, who keeps their number hidden (showMaskedPhone off).
    mock.db.me.preferences.showMaskedPhone = false;
    await open();
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(cardOf("Abel_77")).toHaveTextContent("+251 9•• ••• •21");
    expect(cardOf("Abel_77")).not.toHaveTextContent("Verified · number hidden");
    expect(cardOf("Selam_42")).toHaveTextContent("Verified · number hidden");
    expect(cardOf("Selam_42").textContent).not.toMatch(/\+251/);
  });

  it("the money as written: Prize worth from the API, the spent chip from winnerSpentSantim with Won for read out", async () => {
    await open();
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(text(cardOf("Abel_77").querySelector("[data-prize-worth]"))).toBe(
      "Prize worth ETB 150,000",
    );
    expect(text(cardOf("Abel_77").querySelector("[data-spent]"))).toBe("Won for ETB 63");
    expect(text(cardOf("Selam_42").querySelector("[data-prize-worth]"))).toBe(
      "Prize worth ETB 33,000",
    );
    expect(text(cardOf("Selam_42").querySelector("[data-spent]"))).toBe("Won for ETB 15");
  });

  it("the money in Amharic: the same amounts behind the Amharic labels", async () => {
    await open({ locale: "am" });
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(text(cardOf("Abel_77").querySelector("[data-prize-worth]"))).toBe(
      "የሽልማቱ ዋጋ ETB 150,000",
    );
    expect(text(cardOf("Abel_77").querySelector("[data-spent]"))).toBe("ለማሸነፍ የወጣ ETB 63");
  });

  it("no worth line when the API has no reference price", async () => {
    mock.db.drops[LOST]!.product.referencePriceSantim = null;
    await open();
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(cardOf("Abel_77").querySelector("[data-prize-worth]")).toBeNull();
    expect(cardOf("Selam_42").querySelector("[data-prize-worth]")).not.toBeNull();
  });

  it("the Delivered chip only on a delivered prize (FULFILLED); never a Delivery booked", async () => {
    mock.db.results[LOST]!.status = "FULFILLED";
    await open();
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(text(cardOf("Abel_77").querySelector("[data-delivered]"))).toBe("Delivered");
    expect(cardOf("Selam_42").querySelector("[data-delivered]")).toBeNull();
    expect(document.body).not.toHaveTextContent(/booked/i);
  });

  it("AC4: a card opens its drop's result (today's page)", async () => {
    await open();
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(cardOf("Abel_77")).toHaveAttribute("href", `/winner/?code=${mock.db.drops[LOST]!.code}`);
    expect(cardOf("Selam_42")).toHaveAttribute("href", `/winner/?code=${mock.db.drops[WON]!.code}`);
  });

  it("AC3: Show more winners asks the next page by its cursor, then disappears on the last", async () => {
    manyWinners();
    await open();
    await waitFor(() => expect(cards()).toHaveLength(20));
    await pastLatch();
    fireEvent.click(screen.getByRole("button", { name: "Show more winners" }));
    await waitFor(() => expect(cards()).toHaveLength(25));
    expect(winnerReads().at(-1)!.query.cursor).toBe("all-20");
    expect(screen.queryByRole("button", { name: "Show more winners" })).toBeNull();
  });

  it("no Show more with one page", async () => {
    await open();
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(screen.queryByRole("button", { name: "Show more winners" })).toBeNull();
  });

  it("Show more that fails says so, and stays to try again", async () => {
    manyWinners();
    await open({ prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }) });
    await waitFor(() => expect(cards()).toHaveLength(20));
    mock.use("winners:NETWORK", { once: true });
    await pastLatch();
    fireEvent.click(screen.getByRole("button", { name: "Show more winners" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("button", { name: "Show more winners" })).toBeInTheDocument();
    expect(cards()).toHaveLength(20);
  });

  it("loading: the header and 6 card skeletons, the band not yet; the cards once the page lands", async () => {
    const gate = holdRequests("/winners");
    await open({ delay: gate.delay });
    const page = await waitFor(() => {
      const node = document.querySelector("[data-desktop-winners]");
      expect(node).not.toBeNull();
      return node!;
    });
    expect(page.querySelectorAll("[data-card-skeleton]")).toHaveLength(6);
    expect(page.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(within(page as HTMLElement).getByRole("heading", { level: 1 })).toHaveTextContent(
      "Winners",
    );
    expect(page.querySelector("[data-check-band]")).toBeNull();
    gate.release();
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(page.querySelectorAll("[data-card-skeleton]")).toHaveLength(0);
    expect(page.querySelector("[data-check-band]")).not.toBeNull();
  });

  it("no winners yet: the phone's line and a way to All drops; the band stays", async () => {
    for (const result of Object.values(mock.db.results)) result.winnerHandle = null;
    await open();
    expect(
      await screen.findByText("No winners yet. The first one will show here."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all drops" })).toHaveAttribute("href", "/drops/");
    expect(cards()).toHaveLength(0);
    expect(document.querySelector("[data-check-band]")).not.toBeNull();
  });

  it("an error: the app's G-state with Try again, which reads again", async () => {
    mock.use("winners:INTERNAL");
    await open({ prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }) });
    expect(
      await screen.findByRole("heading", { name: "Something went wrong" }),
    ).toBeInTheDocument();
    expect(cards()).toHaveLength(0);
    mock.reset();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(cards()).toHaveLength(2));
  });

  it("one read when the width is learnt after the first render (the exported page hydrating on a laptop)", async () => {
    wide = false;
    const gate = holdRequests("/winners");
    let sent = 0;
    const delay = (path: string) => {
      if (path === "/winners") sent += 1;
      return gate.delay(path);
    };
    await open({ delay });
    await waitFor(() => expect(sent).toBe(1));
    widen();
    await waitFor(() => expect(document.querySelector("[data-desktop-winners]")).not.toBeNull());
    gate.release();
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(sent).toBe(1);
  });

  it("offline over a loaded list: the offline banner, the cards stay", async () => {
    await open();
    await waitFor(() => expect(cards()).toHaveLength(2));
    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true });
    try {
      act(() => void window.dispatchEvent(new Event("offline")));
      expect(await screen.findByText("You're offline")).toBeInTheDocument();
      expect(cards()).toHaveLength(2);
    } finally {
      Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true });
      // TanStack's online manager heard "offline" too: back online, or the next test's reads wait.
      act(() => void window.dispatchEvent(new Event("online")));
    }
  });

  it("offline with nothing loaded: the offline G-state", async () => {
    mock.use("winners:NETWORK");
    await open({ prepare: (client) => client.setDefaultOptions({ queries: { retryDelay: 0 } }) });
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    expect(document.querySelector("[data-desktop-winners]")).not.toBeNull();
  });
});

/**
 * Changes every `/winners` answer's `stats` and `filters`: "absent" takes them out (a server before 0.13.46, staging until
 * its redeploy), "null" nulls them (a first page the server couldn't count in time).
 */
function answerWithout(
  api: Parameters<Parameters<typeof openScreen>[0]>[0]["api"],
  how: "absent" | "null",
) {
  api.use({
    async onResponse({ request, response }) {
      if (!new URL(request.url).pathname.endsWith("/winners")) return undefined;
      const body = (await response.clone().json()) as Record<string, unknown>;
      if (how === "absent") {
        delete body.stats;
        delete body.filters;
      } else {
        body.stats = null;
        body.filters = null;
      }
      return new Response(JSON.stringify(body), {
        status: response.status,
        headers: response.headers,
      });
    },
  });
}

describe("Winners' stats and chips on desktop (F100b, contract 0.13.46)", () => {
  const stats = () => document.querySelector("[data-stats]");
  const statText = (key: string) => text(document.querySelector(`[data-stat="${key}"]`));
  const chipGroup = () => screen.queryByRole("group", { name: "Filter winners" });

  it("the stats row from 10 winners: prizes won, in prizes, the average a winner spent, the server's figures via formatEtb", async () => {
    manyWinners(8); // 10: the sample's two and 8 copies of D2 (LG TV, ETB 150,000, spent ETB 63)
    await open();
    await waitFor(() => expect(stats()).not.toBeNull());
    // Each label (dt) before its value (dd) in the reading order; the value drawn on top (CSS).
    expect(statText("won")).toBe("prizes won10");
    // 9 × ETB 150,000 + ETB 33,000; (9 × 6300 + 1500) / 10 = 5820 santim.
    expect(statText("value")).toBe("in prizesETB 1,383,000");
    expect(statText("avg")).toBe("average spent by a winnerETB 58.20");
    // In the header, beside the title (the board's slot).
    expect(stats()!.closest("[data-desktop-winners]")).not.toBeNull();
  });

  it("the stats and chips stay after Show more: the first page's (a later page carries both as null)", async () => {
    manyWinners(23);
    await open();
    await waitFor(() => expect(cards()).toHaveLength(20));
    expect(statText("won")).toBe("prizes won25");
    await pastLatch();
    fireEvent.click(screen.getByRole("button", { name: "Show more winners" }));
    await waitFor(() => expect(cards()).toHaveLength(25));
    expect(statText("won")).toBe("prizes won25");
    expect(within(chipGroup()!).getAllByRole("button").map(text)).toEqual([
      "All",
      "TVs · 24",
      "Phones · 1",
    ]);
  });

  it("9 winners: no stats row (the server's null); the chips stay", async () => {
    manyWinners(7);
    await open();
    await waitFor(() => expect(cards()).toHaveLength(9));
    expect(stats()).toBeNull();
    expect(chipGroup()).not.toBeNull();
  });

  for (const how of ["null", "absent"] as const) {
    it(`AC2: stats and filters ${how} (${how === "null" ? "a count that didn't finish in time" : "a server before 0.13.46"}): no row, no chips, the cards`, async () => {
      manyWinners(8); // 10 winners: the mock's own answer has both
      await openScreen(
        (deps) => {
          answerWithout(deps.api, how);
          return <WinnersScreen api={deps.api} />;
        },
        { copy: PAGE_MESSAGES.winners },
      );
      await waitFor(() => expect(cards()).toHaveLength(10));
      expect(stats()).toBeNull();
      expect(chipGroup()).toBeNull();
      expect(screen.queryByRole("button", { pressed: true })).toBeNull();
    });
  }

  it("filters null with a chip in the URL: All and that chip, so the filter in force can be undone", async () => {
    nav.params = new URLSearchParams("type=tv");
    await openScreen(
      (deps) => {
        answerWithout(deps.api, "null");
        return <WinnersScreen api={deps.api} />;
      },
      { copy: PAGE_MESSAGES.winners },
    );
    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(within(chipGroup()!).getAllByRole("button").map(text)).toEqual(["All", "TVs"]);
  });

  it("a chip in the URL is read with its filter and shown chosen; another chip's tap replaces ?type=, All clears it", async () => {
    nav.params = new URLSearchParams("type=tv");
    await open();
    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(cards()[0]).toHaveTextContent("Abel_77"); // the LG TV only
    const tvRead = winnerReads().find((entry) => entry.query.category === "TV");
    expect(tvRead).toBeDefined();
    expect(tvRead!.query.kind).toBeUndefined();
    const chips = within(chipGroup()!);
    expect(chips.getByRole("button", { pressed: true })).toHaveTextContent("TVs · 1");
    fireEvent.click(chips.getByRole("button", { name: "Phones · 1" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/winners/?type=phone", { scroll: false });
    fireEvent.click(chips.getByRole("button", { name: "All" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/winners/", { scroll: false });
  });

  it("the Kits chip reads kind=kit; a chip with no winners says so, All in the row", async () => {
    nav.params = new URLSearchParams("type=kit");
    await open();
    expect(await screen.findByText("No winners in this category yet")).toBeInTheDocument();
    expect(winnerReads().some((entry) => entry.query.kind === "kit" && !entry.query.category)).toBe(
      true,
    );
    const chips = within(chipGroup()!);
    // Not in `filters` yet: kept at the end, without a count.
    expect(chips.getAllByRole("button").map(text)).toEqual([
      "All",
      "Phones · 1",
      "TVs · 1",
      "Kits",
    ]);
    expect(chips.getByRole("button", { pressed: true })).toHaveTextContent("Kits");
  });

  it("from a chip with no winners to one not answered yet: the skeleton, never the page's empty state (review Q1)", async () => {
    const gate = holdRequests();
    nav.params = new URLSearchParams("type=kit");
    nav.replace.mockImplementation((url: string) => act(() => nav.go(url)));
    await open({ delay: gate.delay });
    expect(await screen.findByText("No winners in this category yet")).toBeInTheDocument();
    gate.hold("/winners");
    fireEvent.click(within(chipGroup()!).getByRole("button", { name: "Phones · 1" }));
    // Phones' read held: Kits' empty answer is the placeholder; no "No winners yet", no way out to Drops.
    await waitFor(() => expect(document.querySelector("[data-cards-skeleton]")).not.toBeNull());
    expect(within(chipGroup()!).getByRole("button", { pressed: true })).toHaveTextContent("Phones");
    expect(screen.queryByText("No winners yet. The first one will show here.")).toBeNull();
    expect(screen.queryByText("No winners in this category yet")).toBeNull();
    expect(screen.queryByRole("link", { name: /See all drops/ })).toBeNull();
    gate.unhold("/winners");
    gate.release();
    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(cards()[0]).toHaveTextContent("Selam_42");
  });

  it("from All to a chip not answered yet: All's cards dimmed and busy, no Show more, then the chip's (review Q2)", async () => {
    manyWinners(23);
    const gate = holdRequests();
    nav.replace.mockImplementation((url: string) => act(() => nav.go(url)));
    await open({ delay: gate.delay });
    await waitFor(() => expect(cards()).toHaveLength(20));
    expect(screen.getByRole("button", { name: "Show more winners" })).toBeInTheDocument();
    gate.hold("/winners");
    fireEvent.click(within(chipGroup()!).getByRole("button", { name: "Phones · 1" }));
    const grid = document.querySelector("[data-winners-grid]")!;
    await waitFor(() => expect(grid).toHaveAttribute("aria-busy", "true"));
    expect(grid.className).toMatch(/dim/);
    expect(cards()).toHaveLength(20);
    // The old chip's next page is no button to press while the new chip has no page.
    expect(screen.queryByRole("button", { name: "Show more winners" })).toBeNull();
    gate.unhold("/winners");
    gate.release();
    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(document.querySelector("[data-winners-grid]")).toHaveAttribute("aria-busy", "false");
    expect(cards()[0]).toHaveTextContent("Selam_42");
  });

  it("AC3: Show more within a chip sends that chip's own cursor with its filter, never another's", async () => {
    manyWinners(23);
    nav.params = new URLSearchParams("type=tv");
    await open();
    await waitFor(() => expect(cards()).toHaveLength(20));
    await pastLatch();
    fireEvent.click(screen.getByRole("button", { name: "Show more winners" }));
    await waitFor(() => expect(cards()).toHaveLength(24)); // D2 and its 23 copies
    const last = winnerReads().at(-1)!;
    expect([last.query.category, last.query.cursor]).toEqual(["TV", "TV-20"]);
    // Every read: a cursor only with the chip it came from.
    for (const entry of winnerReads()) {
      if (entry.query.cursor) {
        expect(entry.query.cursor.split("-")[0]).toBe(
          entry.query.category ?? entry.query.kind ?? "all",
        );
      }
    }
  });
});

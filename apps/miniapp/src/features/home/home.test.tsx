// F04a: Home (A2, G1, G2, G3) against the shared mock API through the app's real wiring — the session, the gate, the
// locale sync and the app's QueryClient — as Selam_42 (signed in through the mock telebirr bridge) or a browser
// outside telebirr (anonymous).
import { queryKeys } from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { I18nProvider, TIME_ZONE, createLocaleStore, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { createTelebirrBridge } from "@drop/telebirr";
import { BOTTOM_NAV_SPACE, TAP_LATCH_MS } from "@drop/ui";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppQueryClient } from "../../lib/query-client";
import { SessionGate } from "../../lib/session-gate";
import { bootApp, memoryStorage, problem, refuseNextRefresh } from "../../test/app";
import { ForgetPreviousUser } from "../../test/providers";
import { LocaleSync } from "../locale/locale-sync";
import { HomeScreen } from "./home-screen";

// The URL's query as Next keeps it: `router.replace("/?tab=…")` changes what `useSearchParams()` returns.
const navigation = vi.hoisted(() => {
  let search = new URLSearchParams();
  const listeners = new Set<() => void>();
  return {
    pathname: "/",
    replace: vi.fn(),
    push: vi.fn(),
    search: () => search,
    setUrl(href: string) {
      search = new URL(href, "https://app.test").searchParams;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
});
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    usePathname: () => navigation.pathname,
    useRouter: () => ({
      replace: (href: string, options?: unknown) => {
        navigation.replace(href, options);
        if (href.startsWith("/?")) navigation.setUrl(href);
      },
      push: navigation.push,
    }),
    useSearchParams: () => useSyncExternalStore(navigation.subscribe, navigation.search),
  };
});
// next/link needs Next's router; a plain anchor keeps the href the app built.
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    prefetch: _prefetch,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    prefetch?: boolean;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
beforeEach(() => {
  navigation.push.mockReset();
  navigation.replace.mockReset();
  navigation.setUrl("/");
});
afterEach(() => mock.reset());
afterAll(() => mock.close());

const { galaxy, lgTv, won, lost, cancelled, noWinner } = FIXTURE_IDS;

/** One page load of `/` (or `/?tab=…`): the providers as the app mounts them, Home inside the gate. */
async function openHome(
  options: Parameters<typeof bootApp>[0] = {},
  locale: Locale = "en",
  url = "/",
) {
  // LocaleSync follows the user's saved language (the test's own).
  mock.db.me.preferences.locale = locale;
  navigation.setUrl(url);
  const app = bootApp(options);
  const store = createLocaleStore(() => memoryStorage());
  store.setLocale(locale);
  const client = createAppQueryClient(app.session);
  // The app retries a network failure twice with a back-off; here at once, so G3 shows without waiting.
  client.setQueryDefaults(["drops"], { retryDelay: 0 });
  render(
    <QueryClientProvider client={client}>
      <I18nProvider messages={ALL_NAMESPACES} store={store}>
        <ForgetPreviousUser client={client} session={app.session}>
          <LocaleSync api={app.api} session={app.session} store={store} />
          <SessionGate session={app.session}>
            <HomeScreen api={app.api} session={app.session} />
          </SessionGate>
        </ForgetPreviousUser>
      </I18nProvider>
    </QueryClientProvider>,
  );
  await act(() => app.session.start());
  return { ...app, client };
}
type Opened = Awaited<ReturnType<typeof openHome>> & { client: QueryClient };

const anonymous = () => ({ bridge: createTelebirrBridge(undefined) });
const card = (name: string) => screen.getByRole("article", { name });
const linkIn = (name: string) => within(card(name)).getByRole("link");
const tab = (name: string) => screen.getByRole("tab", { name });
/** The page's own requests to the mock, in order (`op status`). */
const requests = () => mock.log.map((entry) => `${entry.op} ${entry.query.status ?? ""}`.trim());

const addis = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en", { timeZone: TIME_ZONE, ...options }).format(new Date(iso));

describe("A2 — the tabs and their cards (F04a AC 3, AC 8)", () => {
  it("opens on Live now: the live drop's card links to the live room, with a Live badge and its joined count", async () => {
    await openHome();
    expect(await screen.findByRole("article", { name: "Galaxy A17" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Drops" })).toBeInTheDocument();
    // The card's name is an h2, straight under the page's h1 (a11y A3).
    expect(screen.getByRole("heading", { level: 2, name: "Galaxy A17" })).toBeInTheDocument();
    expect(tab("Live now")).toHaveAttribute("aria-selected", "true");
    const link = linkIn("Galaxy A17");
    expect(link).toHaveTextContent("Enter live");
    expect(link).toHaveAttribute("href", `/drop/live/?id=${galaxy}`);
    expect(within(card("Galaxy A17")).getByText("Live")).toBeInTheDocument();
    expect(within(card("Galaxy A17")).getByText("1,284 joined")).toBeInTheDocument();
    expect(card("Galaxy A17").querySelector("[data-live-dot]")).not.toBeNull();
  });

  it("Upcoming: Join · ETB 10 links to the drop's detail, with its start date and time in Addis", async () => {
    await openHome();
    fireEvent.click(await screen.findByRole("tab", { name: "Upcoming" }));
    const link = await screen.findByRole("link", { name: "Join · ETB 10" });
    expect(link).toHaveAttribute("href", `/drop/?id=${lgTv}`);
    expect(link).toHaveAccessibleDescription('LG 55" TV');
    const startAt = mock.db.drops[lgTv]!.startAt;
    const when = addis(startAt, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
    expect(within(card('LG 55" TV')).getByText(`Starts ${when}`)).toBeInTheDocument();
  });

  it("a postponed drop is a result (0.5.0): Postponed and See details — no price, no clock — linking to its detail (F04b G2)", async () => {
    mock.db.drops[lgTv]!.status = "POSTPONED";
    // Joined before it was postponed: still no waiting room, the drop won't start.
    mock.db.myDrops[lgTv] = {
      registeredAt: new Date().toISOString(),
      entryPaidSantim: 1000,
      bidsUsed: 0,
      spentSantim: 1000,
    };
    await openHome();
    fireEvent.click(await screen.findByRole("tab", { name: "Results" }));
    const link = await screen.findByRole("link", { name: "See details" });
    expect(link).toHaveAttribute("href", `/drop/?id=${lgTv}`);
    // Results lists earlier LG 55" TV drops too: this card is the one the link is in.
    const postponed = link.closest("article") as HTMLElement;
    expect(within(postponed).getByText("Postponed")).toBeInTheDocument();
    expect(postponed.textContent).not.toMatch(/ETB|Starts/);
  });

  it("a drop the user joined reads Joined and links to its waiting room (isRegistered from the server)", async () => {
    mock.db.myDrops[lgTv] = {
      registeredAt: new Date().toISOString(),
      entryPaidSantim: 1000,
      bidsUsed: 0,
      spentSantim: 1000,
    };
    await openHome();
    fireEvent.click(await screen.findByRole("tab", { name: "Upcoming" }));
    const link = await screen.findByRole("link", { name: "Joined" });
    expect(link).toHaveAttribute("href", `/drop/wait/?id=${lgTv}`);
    expect(card('LG 55" TV')).not.toHaveTextContent("ETB");
  });

  it("Results: every ended drop links to its result, newest first, with what happened", async () => {
    await openHome();
    fireEvent.click(await screen.findByRole("tab", { name: "Results" }));
    await waitFor(() =>
      expect(screen.getAllByRole("link", { name: "See result" })).toHaveLength(4),
    );
    const panel = screen.getByRole("tabpanel");
    expect(
      within(panel)
        .getAllByRole("link", { name: "See result" })
        .map((link) => link.getAttribute("href")),
    ).toEqual([noWinner, cancelled, lost, won].map((id) => `/drop/result/?id=${id}`));
    const ended = (id: string) =>
      `Ended ${addis(mock.db.drops[id]!.deadlineAt!, { month: "short", day: "numeric" })}`;
    const articles = within(panel).getAllByRole("article");
    ["No winner", "Cancelled", ended(lost), ended(won)].forEach((badge, i) => {
      const text = within(articles[i]!).getByText(badge);
      // An ended drop's badge counts toward nothing: no clock icon beside it (design D4).
      expect(text.closest("span")!.querySelector("svg")).toBeNull();
    });
  });

  it("an empty Live now tab opens Home on Upcoming (until the user picks a tab)", async () => {
    for (const drop of Object.values(mock.db.drops))
      if (drop.status === "LIVE") drop.status = "CLOSED";
    await openHome();
    await waitFor(() => expect(tab("Upcoming")).toHaveAttribute("aria-selected", "true"));
    expect(await screen.findByRole("link", { name: "Join · ETB 10" })).toBeInTheDocument();
    fireEvent.click(tab("Live now"));
    expect(tab("Live now")).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByRole("heading", { name: "No drops right now" })).toBeInTheDocument();
  });

  it("the tab is kept in the URL: a tap replaces /?tab=…, so Back from a card's page opens the same tab (review Q1)", async () => {
    await openHome();
    fireEvent.click(await screen.findByRole("tab", { name: "Results" }));
    expect(navigation.replace).toHaveBeenLastCalledWith("/?tab=results", { scroll: false });
    expect(tab("Results")).toHaveAttribute("aria-selected", "true");
  });

  it("opened with ?tab=results (Back, or a reload after telebirr), Home shows Results", async () => {
    await openHome({}, "en", "/?tab=results");
    expect(await screen.findAllByRole("link", { name: "See result" })).toHaveLength(4);
    expect(tab("Results")).toHaveAttribute("aria-selected", "true");
  });

  it("an unknown ?tab= is ignored", async () => {
    await openHome({}, "en", "/?tab=everything");
    expect(await screen.findByRole("link", { name: "Enter live" })).toBeInTheDocument();
    expect(tab("Live now")).toHaveAttribute("aria-selected", "true");
  });

  it("the opening tab is decided once: a later refetch that fills Live now doesn't move the panel (review Q2)", async () => {
    const liveDrop = mock.db.drops[galaxy]!;
    liveDrop.status = "CLOSED";
    const app = (await openHome()) as Opened;
    await waitFor(() => expect(tab("Upcoming")).toHaveAttribute("aria-selected", "true"));
    liveDrop.status = "LIVE";
    await act(() => app.client.refetchQueries({ queryKey: ["drops", "live"] }));
    expect(
      app.client.getQueryData<{ items: unknown[] }>(["drops", "live", true])?.items,
    ).toHaveLength(1);
    // TanStack tells the screen on a timer: let that render land before asserting it changed nothing.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(tab("Upcoming")).toHaveAttribute("aria-selected", "true");
  });

  it("the first card's photo loads eagerly (the page's largest paint), the others lazily", async () => {
    await openHome();
    fireEvent.click(await screen.findByRole("tab", { name: "Results" }));
    await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(4));
    const loading = screen
      .getAllByRole("article")
      .map((article) => article.querySelector("img")?.getAttribute("loading"));
    expect(loading).toEqual(["eager", "lazy", "lazy", "lazy"]);
  });
});

describe("free entry (F04a AC 2, F04 AC 4)", () => {
  it("a drop with entryFeeSantim 0 reads Join · Free, never ETB 0", async () => {
    mock.db.drops[lgTv]!.entryFeeSantim = 0;
    await openHome();
    fireEvent.click(await screen.findByRole("tab", { name: "Upcoming" }));
    expect(await screen.findByRole("link", { name: "Join · Free" })).toHaveAttribute(
      "href",
      `/drop/?id=${lgTv}`,
    );
    expect(document.body).not.toHaveTextContent("ETB 0");
  });
});

describe("header chips (F04a AC 6)", () => {
  it("the server's balance goes to the wallet; no free-bids chip, even when the server reports some (F13 AC 3)", async () => {
    mock.db.wallet.balanceSantim = 125050;
    mock.db.me.freeTokens = 3; // contract 0.12.0 still carries the field (request 018): never shown (ADR-F09)
    await openHome();
    const balance = await screen.findByRole("button", { name: "Balance ETB 1,250.50" });
    // The header shows the title and the balance chip, nothing else (review Q2).
    expect(balance.closest("header")!.textContent).toBe(`Drops${balance.textContent}`);
    expect(screen.queryByText(/free bid/i)).toBeNull();
    fireEvent.click(balance);
    expect(navigation.push).toHaveBeenCalledWith("/wallet/");
  });

  it("outside telebirr: the public lists only — no chips, no wallet or /me request, no isRegistered", async () => {
    await openHome(anonymous());
    expect(await screen.findByRole("article", { name: "Galaxy A17" })).toBeInTheDocument();
    await waitFor(() => expect(requests()).toContain("GET /drops results"));
    expect(screen.queryByRole("button", { name: /Balance/ })).toBeNull();
    expect(requests().filter((r) => !r.startsWith("GET /drops"))).toEqual([]);
    expect(mock.log.every((entry) => !entry.authenticated)).toBe(true);
  });

  it("signed in, the lists are fetched with the session (they carry isRegistered), never before it", async () => {
    await openHome();
    await waitFor(() => expect(requests()).toContain("GET /drops results"));
    const drops = mock.log.filter((entry) => entry.op === "GET /drops");
    expect(drops.map((entry) => [entry.query.status, entry.authenticated])).toEqual([
      ["live", true],
      ["upcoming", true],
      ["results", true],
    ]);
    // Signed in first: no anonymous list was fetched while the session started.
    expect(mock.log.findIndex((entry) => entry.op === "POST /auth/telebirr")).toBe(0);
  });
});

describe("recent winners (F04a AC 7)", () => {
  it("lists the Results tab's drops that have a winner: handle and product, no phone, no amount", async () => {
    await openHome();
    const strip = await screen.findByRole("region", { name: "Recent winners" });
    await waitFor(() => expect(within(strip).getAllByRole("listitem")).toHaveLength(2));
    expect(
      within(strip)
        .getAllByRole("listitem")
        .map((row) => row.textContent),
    ).toEqual(['Abel_77LG 55" TV', "Selam_42Galaxy A17"]);
    expect(strip).not.toHaveTextContent(/ETB|\+251|•/);
    // From the Results tab's own answer: no other request.
    expect(requests().filter((r) => r === "GET /drops results")).toHaveLength(1);
  });

  it("is left out when no ended drop has a winner", async () => {
    for (const result of [won, lost]) mock.db.drops[result]!.winnerHandle = null;
    await openHome();
    expect(await screen.findByRole("article", { name: "Galaxy A17" })).toBeInTheDocument();
    await waitFor(() => expect(requests()).toContain("GET /drops results"));
    expect(screen.queryByRole("region", { name: "Recent winners" })).toBeNull();
  });

  it("is left out, silently, when the results list fails; the live tab still shows (review S4, Q8)", async () => {
    const results = (path: string, request: Request) =>
      path === "/drops" && new URL(request.url).searchParams.get("status") === "results"
        ? problem(403, "FORBIDDEN")
        : undefined;
    const app = await openHome({ answer: results });
    expect(await screen.findByRole("article", { name: "Galaxy A17" })).toBeInTheDocument();
    await waitFor(() =>
      expect(app.sent.filter((request) => request.path === "/drops")).toHaveLength(3),
    );
    expect(screen.queryByRole("region", { name: "Recent winners" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Something went wrong" })).toBeNull();
  });
});

describe("G1 loading", () => {
  it("shows the skeletons while the session starts and the first page loads, then the cards", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    mock.db.me.preferences.locale = "en";
    const app = bootApp({ delay: (path) => (path === "/drops" ? held : undefined) });
    const store = createLocaleStore(() => memoryStorage());
    store.setLocale("en");
    render(
      <QueryClientProvider client={createAppQueryClient(app.session)}>
        <I18nProvider messages={ALL_NAMESPACES} store={store}>
          <SessionGate session={app.session}>
            <HomeScreen api={app.api} session={app.session} />
          </SessionGate>
        </I18nProvider>
      </QueryClientProvider>,
    );
    // Before the session has settled: skeletons, and no list request yet.
    expect(document.querySelectorAll("[data-skeleton]").length).toBeGreaterThan(0);
    await act(() => app.session.start());
    await waitFor(() => expect(app.sent.some((request) => request.path === "/drops")).toBe(true));
    expect(document.querySelectorAll("[data-skeleton]").length).toBeGreaterThan(0);
    expect(screen.queryByRole("article")).toBeNull();
    release();
    expect(await screen.findByRole("article", { name: "Galaxy A17" })).toBeInTheDocument();
    expect(document.querySelector("[data-skeleton]")).toBeNull();
  });
});

describe("G2 empty and drop alerts (F04a AC 4)", () => {
  const emptyAll = () => {
    for (const id of Object.keys(mock.db.drops)) delete mock.db.drops[id];
  };
  const alertsButton = () => screen.findByRole("button", { name: "Turn on drop alerts" });
  const patches = () => mock.log.filter((entry) => entry.op === "PATCH /me/preferences");

  it("an empty tab shows G2 with a practice link", async () => {
    emptyAll();
    await openHome();
    expect(await screen.findByRole("heading", { name: "No drops right now" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try a practice drop" }));
    expect(navigation.push).toHaveBeenCalledWith("/practice/");
  });

  it("Turn on drop alerts sends one PATCH {newDropAlerts:true} with a key, stays busy until the answer, then is gone", async () => {
    emptyAll();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await openHome({ delay: (path) => (path === "/me/preferences" ? held : undefined) });
    const button = await alertsButton();
    fireEvent.click(button);
    fireEvent.click(button); // a double tap is one action
    await waitFor(() => expect(button).toHaveAttribute("aria-busy", "true"));
    expect(mock.db.me.preferences.newDropAlerts).toBe(false);
    const meReads = () => mock.log.filter((entry) => entry.op === "GET /me").length;
    const readsBefore = meReads();
    release();
    expect(
      await screen.findByText("Drop alerts are on. We'll tell you when a new drop opens."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn on drop alerts" })).toBeNull();
    // The body no longer asks for alerts (design D2), and focus is on the line that says they're on (a11y A2).
    expect(screen.getByRole("main")).not.toHaveTextContent(/Turn on alerts/);
    expect(document.activeElement).toHaveTextContent("Drop alerts are on.");
    expect(patches()).toHaveLength(1);
    expect(patches()[0]?.body).toEqual({ newDropAlerts: true });
    expect(patches()[0]?.idempotencyKey).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(mock.db.me.preferences.newDropAlerts).toBe(true);
    // /me is refetched after the answer (invalidated), never patched in the cache.
    await waitFor(() => expect(meReads()).toBe(readsBefore + 1));
  });

  it("a 429 waits Retry-After, busy, and sends the same key once more; the user sees no failure", async () => {
    emptyAll();
    mock.use("preferences:RATE_LIMITED", { once: true, retryAfterS: 1 });
    const sentAt: number[] = [];
    await openHome({
      delay: (path) => void (path === "/me/preferences" && sentAt.push(Date.now())),
    });
    const button = await alertsButton();
    fireEvent.click(button);
    await waitFor(() => expect(patches().map((entry) => entry.status)).toEqual([429]));
    // Waiting out Retry-After: still busy, no failure shown (review Q6).
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("We couldn't turn on alerts. Please try again.")).toBeNull();
    expect(
      await screen.findByText(
        "Drop alerts are on. We'll tell you when a new drop opens.",
        {},
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
    expect(patches().map((entry) => entry.status)).toEqual([429, 200]);
    expect(new Set(patches().map((entry) => entry.idempotencyKey)).size).toBe(1);
    // The resend waited the server's Retry-After (1 s), not less (money M3).
    expect(sentAt[1]! - sentAt[0]!).toBeGreaterThanOrEqual(950);
  });

  it("alerts turned on by the previous identity don't carry over a hand-over: the next one sees the button (F02e)", async () => {
    emptyAll();
    const { client, session } = await openHome();
    fireEvent.click(await alertsButton());
    expect(
      await screen.findByText("Drop alerts are on. We'll tell you when a new drop opens."),
    ).toBeInTheDocument();
    // Whoever signs in next has them off.
    mock.db.me.preferences.newDropAlerts = false;
    refuseNextRefresh(mock);
    await act(() => client.refetchQueries({ queryKey: queryKeys.me }));
    await waitFor(() =>
      expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 }),
    );
    expect(
      screen.queryByText("Drop alerts are on. We'll tell you when a new drop opens."),
    ).toBeNull();
    // The next identity turns them on for itself: a new action, with its own token.
    await act(() => new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50)));
    fireEvent.click(await alertsButton());
    expect(
      await screen.findByText("Drop alerts are on. We'll tell you when a new drop opens."),
    ).toBeInTheDocument();
    expect(patches().map((entry) => [entry.status, entry.authenticated, entry.body])).toEqual([
      [200, true, { newDropAlerts: true }],
      [200, true, { newDropAlerts: true }],
    ]);
    expect(new Set(patches().map((entry) => entry.idempotencyKey)).size).toBe(2);
  });

  it("a failure keeps the button and says so; the next tap is a new action", async () => {
    emptyAll();
    mock.use("preferences:NETWORK", { once: true });
    await openHome();
    fireEvent.click(await alertsButton());
    expect(
      await screen.findByText("We couldn't turn on alerts. Please try again."),
    ).toBeInTheDocument();
    await act(() => new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50))); // past the tap latch
    fireEvent.click(await alertsButton());
    expect(
      await screen.findByText("Drop alerts are on. We'll tell you when a new drop opens."),
    ).toBeInTheDocument();
    expect(patches().map((entry) => entry.status)).toEqual(["NETWORK", 200]);
  });

  it("no alerts button once /me says alerts are on: the note says so instead", async () => {
    emptyAll();
    mock.db.me.preferences.newDropAlerts = true;
    await openHome();
    // The note needs /me: once it shows, /me has answered (review Q5).
    expect(
      await screen.findByText("Drop alerts are on. We'll tell you when a new drop opens."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn on drop alerts" })).toBeNull();
    expect(screen.getByText("New drops are added every day.")).toBeInTheDocument();
  });

  it("switching tabs while the PATCH is in flight keeps the one action busy: a second tap sends nothing (review Q3)", async () => {
    emptyAll();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await openHome({ delay: (path) => (path === "/me/preferences" ? held : undefined) });
    fireEvent.click(await alertsButton());
    await waitFor(() => expect(patches()).toHaveLength(0)); // held on its way out
    fireEvent.click(tab("Results"));
    const again = await screen.findByRole("button", { name: /^Turn on drop alerts/ });
    expect(again).toHaveAttribute("aria-busy", "true");
    fireEvent.click(again);
    release();
    expect(
      await screen.findByText("Drop alerts are on. We'll tell you when a new drop opens."),
    ).toBeInTheDocument();
    expect(patches()).toHaveLength(1);
  });

  it("outside telebirr there is no alerts button (no session to save it to)", async () => {
    emptyAll();
    await openHome(anonymous());
    expect(await screen.findByRole("heading", { name: "No drops right now" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn on drop alerts" })).toBeNull();
  });
});

describe("G3 offline and the generic error (F04a AC 5)", () => {
  it("a network failure shows G3; Try again refetches the tab", async () => {
    mock.use("drops:NETWORK");
    await openHome();
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    mock.reset(); // the network is back
    const retry = screen.getByRole("button", { name: "Try again" });
    retry.focus();
    fireEvent.click(retry);
    expect(await screen.findByRole("article", { name: "Galaxy A17" })).toBeInTheDocument();
    // The focused button is gone: focus is on the tab's content, not the page (a11y A2).
    expect(document.activeElement).toBe(document.querySelector("[data-tab-content]"));
    expect(document.activeElement).toContainElement(card("Galaxy A17"));
  });

  it("the cards loading on their own never take focus (only a retry hands it on)", async () => {
    await openHome();
    expect(await screen.findByRole("article", { name: "Galaxy A17" })).toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
  });

  it("any other failure shows the generic error with Try again", async () => {
    mock.use("drops:FORBIDDEN");
    await openHome();
    expect(
      await screen.findByRole("heading", { name: "Something went wrong" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "You're offline" })).toBeNull();
  });
});

describe("navigation", () => {
  it("the bottom nav marks Drops as the current page; the page leaves room for it", async () => {
    await openHome();
    const nav = await screen.findByRole("navigation");
    expect(within(nav).getByRole("link", { name: "Drops" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(nav).getByRole("link", { name: "Wallet" })).toHaveAttribute("href", "/wallet/");
    expect(screen.getByRole("main").className).toContain(BOTTOM_NAV_SPACE);
  });
});

describe("Amharic", () => {
  it("the tabs, the price and the badge in Amharic", async () => {
    await openHome({}, "am");
    fireEvent.click(await screen.findByRole("tab", { name: "የሚመጡ" }));
    expect(await screen.findByRole("link", { name: "ይቀላቀሉ · ETB 10" })).toBeInTheDocument();
    expect(within(card('LG 55" TV')).getByText(/ይጀምራል$/)).toBeInTheDocument();
  });
});

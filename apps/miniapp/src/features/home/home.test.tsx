// F04a: Home (A2, G1, G2, G3) against the shared mock API through the app's real wiring — the session, the gate, the
// locale sync and the app's QueryClient — as Selam_42 (signed in through the mock telebirr bridge) or a browser
// outside telebirr (anonymous).
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { I18nProvider, TIME_ZONE, createLocaleStore, type Locale } from "@drop/i18n";
import { createTelebirrBridge } from "@drop/telebirr";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppQueryClient } from "../../lib/query-client";
import { SessionGate } from "../../lib/session-gate";
import { bootApp, memoryStorage } from "../../test/app";
import { LocaleSync } from "../locale/locale-sync";
import { HomeScreen } from "./home-screen";

const navigation = vi.hoisted(() => ({ pathname: "/", replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ replace: navigation.replace, push: navigation.push }),
}));
// next/link needs Next's router; a plain anchor keeps the href the app built.
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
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
});
afterEach(() => mock.reset());
afterAll(() => mock.close());

const { galaxy, lgTv, won, lost, cancelled, noWinner } = FIXTURE_IDS;

/** One page load of `/`: the providers as the app mounts them, Home inside the gate. */
async function openHome(options: Parameters<typeof bootApp>[0] = {}, locale: Locale = "en") {
  // LocaleSync follows the user's saved language (Selam_42's is Amharic).
  mock.db.me.preferences.locale = locale;
  const app = bootApp(options);
  const store = createLocaleStore(() => memoryStorage());
  store.setLocale(locale);
  const client = createAppQueryClient(app.session);
  // The app retries a network failure twice with a back-off; here at once, so G3 shows without waiting.
  client.setQueryDefaults(["drops"], { retryDelay: 0 });
  render(
    <QueryClientProvider client={client}>
      <I18nProvider store={store}>
        <LocaleSync api={app.api} session={app.session} store={store} />
        <SessionGate session={app.session}>
          <HomeScreen api={app.api} session={app.session} />
        </SessionGate>
      </I18nProvider>
    </QueryClientProvider>,
  );
  await act(() => app.session.start());
  return app;
}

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
    const badges = within(panel)
      .getAllByRole("article")
      .map((article) => article.querySelector(".absolute")?.textContent);
    const ended = (id: string) =>
      `Ended ${addis(mock.db.drops[id]!.deadlineAt!, { month: "short", day: "numeric" })}`;
    expect(badges).toEqual(["No winner", "Cancelled", ended(lost), ended(won)]);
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
  it("show the server's balance and free bids; the balance goes to the wallet", async () => {
    mock.db.wallet.balanceSantim = 125050;
    await openHome();
    const balance = await screen.findByRole("button", { name: "Balance ETB 1,250.50" });
    expect(screen.getByText("2 free bids")).toBeInTheDocument();
    fireEvent.click(balance);
    expect(navigation.push).toHaveBeenCalledWith("/wallet/");
  });

  it("outside telebirr: the public lists only — no chips, no wallet or /me request, no isRegistered", async () => {
    await openHome(anonymous());
    expect(await screen.findByRole("article", { name: "Galaxy A17" })).toBeInTheDocument();
    await waitFor(() => expect(requests()).toContain("GET /drops results"));
    expect(screen.queryByRole("button", { name: /Balance/ })).toBeNull();
    expect(screen.queryByText(/free bid/)).toBeNull();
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

  it("is left out when no ended drop has a winner, or the list fails", async () => {
    for (const result of [won, lost]) mock.db.drops[result]!.winnerHandle = null;
    await openHome();
    expect(await screen.findByRole("article", { name: "Galaxy A17" })).toBeInTheDocument();
    await waitFor(() => expect(requests()).toContain("GET /drops results"));
    expect(screen.queryByRole("region", { name: "Recent winners" })).toBeNull();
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
        <I18nProvider store={store}>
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
    expect(patches()).toHaveLength(1);
    expect(patches()[0]?.body).toEqual({ newDropAlerts: true });
    expect(patches()[0]?.idempotencyKey).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(mock.db.me.preferences.newDropAlerts).toBe(true);
    // /me is refetched after the answer (invalidated), never patched in the cache.
    await waitFor(() => expect(meReads()).toBe(readsBefore + 1));
  });

  it("a 429 waits Retry-After and sends the same key once more; the user sees no failure", async () => {
    emptyAll();
    mock.use("preferences:RATE_LIMITED", { once: true, retryAfterS: 1 });
    await openHome();
    fireEvent.click(await alertsButton());
    expect(
      await screen.findByText(
        "Drop alerts are on. We'll tell you when a new drop opens.",
        {},
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
    expect(patches().map((entry) => entry.status)).toEqual([429, 200]);
    expect(new Set(patches().map((entry) => entry.idempotencyKey)).size).toBe(1);
    expect(screen.queryByText("Something went wrong")).toBeNull();
  });

  it("a failure keeps the button and says so; the next tap is a new action", async () => {
    emptyAll();
    mock.use("preferences:NETWORK", { once: true });
    await openHome();
    fireEvent.click(await alertsButton());
    expect(
      await screen.findByText("We couldn't turn on alerts. Please try again."),
    ).toBeInTheDocument();
    await act(() => new Promise((resolve) => setTimeout(resolve, 600))); // past the tap latch
    fireEvent.click(await alertsButton());
    expect(
      await screen.findByText("Drop alerts are on. We'll tell you when a new drop opens."),
    ).toBeInTheDocument();
    expect(patches().map((entry) => entry.status)).toEqual(["NETWORK", 200]);
  });

  it("no alerts button once alerts are on, and none outside telebirr", async () => {
    emptyAll();
    mock.db.me.preferences.newDropAlerts = true;
    await openHome();
    expect(await screen.findByRole("heading", { name: "No drops right now" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn on drop alerts" })).toBeNull();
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
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("article", { name: "Galaxy A17" })).toBeInTheDocument();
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
    expect(screen.getByRole("main").className).toContain("pb-[calc(6rem");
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

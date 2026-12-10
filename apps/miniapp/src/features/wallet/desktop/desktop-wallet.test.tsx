// F105: Wallet on desktop. From 1024 px both `/me/wallet` and `/me/transactions` draw the owner's board in its own chunk
// (the H1, the dark balance card on the left, the Transactions panel on the right with its search, chips, day groups and
// footer note); narrower, each route's phone page; a failed chunk brings the phone page back. The chip and the search
// stay on the route's own URL; `/me/transactions` opens with the search focused. Phase 1: no Top-ups chip, no top-up
// card, no telebirr wording. On the app's real wiring against the shared mock server (the sample: ETB 85 of demo money,
// the live Galaxy A17's entry and four bids today). Every state on screen in e2e/desktop-wallet.spec.ts.
import { setupMockServer } from "@drop/api/mocks/node";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { DEVICE_PREFS_KEY, useDevicePrefs } from "../../../state/device-prefs";
import { writeJson } from "../../../state/storage";
import { holdRequests, openScreen } from "../../../test/screen";
import { TransactionsRoute } from "../../transactions/transactions-screen";
import { WalletScreen } from "../wallet-screen";
// The desktop chunk, loaded up front so a wide test finds it ready.
import "./desktop-wallet";

/** While `on`, the desktop chunk throws as it renders: a chunk that failed (F94 plan D19). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop-wallet", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-wallet")>();
  function DesktopWallet(props: Parameters<typeof real.DesktopWallet>[0]) {
    if (boom.on) throw new Error("the desktop chunk failed");
    return <real.DesktopWallet {...props} />;
  }
  return { ...real, DesktopWallet };
});

/** The route, its query and the router's replace (a chip or the search calls it). */
const nav = vi.hoisted(() => ({
  pathname: "/me/wallet/",
  params: new URLSearchParams(),
  replace: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: vi.fn(), replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => nav.params,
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

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

let wide = true;
const native = window.matchMedia;
beforeEach(() => {
  wide = true;
  boom.on = false;
  nav.pathname = "/me/wallet/";
  nav.params = new URLSearchParams();
  nav.replace.mockReset();
  writeJson(DEVICE_PREFS_KEY, { sound: true, hideBalance: false });
  useDevicePrefs.setState(useDevicePrefs.getInitialState(), true);
  useDevicePrefs.getState().hydrate();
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
  vi.useRealTimers();
});

const page = () => document.querySelector<HTMLElement>("[data-desktop-wallet]");
const panel = () => document.querySelector<HTMLElement>("[data-wallet-panel]")!;
const ledgerReads = () => mock.log.filter((entry) => entry.op === "GET /wallet/ledger");
const noRetry = {
  prepare: (client: { setDefaultOptions: (options: object) => void }) =>
    client.setDefaultOptions({ queries: { retry: false } }),
};

function openWallet(options: Parameters<typeof openScreen>[1] = {}) {
  return openScreen((deps) => <WalletScreen api={deps.api} session={deps.session} />, {
    copy: PAGE_MESSAGES.wallet,
    mocked: true,
    ...options,
  });
}
function openTransactions(query = "", options: Parameters<typeof openScreen>[1] = {}) {
  nav.pathname = "/me/transactions/";
  nav.params = new URLSearchParams(query);
  return openScreen((deps) => <TransactionsRoute api={deps.api} session={deps.session} />, {
    copy: PAGE_MESSAGES.transactions,
    mocked: true,
    ...options,
  });
}
/** The panel once its rows have landed. */
async function rowsLanded() {
  await waitFor(() => expect(within(panel()).getAllByRole("listitem").length).toBeGreaterThan(0));
}

describe("Wallet on desktop (F105)", () => {
  it("from 1024 px: the board's page (Wallet, the dark balance card, the Transactions panel and its footer); no phone page", async () => {
    await openWallet();
    await waitFor(() => expect(page()).not.toBeNull());
    await rowsLanded();
    expect(within(page()!).getByRole("heading", { level: 1 })).toHaveTextContent("Wallet");
    expect(screen.getByText("ETB 85")).toBeInTheDocument();
    expect(screen.getByText("Demo money")).toBeInTheDocument();
    expect(
      screen.getByText("Demo money is for trying DROP. It isn't real money."),
    ).toBeInTheDocument();
    expect(
      within(panel()).getByRole("heading", { level: 2, name: "Transactions" }),
    ).toBeInTheDocument();
    expect(
      within(panel()).getByRole("searchbox", { name: "Search by reference" }),
    ).toBeInTheDocument();
    const chips = within(screen.getByRole("group", { name: "Filter transactions" }));
    expect(chips.getAllByRole("button").map((chip) => chip.textContent)).toEqual([
      "All",
      "Entry fees",
      "Bids",
      "Refunds",
    ]);
    // Day groups (Today first) with full names on the rows.
    const headings = within(panel()).getAllByRole("heading", { level: 2 });
    expect(headings.slice(0, 2).map((heading) => heading.textContent)).toEqual([
      "Transactions",
      "Today",
    ]);
    expect(within(panel()).getAllByText("Entry fee · Galaxy A17")).toHaveLength(2);
    expect(panel()).toHaveTextContent("Cancelled drops are refunded here, every birr.");
    // No phone page beside it: no History pill, no Recent, no Back.
    expect(screen.queryByRole("link", { name: /History/ })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Recent" })).toBeNull();
    expect(screen.getByRole("main")).toBe(page());
  });

  it("narrower than 1024 px: the phone page, hidden from 1024 px by CSS; no desktop page", async () => {
    wide = false;
    await openWallet();
    await screen.findByRole("heading", { name: "Recent" });
    expect(page()).toBeNull();
    expect(screen.getByRole("main").parentElement).toHaveClass("lg:hidden");
  });

  it("a desktop chunk that fails: the phone page at every width, shown from 1024 px too", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    boom.on = true;
    await openWallet();
    await screen.findByRole("heading", { name: "Recent" });
    expect(page()).toBeNull();
    expect(screen.getByRole("main").parentElement).not.toHaveClass("lg:hidden");
  });

  it("/me/transactions draws the same page, its search focused once; /me/wallet leaves the focus alone", async () => {
    const transactions = await openTransactions();
    await waitFor(() => expect(page()).not.toBeNull());
    await rowsLanded();
    const search = within(panel()).getByRole("searchbox", { name: "Search by reference" });
    await waitFor(() => expect(search).toHaveFocus());
    expect(within(page()!).getByRole("heading", { level: 1 })).toHaveTextContent("Wallet");
    transactions.view.unmount();
    nav.pathname = "/me/wallet/";
    nav.params = new URLSearchParams();
    await openWallet();
    await rowsLanded();
    expect(
      within(panel()).getByRole("searchbox", { name: "Search by reference" }),
    ).not.toHaveFocus();
  });

  it("a chip stays on the route's own URL (replaced): /me/wallet/?group=BID; the read carries it", async () => {
    nav.params = new URLSearchParams("group=BID");
    await openWallet();
    await rowsLanded();
    expect(screen.getByRole("button", { name: "Bids" })).toHaveAttribute("aria-pressed", "true");
    expect(ledgerReads().at(-1)!.query).toEqual({ group: "BID" });
    fireEvent.click(screen.getByRole("button", { name: "Entry fees" }));
    expect(nav.replace).toHaveBeenCalledWith("/me/wallet/?group=ENTRY", { scroll: false });
  });

  it("the chip and the search build on the route's fixed path, never the browser's (review SEC1)", async () => {
    // A host's rewrite could serve the page at a path that reads as another site's.
    nav.pathname = "//evil.example/";
    await openWallet();
    await rowsLanded();
    fireEvent.click(screen.getByRole("button", { name: "Bids" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/me/wallet/?group=BID", { scroll: false });
  });

  it("with ?group= on /me/transactions the chip is on, the read carries it, a new chip keeps the route", async () => {
    await openTransactions("group=ENTRY");
    await rowsLanded();
    expect(screen.getByRole("button", { name: "Entry fees" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(ledgerReads().at(-1)!.query).toEqual({ group: "ENTRY" });
    fireEvent.click(screen.getByRole("button", { name: "Refunds" }));
    expect(nav.replace).toHaveBeenCalledWith("/me/transactions/?group=REFUND", { scroll: false });
  });

  it("the search reaches the route's URL after the debounce, with the chip, trimmed", async () => {
    nav.params = new URLSearchParams("group=BID");
    await openWallet();
    await rowsLanded();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.change(within(panel()).getByRole("searchbox", { name: "Search by reference" }), {
      target: { value: " DRP-0 " },
    });
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(nav.replace).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(nav.replace).toHaveBeenCalledWith("/me/wallet/?group=BID&q=DRP-0", { scroll: false });
  });

  it("phase 1: no Top-ups chip, no top-up card or link, no telebirr; with flags.topup on, the Top-ups chip", async () => {
    const off = await openWallet();
    await rowsLanded();
    expect(screen.queryByRole("button", { name: "Top-ups" })).toBeNull();
    expect(screen.queryByRole("link", { name: /top up/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /top up/i })).toBeNull();
    expect(
      screen.queryByText(/How much to top up|e\.g\. a phone drop|within 2 minutes|Chat with us/),
    ).toBeNull();
    // The rows' own "Top-up · telebirr" labels are history; nothing else names telebirr.
    const words = (page()!.textContent ?? "").replaceAll("Top-up · telebirr", "");
    expect(words).not.toMatch(/telebirr/i);
    off.view.unmount();
    mock.db.config.flags.topup = true;
    await openWallet();
    await rowsLanded();
    expect(screen.getByRole("button", { name: "Top-ups" })).toBeInTheDocument();
    // The top-up card and its footer line wait for F04g (plan D4).
    expect(screen.queryByText(/How much to top up|within 2 minutes/)).toBeNull();
  });

  it("Hide balance masks the card's figure and is kept on the device", async () => {
    writeJson(DEVICE_PREFS_KEY, { sound: true, hideBalance: true });
    useDevicePrefs.setState(useDevicePrefs.getInitialState(), true);
    useDevicePrefs.getState().hydrate();
    await openWallet();
    await rowsLanded();
    expect(screen.getByText("ETB •••")).toBeInTheDocument();
    expect(screen.queryByText("ETB 85")).toBeNull();
    const eye = screen.getByRole("button", { name: "Hide balance" });
    expect(eye).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(eye);
    expect(await screen.findByText("ETB 85")).toBeInTheDocument();
  });

  it("the demo-low line (Me's rule) in the card when the balance can't cover the cheapest open drop", async () => {
    mock.db.wallet.balanceSantim = 500;
    const low = await openWallet();
    expect(
      await screen.findByText("Your demo balance is used up. Ask the DROP team for more."),
    ).toBeInTheDocument();
    low.view.unmount();
    // With top-ups on, the same balance gets no such line (a top-up is the way out: review M2).
    mock.db.config.flags.topup = true;
    await openWallet();
    expect(await screen.findByText("ETB 5")).toBeInTheDocument();
    await rowsLanded();
    expect(screen.queryByText(/demo balance is used up/)).toBeNull();
  });

  it("loading: the title and the skeleton's shapes in place; the page once the wallet lands", async () => {
    const gate = holdRequests("/wallet");
    await openWallet({ delay: gate.delay });
    await waitFor(() => expect(page()).not.toBeNull());
    expect(within(page()!).getByRole("heading", { level: 1 })).toHaveTextContent("Wallet");
    expect(page()!.querySelector("[data-wallet-loading]")).not.toBeNull();
    expect(screen.queryByText(/ETB/)).toBeNull();
    gate.release();
    expect(await screen.findByText("ETB 85")).toBeInTheDocument();
    expect(page()!.querySelector("[data-wallet-loading]")).toBeNull();
  });

  it("the wallet read offline: the title and the offline state with Try again, no figure", async () => {
    mock.use("wallet:NETWORK");
    await openWallet(noRetry);
    expect(await screen.findByText(/You're offline/)).toBeInTheDocument();
    expect(within(page()!).getByRole("heading", { level: 1 })).toHaveTextContent("Wallet");
    expect(screen.queryByText(/ETB/)).toBeNull();
    expect(document.querySelector("[data-wallet-panel]")).toBeNull();
  });

  it("the history failing: the state inside the panel, the balance card stays", async () => {
    mock.use("ledger:NETWORK");
    await openWallet(noRetry);
    expect(await screen.findByText("ETB 85")).toBeInTheDocument();
    expect(await within(panel()).findByText(/You're offline/)).toBeInTheDocument();
    expect(within(panel()).getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("no history yet: the empty card in the panel, phase 1's line", async () => {
    mock.db.ledger.length = 0;
    await openWallet();
    await waitFor(() => expect(document.querySelector("[data-wallet-panel]")).not.toBeNull());
    expect(
      await within(panel()).findByRole("heading", { name: "No transactions yet" }),
    ).toBeInTheDocument();
    expect(
      within(panel()).getByText("Entry fees, bids and refunds will show up here."),
    ).toBeInTheDocument();
    expect(panel()).toHaveTextContent("Cancelled drops are refunded here, every birr.");
  });

  it("a filter with nothing in it: no results, never the empty card", async () => {
    nav.params = new URLSearchParams("group=REFUND");
    await openWallet();
    await waitFor(() => expect(document.querySelector("[data-wallet-panel]")).not.toBeNull());
    expect(
      await within(panel()).findByRole("heading", { name: "No transactions match." }),
    ).toBeInTheDocument();
    expect(within(panel()).queryByText("No transactions yet")).toBeNull();
  });

  it("signed out: no balance the server didn't send, and no wallet read", async () => {
    // SessionGate keeps a signed-in route blank meanwhile (it sends the user to A1); nothing of the wallet is drawn.
    const app = await openWallet({ insideTelebirr: false });
    // Settled with no one signed in: the render that decides the page's reads has run (no timed wait: review Q5).
    await waitFor(() => expect(app.session.getSnapshot().status).toBe("anonymous"));
    await act(async () => {});
    expect(screen.queryByText(/ETB/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Hide balance" })).toBeNull();
    expect(mock.log.some((entry) => entry.op === "GET /wallet")).toBe(false);
  });
});

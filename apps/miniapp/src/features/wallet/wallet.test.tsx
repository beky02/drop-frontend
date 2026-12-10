// F34a AC 1, F105 AC 4–5: H1 Wallet on the app's wiring and the mock, at phone width (the row-11 board). The balance is
// the API's santim formatted once; "Hide balance" masks it and survives a reload (the device-prefs store's storage); with
// `flags.topup` off there is no top-up card, button, PIN line or telebirr wording, and no limit line in any phase (F105
// plan D3); a waiting top-up is never added to the balance. No own-number row (F105 plan D2). Recent shows the newest 3
// rows, folded as on H2, or the empty card. Signed out, no balance is drawn.
import { createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { DEVICE_PREFS_KEY, useDevicePrefs } from "../../state/device-prefs";
import { readJson, writeJson } from "../../state/storage";
import { renderLiveRoom } from "../../test/live-room";
import { WalletScreen } from "./wallet-screen";

vi.mock("next/navigation", () => ({
  usePathname: () => "/me/wallet/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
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

type Mock = ReturnType<typeof createMockApi>;
let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  window.sessionStorage.clear();
  writeJson(DEVICE_PREFS_KEY, { sound: true, hideBalance: false });
  useDevicePrefs.setState(useDevicePrefs.getInitialState(), true);
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
});
afterEach(() => vi.useRealTimers());

async function open(prepare: (mock: Mock) => void = () => {}, { signedOut = false } = {}) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  // The shell reads the saved preferences on every route (AppShell); the screen is rendered without it here.
  useDevicePrefs.getState().hydrate();
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.wallet,
    route: (deps) => <WalletScreen api={deps.api} session={deps.session} />,
    // Outside telebirr the session settles anonymous (F23a).
    ...(signedOut
      ? { bridge: () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false }) }
      : {}),
  });
  await run(300);
  return { ...room, mock };
}

const balance = () => screen.getByText(/^ETB (85|•••)$/);

/** The live drop's bids #1 and #2 moved into one minute (30 s apart), as the board's "Bids #1–2" at 7:53. */
function bidsInOneMinute(mock: Mock) {
  const bid = (n: number) =>
    mock.db.ledger.find(
      (row) =>
        row.type === "BID_DEBIT" &&
        row.labelOf.kind === "bid" &&
        row.labelOf.n === n &&
        row.dropId === mock.db.ledger[0]!.dropId,
    )!;
  // Both inside bid #1's clock minute, 30 s apart, whatever second the fixture's clock is at.
  const minute = Math.floor(Date.parse(bid(1).createdAt) / 60_000) * 60_000;
  bid(1).createdAt = new Date(minute + 5_000).toISOString();
  bid(2).createdAt = new Date(minute + 35_000).toISOString();
}

describe("H1 Wallet (F34a AC 1)", () => {
  it("the balance is the API's, formatted once, labelled demo money with its note", async () => {
    await open();
    expect(screen.getAllByText("ETB 85")).toHaveLength(1);
    expect(screen.getByText("Demo money")).toBeInTheDocument();
    expect(
      screen.getByText("Demo money is for trying DROP. It isn't real money."),
    ).toBeInTheDocument();
  });

  it("follows the server: another balance reads as it is sent", async () => {
    await open((mock) => {
      mock.db.wallet.balanceSantim = 123_450;
    });
    expect(screen.getByText("ETB 1,234.50")).toBeInTheDocument();
  });

  it("Hide balance masks it, and it stays hidden after a reload", async () => {
    const page = await open();
    const toggle = screen.getByRole("button", { name: "Hide balance" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(toggle);
    await run(50);
    expect(balance()).toHaveTextContent("ETB •••");
    expect(screen.queryByText("ETB 85")).toBeNull();
    expect(
      readJson(DEVICE_PREFS_KEY, (value) => value as { hideBalance: boolean }, {
        hideBalance: false,
      }),
    ).toMatchObject({
      hideBalance: true,
    });
    // A reload: a fresh store reads the saved preference.
    page.view.unmount();
    useDevicePrefs.setState(useDevicePrefs.getInitialState(), true);
    await open();
    expect(balance()).toHaveTextContent("ETB •••");
    expect(screen.getByRole("button", { name: "Hide balance" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("with flags.topup off: no top-up card, preset, button, PIN line or telebirr wording (F105 AC 5)", async () => {
    await open();
    expect(screen.getByText("ETB 85")).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByText(/How much to top up/)).toBeNull();
    expect(screen.queryByRole("button", { name: /top up/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /top up/i })).toBeNull();
    expect(screen.queryByText(/PIN/)).toBeNull();
    expect(screen.queryByText(/e\.g\. a phone drop/)).toBeNull();
    expect(document.body.textContent).not.toMatch(/telebirr/i);
  });

  it("no limit line with flags.saferPlay off, and none with it on: not built in this task (F105 AC 5, plan D3)", async () => {
    // The mock's wallet carries today's spend and the daily limit; neither is drawn.
    const off = await open((mock) => {
      mock.db.config.flags.saferPlay = false;
    });
    expect(screen.getByText("ETB 85")).toBeInTheDocument();
    expect(screen.queryByText(/Daily limit|used today|My limits/)).toBeNull();
    off.view.unmount();
    await open((mock) => {
      mock.db.config.flags.saferPlay = true;
    });
    expect(screen.getByText("ETB 85")).toBeInTheDocument();
    expect(screen.queryByText(/Daily limit|used today|My limits/)).toBeNull();
  });

  it("no withdraw: nothing ever sends money back out (06-acceptance §6; O1)", async () => {
    await open();
    expect(screen.getByText("ETB 85")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: /withdraw|cash out|send .*telebirr|return .*balance|refund .*telebirr|back to telebirr/i,
      }),
    ).toBeNull();
    expect(
      screen.queryByRole("link", {
        name: /withdraw|cash out|send .*telebirr|return .*balance|refund .*telebirr|back to telebirr/i,
      }),
    ).toBeNull();
  });

  it("a waiting top-up is never added to the balance", async () => {
    await open((mock) => {
      mock.db.wallet.waitingTopupSantim = 5_000;
    });
    expect(screen.getByText("ETB 85")).toBeInTheDocument();
    expect(screen.queryByText("ETB 135")).toBeNull();
  });

  it("no own-number row: the new board shows the number only in the top-up card (F105 plan D2)", async () => {
    const page = await open();
    expect(screen.getByText("ETB 85")).toBeInTheDocument();
    const text = (document.body.textContent ?? "").replaceAll("\u00a0", " ");
    expect(text).not.toContain(page.mock.db.me.phoneMaskedOwn);
    expect(text).not.toMatch(/\+251/);
    expect(screen.queryByText("Verified by SMS")).toBeNull();
  });

  it("signed out: no balance at all, never an ETB 0 the server didn't send", async () => {
    // Review M1/Q1: the wallet read is off without a session, so there is no figure to draw.
    const page = await open(() => {}, { signedOut: true });
    await run(1000);
    expect(screen.queryByText(/ETB/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Hide balance" })).toBeNull();
    expect(page.mock.log.some((entry) => entry.op === "GET /wallet")).toBe(false);
  });

  it("Log out from a loaded wallet: the balance card and the own number go with the user, no ETB figure left (F12c money M1)", async () => {
    // The wallet is a signed-in route: signed out, SessionGate sends the user to A1 and draws nothing of it meanwhile.
    const page = await open();
    expect(screen.getByText("ETB 85")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide balance" })).toBeInTheDocument();
    await act(() => page.session.signOut());
    await run(1000);
    expect(page.session.getSnapshot()).toMatchObject({ status: "anonymous" });
    expect(document.body.textContent).not.toMatch(/ETB/);
    expect(screen.queryByText("Balance")).toBeNull();
    expect(screen.queryByText("Demo money")).toBeNull();
    expect(screen.queryByRole("button", { name: "Hide balance" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/\+251/);
  });

  it("Recent: the newest 3 rows, folded as on H2 (bids in one minute), and See all opens the history", async () => {
    await open(bidsInOneMinute);
    const recent = screen.getByRole("heading", { name: "Recent" }).closest("section")!;
    const rows = within(recent).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    // The live Galaxy A17's bids #4 and #3 a few minutes apart, then #1 and #2 in one minute, folded (the board's story).
    expect(rows.map((row) => row.querySelector("[data-row-title]")?.textContent)).toEqual([
      "Bid #4 · Galaxy A17",
      "Bid #3 · Galaxy A17",
      "Bids #1–2 · Galaxy A17",
    ]);
    expect(rows[2]).toHaveTextContent("−ETB 5");
    expect(within(recent).getByRole("link", { name: "See all ›" })).toHaveAttribute(
      "href",
      "/me/transactions/",
    );
  });

  it("Recent with no history: the empty card with phase 1's line, no See all (F105 plan D10)", async () => {
    await open((mock) => {
      mock.db.ledger.length = 0;
    });
    await run(500);
    const recent = screen.getByRole("heading", { name: "Recent" }).closest("section")!;
    expect(
      within(recent).getByRole("heading", { name: "No transactions yet" }),
    ).toBeInTheDocument();
    expect(
      within(recent).getByText("Entry fees, bids and refunds will show up here."),
    ).toBeInTheDocument();
    expect(within(recent).queryByRole("link", { name: "See all ›" })).toBeNull();
    expect(within(recent).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("demo balance used up (money.demoLow) when it can't cover the cheapest open drop: Me's rule (F34b)", async () => {
    // The owner, 29 Nov 2026: the same condition as Me's smart button (smart-button.ts isDemoLow).
    await open((mock) => {
      mock.db.wallet.balanceSantim = 500;
    });
    await run(500);
    expect(
      screen.getByText("Your demo balance is used up. Ask the DROP team for more."),
    ).toBeInTheDocument();
  });

  it("no demo-low line when the balance covers the cheapest open drop, with top-ups on, or with a list unknown", async () => {
    const covered = await open();
    await run(500);
    expect(screen.queryByText(/demo balance is used up/)).toBeNull();
    covered.view.unmount();
    const topup = await open((mock) => {
      mock.db.wallet.balanceSantim = 500;
      mock.db.config.flags.topup = true;
    });
    await run(500);
    expect(screen.queryByText(/demo balance is used up/)).toBeNull();
    topup.view.unmount();
    const failed = await open((mock) => {
      mock.db.wallet.balanceSantim = 500;
      mock.handlers.unshift(mock.scenario("drops:NETWORK"));
    });
    await run(15_000);
    expect(failed.mock.log.some((entry) => entry.op === "GET /drops")).toBe(true);
    expect(screen.queryByText(/demo balance is used up/)).toBeNull();
  });

  it("offline: its state with Try again", async () => {
    await open((mock) => {
      mock.handlers.unshift(mock.scenario("wallet:NETWORK"));
    });
    await run(5000);
    expect(screen.getByText(/You're offline/)).toBeInTheDocument();
  });
});

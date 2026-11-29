// F34a AC 1: H1 Wallet on the app's wiring and the mock. The balance is the API's santim formatted once; "Hide balance"
// masks it and survives a reload (the device-prefs store's storage); with `flags.topup` off there is no preset, top-up
// button or PIN line; a waiting top-up is never added to the balance. The own mask, with "Verified by SMS" only when
// `Me.verification` says SMS; Recent shows the newest 3 rows, folded as on H2. Signed out, no balance is drawn.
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

  it("with flags.topup off: no preset, no top-up button, no PIN line", async () => {
    await open();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("button", { name: /top up/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /top up/i })).toBeNull();
    expect(screen.queryByText(/PIN/)).toBeNull();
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

  it("the own masked number with Verified by SMS, never a full number", async () => {
    await open();
    expect(screen.getByText("Verified by SMS")).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/\+251\s9••\s•••\s142/);
    expect(document.body.textContent).not.toMatch(/912\s?345\s?142/);
  });

  it("Verified by SMS only when Me.verification says SMS (as Me's card): a telebirr account has no line", async () => {
    // A telebirr account (phase 2's login) isn't SMS-proved: its own line stays hidden while that login is off.
    await open((mock) => {
      mock.db.me.verification = "TELEBIRR_KYC";
    });
    expect(document.body.textContent).toMatch(/\+251\s9••\s•••\s142/);
    expect(screen.queryByText("Verified by SMS")).toBeNull();
  });

  it("the own number's mask, never the 2-digit one others may see (0.13.26, rule 9; F30e)", async () => {
    const page = await open();
    const text = (document.body.textContent ?? "").replaceAll("\u00a0", " ");
    expect(text).toContain(page.mock.db.me.phoneMaskedOwn);
    expect(text).not.toContain(page.mock.db.me.phoneMasked);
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

  it("Recent: the newest 3 rows, folded as on H2, and See all opens the history", async () => {
    await open();
    const recent = screen.getByRole("heading", { name: "Recent" }).closest("section")!;
    const rows = within(recent).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    // The live Galaxy A17's four bids fold into one row.
    expect(rows[0]).toHaveTextContent("Bids #1–4 · Galaxy A17");
    expect(within(recent).getByRole("link", { name: "See all ›" })).toHaveAttribute(
      "href",
      "/me/transactions/",
    );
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

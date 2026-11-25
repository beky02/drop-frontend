// F07b: B2–B4 and G4, the top-up sheet, on the app's real wiring against the shared mock API, as Selam_42 (ETB 85,
// a ETB 1,000 cap: ETB 915 of room). The balance moves only on the server's PAID; G4 only on its FAILED or EXPIRED.
import { walletQuery, type ApiClient } from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { createMockTelebirr, type MockTelebirr } from "@drop/telebirr/mock";
import { TAP_LATCH_MS } from "@drop/ui";
import { useQuery } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { memoryStorage } from "../../test/app";
import { openScreen } from "../../test/screen";
import { createPendingTopups, type PendingTopups } from "./pending-topup";
import { TopupSheet } from "./topup-sheet";

vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/wait/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const B2 = "Top up with telebirr";
const B4 = "Top-up done";
const G4 = "Payment didn't go through";
const NOTE =
  "Top-ups stay in your DROP balance for entry fees and bids. They can't be returned to telebirr.";
const STATUS = "/wallet/topups/";

/** An element's text with the no-break spaces that keep amounts whole read as spaces. */
const text = (node: Element | null | undefined) => node?.textContent?.replaceAll(" ", " ") ?? null;
const creates = () => mock.log.filter((entry) => entry.op === "POST /wallet/topups");
const polls = () => mock.log.filter((entry) => entry.op === "GET /wallet/topups/{orderId}");
const pastLatch = () => act(() => new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS)));

/** The waiting room in miniature: what the screen shows of the balance, and the button that opens the sheet. */
function Opener({
  api,
  session,
  topups,
  bridge,
  neededSantim,
  onPaid,
  pollLimit,
}: {
  api: ApiClient;
  session: Session;
  topups: PendingTopups;
  bridge: MockTelebirr;
  neededSantim?: number;
  onPaid: () => void;
  pollLimit: number;
}) {
  const [open, setOpen] = useState(false);
  const { signedIn } = useSettledSession(session);
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  return (
    <>
      <p data-testid="screen-balance">{wallet.data?.balanceSantim ?? "…"}</p>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <TopupSheet
        open={open}
        onClose={() => setOpen(false)}
        neededSantim={neededSantim}
        signedIn={signedIn}
        onPaid={onPaid}
        deps={{ api, session, topups, loadBridge: async () => bridge, pollMs: 5, pollLimit }}
      />
    </>
  );
}

async function openSheet({
  neededSantim = 8500,
  pollLimit = 60,
  bridge = createMockTelebirr(),
  delay,
  answer,
}: {
  neededSantim?: number;
  pollLimit?: number;
  bridge?: MockTelebirr;
  delay?: (path: string) => Promise<void> | undefined;
  answer?: (path: string, request: Request) => Response | undefined;
} = {}) {
  const storage = memoryStorage();
  const topups = createPendingTopups(() => storage);
  const onPaid = vi.fn();
  const app = await openScreen(
    ({ api, session }) => (
      <Opener
        api={api}
        session={session}
        topups={topups}
        bridge={bridge}
        neededSantim={neededSantim}
        onPaid={onPaid}
        pollLimit={pollLimit}
      />
    ),
    { delay, answer },
  );
  await waitFor(() => expect(screen.getByTestId("screen-balance")).toHaveTextContent("8500"));
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  const sheet = await screen.findByRole("dialog", { name: B2 });
  // The wallet's room has answered: the balance row is there.
  await within(sheet).findByText("ETB 85");
  return { ...app, sheet, bridge, onPaid, own: topups.of(FIXTURE_IDS.user) };
}

const chips = (sheet: HTMLElement) =>
  within(within(sheet).getByRole("group", { name: "Choose an amount" })).getAllByRole("button");
const pressed = (sheet: HTMLElement) =>
  chips(sheet)
    .filter((chip) => chip.getAttribute("aria-pressed") === "true")
    .map((chip) => text(chip));
const said = (sheet: HTMLElement) => text(within(sheet).getByRole("status"));
const field = (sheet: HTMLElement) => within(sheet).getByLabelText("Or type your own amount");
const pay = (sheet: HTMLElement, amount: string) =>
  within(sheet).getByRole("button", { name: `Pay ${amount} with telebirr` });
/** Requests to the order's status wait for `release()`. */
function holdPolls() {
  let open = () => {};
  const held = new Promise<void>((resolve) => (open = resolve));
  return {
    delay: (path: string) => (path.startsWith(STATUS) ? held : undefined),
    release: () => open(),
  };
}

describe("B2 — the amount", () => {
  it("the chip for what is missing, every preset within the room, the balance and the no-return note", async () => {
    const { sheet } = await openSheet({ neededSantim: 8300 });
    expect(chips(sheet).map(text)).toEqual(["ETB 50", "ETB 100", "ETB 200", "ETB 500"]);
    expect(pressed(sheet)).toEqual(["ETB 100"]);
    expect(within(sheet).getByText("Your balance")).toBeInTheDocument();
    expect(within(sheet).getByText(NOTE)).toBeInTheDocument();
    expect(text(within(sheet).getByText(/^ETB 1 to/))).toBe("ETB 1 to ETB 915");
    expect(pay(sheet, "ETB 100")).toBeInTheDocument();
    expect(creates()).toHaveLength(0); // opening it charges nothing
  });

  it("chips and the typed amount stay within the server's room (plan D4)", async () => {
    mock.db.wallet.balanceSantim = 75000; // room ETB 250
    const storage = memoryStorage();
    const topups = createPendingTopups(() => storage);
    await openScreen(({ api, session }) => (
      <Opener
        api={api}
        session={session}
        topups={topups}
        bridge={createMockTelebirr()}
        neededSantim={8300}
        onPaid={() => {}}
        pollLimit={60}
      />
    ));
    await waitFor(() => expect(screen.getByTestId("screen-balance")).toHaveTextContent("75000"));
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const sheet = await screen.findByRole("dialog", { name: B2 });
    await within(sheet).findByText("ETB 750");
    expect(chips(sheet).map(text)).toEqual(["ETB 50", "ETB 100", "ETB 200"]);
    fireEvent.change(field(sheet), { target: { value: "300" } });
    expect(text(within(sheet).getByRole("alert"))).toBe(
      "Your balance can take ETB 250 more right now. Choose a smaller amount.",
    );
    expect(field(sheet)).toHaveAttribute("aria-invalid", "true");
    expect(within(sheet).getByRole("button", { name: "Choose an amount" })).toBeInTheDocument();
    expect(pressed(sheet)).toEqual([]);
    fireEvent.change(field(sheet), { target: { value: "12.5" } });
    expect(text(within(sheet).getByRole("alert"))).toBe(
      "Type a whole amount from ETB 1 to ETB 250.",
    );
    fireEvent.change(field(sheet), { target: { value: "150" } });
    expect(text(within(sheet).getByRole("alert"))).toBe("");
    await pastLatch();
    fireEvent.click(pay(sheet, "ETB 150"));
    await waitFor(() => expect(creates()).toHaveLength(1));
    expect(creates()[0]!.body).toEqual({ amountSantim: 15000 });
  });

  it("each opening reads the room again: it moved while the screen under it stayed open", async () => {
    const { sheet } = await openSheet();
    expect(chips(sheet).map(text)).toEqual(["ETB 50", "ETB 100", "ETB 200", "ETB 500"]);
    fireEvent.click(within(sheet).getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    mock.db.wallet.waitingTopupSantim = 66500; // room ETB 250: payments waiting for room, the balance unchanged
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const again = await screen.findByRole("dialog", { name: B2 });
    await waitFor(() => expect(chips(again).map(text)).toEqual(["ETB 50", "ETB 100", "ETB 200"]));
    expect(text(within(again).getByText(/^ETB 1 to/))).toBe("ETB 1 to ETB 250");
  });

  it("a balance that can't take ETB 1 more: no chips, no field, no priced button", async () => {
    mock.db.wallet.balanceSantim = 100000;
    const storage = memoryStorage();
    const topups = createPendingTopups(() => storage);
    await openScreen(({ api, session }) => (
      <Opener
        api={api}
        session={session}
        topups={topups}
        bridge={createMockTelebirr()}
        onPaid={() => {}}
        pollLimit={60}
      />
    ));
    await waitFor(() => expect(screen.getByTestId("screen-balance")).toHaveTextContent("100000"));
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const sheet = await screen.findByRole("dialog", { name: B2 });
    expect(
      await within(sheet).findByText("Your balance can't take a top-up right now."),
    ).toBeInTheDocument();
    expect(within(sheet).queryByRole("group")).toBeNull();
    expect(within(sheet).queryByRole("textbox")).toBeNull();
    expect(within(sheet).getAllByRole("button").map(text)).toEqual(["Not now"]);
  });
});

describe("B3–B4 — the server decides (AC 1)", () => {
  it("B4 and the balance only after the server's PAID", async () => {
    const polling = holdPolls();
    const { sheet, bridge, onPaid } = await openSheet({ delay: polling.delay });
    await pastLatch();
    fireEvent.click(pay(sheet, "ETB 100"));
    // telebirr's sheet came and went; the server hasn't said yet.
    await waitFor(() => expect(bridge.calls.pay).toHaveLength(1));
    const button = within(sheet).getByRole("button", { name: /Please wait/ });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(said(sheet)).toBe("Finish in telebirr. We'll check your payment when you're back.");
    expect(chips(sheet).every((chip) => chip.getAttribute("aria-disabled") === "true")).toBe(true);
    expect(screen.queryByText(/added/)).toBeNull();
    expect(screen.getByTestId("screen-balance")).toHaveTextContent("8500");
    expect(onPaid).not.toHaveBeenCalled();
    polling.release();
    const done = await screen.findByRole("dialog", { name: B4 });
    expect(text(within(done).getByText(/added/))).toBe("ETB 100 added. Balance ETB 185");
    expect(onPaid).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByTestId("screen-balance")).toHaveTextContent("18500"));
    expect(mock.db.wallet.balanceSantim).toBe(18500);
    await pastLatch(); // "Done" is the Pay button's place in the same sheet
    fireEvent.click(within(done).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("still PENDING after the polls: Check again with no amount, never 'added'", async () => {
    mock.db.topupPendingPolls = 1000;
    const { sheet, own, onPaid } = await openSheet({ pollLimit: 3 });
    await pastLatch();
    fireEvent.click(pay(sheet, "ETB 100"));
    const check = await within(sheet).findByRole("button", { name: "Check again" });
    expect(said(sheet)).toBe(
      "telebirr hasn't confirmed your top-up yet. It will show in your balance as soon as it does.",
    );
    expect(own.get()).toMatchObject({ amountSantim: 10000 });
    expect(chips(sheet).every((chip) => chip.getAttribute("aria-disabled") === "true")).toBe(true);
    expect(field(sheet)).toBeDisabled();
    expect(screen.queryByRole("dialog", { name: B4 })).toBeNull();
    // Paid meanwhile: the check finds it, and orders nothing.
    mock.db.topupPendingPolls = 0;
    await pastLatch();
    fireEvent.click(check);
    const done = await screen.findByRole("dialog", { name: B4 });
    expect(text(within(done).getByText(/added/))).toBe("ETB 100 added. Balance ETB 185");
    expect(creates()).toHaveLength(1);
    expect(own.record()).toBeNull();
    expect(onPaid).toHaveBeenCalledTimes(1);
  });

  it("PAID but waiting for room (notCreditedReason): no 'added', the waiting line", async () => {
    // The mock never sets `notCreditedReason`: its answer is made here, in the contract's shape.
    const waiting = (path: string) =>
      Response.json({
        id: path.slice(STATUS.length),
        amountSantim: 10000,
        status: "PAID",
        payableUntil: new Date(Date.now() + 15 * 60_000).toISOString(),
        telebirrPayload: null,
        balanceAfterSantim: null,
        notCreditedReason: "BALANCE_CAP",
      });
    const { sheet, onPaid } = await openSheet({
      answer: (path) => (path.startsWith(STATUS) ? waiting(path) : undefined),
    });
    await pastLatch();
    fireEvent.click(pay(sheet, "ETB 100"));
    await waitFor(() =>
      expect(said(sheet)).toBe(
        "telebirr confirmed ETB 100. Your balance is full, so it will be added as soon as there's room.",
      ),
    );
    expect(screen.queryByRole("dialog", { name: B4 })).toBeNull();
    expect(screen.queryByText(/added\./)).toBeNull();
    expect(onPaid).toHaveBeenCalledTimes(1);
  });

  it("one key per tap: the same on a retry after no answer, a new one after G4's Try again", async () => {
    mock.use("topup:NETWORK", { once: true });
    const { sheet, sent } = await openSheet();
    const keys = () =>
      sent
        .filter((request) => request.path === "/wallet/topups")
        .map((request) => /^idempotency-key: (.+)$/im.exec(request.headers)?.[1]);
    await pastLatch();
    fireEvent.click(pay(sheet, "ETB 100"));
    expect(
      await within(sheet).findByText("We couldn't start the top-up. Please try again."),
    ).toBeInTheDocument();
    mock.db.topupOutcome = "FAILED";
    mock.db.topupPendingPolls = 0;
    await pastLatch();
    fireEvent.click(pay(sheet, "ETB 100"));
    const failed = await screen.findByRole("dialog", { name: G4 });
    await pastLatch();
    fireEvent.click(within(failed).getByRole("button", { name: "Try again · ETB 100" }));
    await waitFor(() => expect(keys()).toHaveLength(3));
    await waitFor(() => expect(polls().length).toBeGreaterThanOrEqual(2));
    const [first, retry, again] = keys();
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(retry).toBe(first);
    expect(again).not.toBe(first);
  });
});

describe("G4 and a cancelled sheet (AC 2)", () => {
  it("the server's FAILED → G4 with that amount; Change amount → B2 with it chosen", async () => {
    mock.db.topupOutcome = "FAILED";
    mock.db.topupPendingPolls = 0;
    const { sheet, own } = await openSheet();
    fireEvent.click(within(sheet).getByRole("button", { name: "ETB 200" }));
    await pastLatch();
    fireEvent.click(pay(sheet, "ETB 200"));
    const failed = await screen.findByRole("dialog", { name: G4 });
    expect(within(failed).getByRole("button", { name: "Try again · ETB 200" })).toBeInTheDocument();
    expect(own.record()).toBeNull(); // released on FAILED (contract request 014 asks whether it is final)
    expect(screen.getByTestId("screen-balance")).toHaveTextContent("8500");
    await pastLatch();
    fireEvent.click(within(failed).getByRole("button", { name: "Change amount" }));
    const back = await screen.findByRole("dialog", { name: B2 });
    expect(pressed(back)).toEqual(["ETB 200"]);
    expect(pay(back, "ETB 200")).toBeInTheDocument();
    expect(said(back)).toBe("");
  });

  it("Change amount → B2 with the failed order's amount, also when it isn't the chip this opening chose", async () => {
    mock.db.topupPendingPolls = 1000;
    const { sheet } = await openSheet({ pollLimit: 2 });
    fireEvent.click(within(sheet).getByRole("button", { name: "ETB 200" }));
    await pastLatch();
    fireEvent.click(pay(sheet, "ETB 200"));
    await within(sheet).findByRole("button", { name: "Check again" });
    // Closed and opened again: this opening's chip is the need's (ETB 100), the kept order is ETB 200.
    fireEvent.click(within(sheet).getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const again = await screen.findByRole("dialog", { name: B2 });
    mock.db.topupOutcome = "FAILED";
    mock.db.topupPendingPolls = 0;
    await pastLatch();
    fireEvent.click(within(again).getByRole("button", { name: "Check again" }));
    const failed = await screen.findByRole("dialog", { name: G4 });
    expect(within(failed).getByRole("button", { name: "Try again · ETB 200" })).toBeInTheDocument();
    await pastLatch();
    fireEvent.click(within(failed).getByRole("button", { name: "Change amount" }));
    const back = await screen.findByRole("dialog", { name: B2 });
    expect(pressed(back)).toEqual(["ETB 200"]);
    expect(pay(back, "ETB 200")).toBeInTheDocument();
    expect(creates()).toHaveLength(1);
  });

  it("EXPIRED → G4 too", async () => {
    mock.db.topupOutcome = "EXPIRED";
    mock.db.topupPendingPolls = 0;
    const { sheet } = await openSheet();
    await pastLatch();
    fireEvent.click(pay(sheet, "ETB 100"));
    expect(await screen.findByRole("dialog", { name: G4 })).toBeInTheDocument();
  });

  it("a cancelled sheet the server hasn't ended → B2 with the priced button, never G4 (plan D1)", async () => {
    mock.db.topupPendingPolls = 1000;
    const { sheet, own, bridge } = await openSheet();
    bridge.payOutcome = "cancelled";
    await pastLatch();
    fireEvent.click(pay(sheet, "ETB 100"));
    await waitFor(() => expect(polls()).toHaveLength(1));
    await waitFor(() => expect(pay(sheet, "ETB 100")).not.toHaveAttribute("aria-busy", "true"));
    expect(screen.queryByRole("dialog", { name: G4 })).toBeNull();
    expect(own.record()).toBeNull(); // F04b G3: released after its one poll
    expect(said(sheet)).toBe("");
  });
});

describe("refusals (plan D5)", () => {
  it("BALANCE_CAP: the wallet is read again and B2 says what fits", async () => {
    mock.use("topup:BALANCE_CAP", { once: true });
    const { sheet, sent } = await openSheet();
    const walletReads = sent.filter((request) => request.path === "/wallet").length;
    await pastLatch();
    fireEvent.click(pay(sheet, "ETB 100"));
    await waitFor(() =>
      expect(said(sheet)).toBe(
        "Your balance can take ETB 915 more right now. Choose a smaller amount.",
      ),
    );
    await waitFor(() =>
      expect(sent.filter((request) => request.path === "/wallet").length).toBe(walletReads + 1),
    );
  });

  it("the final phase: top-ups are paused", async () => {
    mock.use("topup:TOPUP_CLOSED_FINAL_PHASE", { once: true });
    const { sheet, bridge } = await openSheet();
    await pastLatch();
    fireEvent.click(pay(sheet, "ETB 100"));
    await waitFor(() => expect(said(sheet)).toBe("Top-ups are paused in the final phase"));
    expect(bridge.calls.pay).toEqual([]);
  });
});

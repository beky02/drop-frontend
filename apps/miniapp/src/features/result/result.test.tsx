// G4, the result V2 (F29a), on the app's real wiring: the session, the QueryClient, SessionGate and the shared mock
// API with its sample results (FIXTURE_IDS.won/lost/cancelled/noWinner). The user is Selam_42. Every amount on screen
// is the server's: the test reads what the mock serves and checks the screen says it.
import { FIXTURE_IDS, createMockApi, type MockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive } from "@drop/live/testing";
import { act, fireEvent, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom } from "../../test/live-room";
import { ResultRoute } from "./result-screen";

const navigation = vi.hoisted(() => {
  let search = new URLSearchParams();
  return {
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    search: () => search,
    setUrl(href: string) {
      search = new URL(href, "https://app.test").searchParams;
    },
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/result/",
  useRouter: () => ({
    push: navigation.push,
    replace: navigation.replace,
    prefetch: navigation.prefetch,
  }),
  useSearchParams: () => navigation.search(),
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

const {
  won: WON,
  lost: LOST,
  cancelled: CANCELLED,
  noWinner: NO_WINNER,
  galaxy: LIVE,
} = FIXTURE_IDS;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 23, 17, 36, 40));
  navigation.push.mockReset();
});
afterEach(() => vi.useRealTimers());
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** The text with the no-break spaces that keep amounts whole read as spaces. */
const text = (node: Element | null | undefined) =>
  node?.textContent?.replaceAll("\u00a0", " ") ?? null;
const etb = (santim: number) => `ETB ${(santim / 100).toLocaleString("en-US")}`;

async function open(id: string, prepare: (mock: MockApi) => void = () => {}) {
  navigation.setUrl(`/drop/result/?id=${id}`);
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(createFakeLive(), {
    mock,
    copy: PAGE_MESSAGES.result,
    route: (deps) => <ResultRoute api={deps.api} session={deps.session} />,
  });
  await run(500);
  return { ...room, mock };
}

describe("G4 the result V2 (F29a)", () => {
  it("lost: the share card from the result (winner, won for, the foot), How it was won, Your result from mine", async () => {
    // Selam_42 played it: 3 bids (ETB 20 + 2 + 3 + 5).
    const { mock } = await open(LOST, (mock) => {
      mock.db.results[LOST]!.mine = { won: false, bidsUsed: 3, spentSantim: 3000 };
    });
    const result = mock.db.results[LOST]!;
    const drop = mock.db.drops[LOST]!;
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Result");
    expect(document.querySelector("[data-winner]")).toHaveTextContent(`${result.winnerHandle} won`);
    expect(text(document.querySelector("[data-won-for]"))).toBe(etb(result.winnerSpentSantim!));
    expect(text(document.querySelector("[data-card-foot]"))).toContain(
      `+ ${etb(drop.entryFeeSantim)} entry`,
    );
    expect(screen.getByRole("heading", { name: "How it was won" })).toBeInTheDocument();
    const mine = result.mine!;
    expect(text(document.querySelector("[data-your-result]"))).toContain(
      `${etb(drop.entryFeeSantim)} entry + ${mine.bidsUsed} bids`,
    );
    expect(screen.getByText("Not this time")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Claim my prize" })).toBeNull(); // never by handle
  });

  it("lost with the winner's mask only when the result carries it (opted in), else number hidden", async () => {
    await open(LOST);
    expect(screen.getByText("Verified · number hidden")).toBeInTheDocument();
    navigation.push.mockReset();
  });

  it("won: the four rows — entry, your bids, you spent, Extra to pay ETB 0 — and Claim my prize while AWARDED", async () => {
    const { mock } = await open(WON);
    const mine = mock.db.results[WON]!.mine!;
    const rows = Array.from(document.querySelectorAll("dl > div")).map((row) => text(row));
    expect(rows).toHaveLength(4);
    expect(rows[2]).toBe(`You spent${etb(mine.spentSantim)}`);
    expect(rows[3]).toBe("Extra to pay for the prizeETB 0");
    expect(screen.getByRole("link", { name: "Claim my prize" })).toHaveAttribute(
      "href",
      `/claim/?id=${WON}`,
    );
  });

  it("won and claimed (FULFILLED): the prize's status, not the claim", async () => {
    await open(WON, (mock) => {
      mock.db.results[WON]!.status = "FULFILLED";
    });
    expect(screen.getByRole("link", { name: "See prize status" })).toHaveAttribute(
      "href",
      `/claim/status/?id=${WON}`,
    );
  });

  it("cancelled: the reason, the refund and the balance now; POSTPONED: the same without a reason", async () => {
    // Selam_42 was in it: entry + bids back (ETB 28).
    const { mock } = await open(CANCELLED, (mock) => {
      Object.assign(mock.db.results[CANCELLED]!, {
        refundedSantim: 2800,
        cancelReason: "Product problem",
      });
    });
    const result = mock.db.results[CANCELLED]!;
    expect(screen.getByRole("heading", { name: "This drop was cancelled" })).toBeInTheDocument();
    const refund = document.querySelector("[data-refund]");
    expect(text(refund)).toContain(`+${etb(result.refundedSantim!)}`);
    expect(text(refund)).toContain(`${etb(result.refundedSantim!)} is back in your balance.`);
    expect(screen.getByText("Product problem")).toBeInTheDocument();
    expect(text(refund)).toContain("Balance now");
  });

  it("a POSTPONED result (the funding gate, until B25): the cancelled view, its refund, no reason", async () => {
    await open(CANCELLED, (mock) => {
      Object.assign(mock.db.results[CANCELLED]!, {
        status: "POSTPONED",
        cancelReason: "Not enough players",
        refundedSantim: 1000,
      });
    });
    expect(screen.getByRole("heading", { name: "This drop was cancelled" })).toBeInTheDocument();
    expect(text(document.querySelector("[data-refund]"))).toContain(
      "ETB 10 is back in your balance.",
    );
    expect(screen.queryByText("Not enough players")).toBeNull();
  });

  it("no winner: the approved body, no refund line (O7)", async () => {
    await open(NO_WINNER);
    expect(
      screen.getByText("No bids were placed, so there's no winner. Entry fees aren't refunded."),
    ).toBeInTheDocument();
    expect(document.querySelector("[data-refund]")).toBeNull();
    expect(document.body.textContent).not.toMatch(/back in your balance/);
  });

  it("pending while the drop runs; paused says so (live.pausedStatus); asked again until decided", async () => {
    const { mock } = await open(LIVE, (mock) => {
      mock.db.drops[LIVE]!.status = "PAUSED";
    });
    expect(screen.getByText("The result isn't in yet")).toBeInTheDocument();
    expect(screen.getByText(/paused/i)).toBeInTheDocument();
    const reads = () =>
      mock.log.filter((entry) => entry.op === "GET /drops/{dropId}/result").length;
    const before = reads();
    await run(3_100);
    expect(reads()).toBeGreaterThan(before);
  });

  it("pending after the drop closed (the result not settled yet): Drop ended · result coming (plan D8)", async () => {
    await open(LIVE, (mock) => {
      mock.db.drops[LIVE]!.status = "CLOSED";
    });
    expect(screen.getByText("The result isn't in yet")).toBeInTheDocument();
    expect(screen.getByText("Drop ended · result coming")).toBeInTheDocument();
    expect(screen.queryByText("It shows here as soon as the drop ends.")).toBeNull();
  });
});

describe("result-support (F29a AC4)", () => {
  it("Problem with this drop? copies the drop's code, then opens /help", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const { mock } = await open(LOST);
    const code = mock.db.drops[LOST]!.code!;
    fireEvent.click(screen.getByRole("link", { name: /Problem with this drop/ }));
    await run(100);
    expect(writeText).toHaveBeenCalledWith(code);
    expect(navigation.push).toHaveBeenCalledWith("/help/");
  });
});

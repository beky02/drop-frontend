// G4, the result V2 (F29a), on the app's real wiring: the session, the QueryClient, SessionGate and the shared mock
// API with its sample results (FIXTURE_IDS.won/lost/cancelled/noWinner). The user is Selam_42. Every amount on screen
// is the server's: the test reads what the mock serves and checks the screen says it.
import { FIXTURE_IDS, createMockApi, type MockApi, dropCode } from "@drop/api/mocks";
import { messages as resultCopy } from "@drop/i18n/messages/result";
import { messages as resultStatesCopy } from "@drop/i18n/messages/resultStates";
import { createMockTelebirr } from "@drop/telebirr/mock";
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
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** The text with the no-break spaces that keep amounts whole read as spaces. */
const text = (node: Element | null | undefined) =>
  node?.textContent?.replaceAll("\u00a0", " ") ?? null;
const RESULT = "GET /drops/{dropId}/result";
const DROP = "GET /drops/{dropId}";
const reads = (mock: MockApi, op: string) => mock.log.filter((entry) => entry.op === op).length;
const PAUSED = "The drop is paused. The clock stands still.";
const RUNNING = "It shows here as soon as the drop ends.";

interface OpenOptions {
  /** The page's query (default `?id=<id>`). */
  search?: string;
  /** Outside telebirr: no session, so every read is a spectator's. */
  signedOut?: boolean;
  delay?: (path: string) => Promise<void> | undefined;
  locale?: "en" | "am";
}

async function open(
  id: string,
  prepare: (mock: MockApi) => void = () => {},
  { search, signedOut = false, delay, locale }: OpenOptions = {},
) {
  navigation.setUrl(`/drop/result/${search ?? `?code=${dropCode(id)}`}`);
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(createFakeLive(), {
    mock,
    delay,
    copy: PAGE_MESSAGES.result,
    ...(locale ? { locale } : {}),
    route: (deps) => <ResultRoute api={deps.api} session={deps.session} />,
    ...(signedOut
      ? { bridge: () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false }) }
      : {}),
  });
  await run(500);
  return { ...room, mock };
}

/**
 * A message with its placeholders filled the simple way the free lines need: `{x}` and `{x, plural, …}` → the number
 * (each plural here is `#` alone or "# bid"/"# bids"-like, so en's are checked as whole strings separately).
 */
const filled = (message: string, values: Record<string, string | number>) =>
  message.replace(/\{(\w+)(?:, plural, (?:[^{}]|\{[^{}]*\})*)?\}/g, (_, name: string) =>
    String(values[name]),
  );
/** "ETB 0" in either language, with a plain or no-break space. */
const ETB_ZERO = /ETB[\s\u00a0]0(?![\d.,])/;

// The owner (29 Nov 2026; F12c AC 3, the money review's M1): a free entry never reads "ETB 0" on the result either.
describe("free entry on the result (F12c)", () => {
  const freeLost = (mock: MockApi) => {
    mock.db.drops[LOST]!.entryFeeSantim = 0;
    mock.db.results[LOST]!.mine = { won: false, bidsUsed: 3, spentSantim: 1000 };
  };

  it("lost (en): the summary and the card's foot leave the entry out", async () => {
    await open(LOST, freeLost);
    expect(text(document.querySelector("[data-your-result]"))).toBe(
      "3 bids (ETB 10). 412 bids in total. Every bid is in the public log.",
    );
    expect(text(document.querySelector("[data-card-foot]"))).toBe(
      "6 bids · 412 bids from 133 people",
    );
    expect(document.body.textContent).not.toMatch(ETB_ZERO);
  });

  it("lost (am): the same lines in Amharic, never ETB 0", async () => {
    await open(LOST, freeLost, { locale: "am" });
    expect(text(document.querySelector("[data-your-result]"))).toBe(
      filled(resultStatesCopy.am.lostSummaryFree, { bids: 3, bidSpend: "ETB 10", totalBids: 412 }),
    );
    expect(text(document.querySelector("[data-card-foot]"))).toBe(
      filled(resultCopy.am.cardFootFree, { bids: 6, totalBids: 412, people: 133 }),
    );
    expect(document.body.textContent).not.toMatch(ETB_ZERO);
  });

  it.each(["en", "am"] as const)("won (%s): the entry row says Free", async (locale) => {
    await open(
      WON,
      (mock) => {
        mock.db.drops[WON]!.entryFeeSantim = 0;
        mock.db.results[WON]!.mine = { won: true, bidsUsed: 2, spentSantim: 500 };
      },
      { locale },
    );
    const states = resultStatesCopy[locale];
    const [entry] = Array.from(document.querySelectorAll("dl > div")).map((row) => text(row));
    expect(entry).toBe(`${states.entryLabel}${states.free}`);
  });
});

describe("G4 the result V2 (F29a)", () => {
  it("lost: the share card from the result (winner, won for, the foot), How it was won, Your result from mine", async () => {
    // Selam_42 played it: 3 bids (ETB 20 + 2 + 3 + 5).
    const { mock } = await open(LOST, (mock) => {
      mock.db.results[LOST]!.mine = { won: false, bidsUsed: 3, spentSantim: 3000 };
    });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Result");
    expect(document.querySelector("[data-winner]")).toHaveTextContent("Abel_77 won");
    // The server's amounts as they are: ETB 20 entry + 6 fees (2 + 3 + 5 + 8 + 10 + 15) = ETB 63.
    expect(text(document.querySelector("[data-won-for]"))).toBe("ETB 63");
    expect(text(document.querySelector("[data-card-foot]"))).toBe(
      "6 bids + ETB 20 entry · 412 bids from 133 people",
    );
    expect(screen.getByRole("heading", { name: "How it was won" })).toBeInTheDocument();
    // ETB 30 spent less the ETB 20 entry: the bids' ETB 10 (2 + 3 + 5).
    expect(text(document.querySelector("[data-your-result]"))).toBe(
      "ETB 20 entry + 3 bids (ETB 10). 412 bids in total. Every bid is in the public log.",
    );
    expect(mock.log.some((entry) => entry.op === "GET /drops/{dropId}/bids")).toBe(true);
    expect(screen.getByText("Not this time")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Claim my prize" })).toBeNull(); // never by handle
  });

  it("lost with the winner's mask only when the result carries it (opted in), else number hidden", async () => {
    const hidden = await open(LOST);
    expect(screen.getByText("Verified · number hidden")).toBeInTheDocument();
    hidden.view.unmount();
    await open(LOST, (mock) => {
      mock.db.results[LOST]!.winnerPhoneMask = "+251 9•• ••• •21";
    });
    expect(screen.getByText("+251 9•• ••• •21")).toBeInTheDocument();
    expect(screen.queryByText("Verified · number hidden")).toBeNull();
  });

  it("a signed-in user who wasn't in the drop: the result without Your result (F66a, F60's review Q7)", async () => {
    await open(LOST, (mock) => {
      delete mock.db.myDrops[LOST];
      mock.db.results[LOST]!.mine = null; // the server's answer to someone who wasn't in it
    });
    expect(document.querySelector("[data-winner]")).toHaveTextContent("Abel_77 won");
    expect(document.querySelector("[data-your-result]")).toBeNull();
  });

  it("Copy link copies the share page built from /config and the code; signed out too, with no /share read (C1)", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const { mock } = await open(LOST, () => {}, { signedOut: true });
    const code = mock.db.drops[LOST]!.code!;
    expect(document.querySelector("[data-your-result]")).toBeNull(); // a spectator has no `mine`
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await run(50);
    expect(writeText).toHaveBeenCalledWith(`https://drop.test/d/${code}`);
    expect(mock.log.some((entry) => entry.op === "GET /drops/{dropId}/share")).toBe(false);
  });

  it("opened by its code while offline: G3 with Try again, not the generic error (F12a Q2)", async () => {
    const code = createMockApi({ liveUrl: FAKE_LIVE_URL }).db.drops[LOST]!.code!;
    await open(
      LOST,
      (mock) => {
        mock.handlers.unshift(mock.scenario("dropByCode:NETWORK"));
      },
      { search: `?code=${code}` },
    );
    await run(8000); // past the lookup's retries
    expect(screen.getByText("You're offline")).toBeInTheDocument();
    expect(screen.queryByText("Something went wrong")).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("opened by its code (`?code=`, useDropId): the same result", async () => {
    const code = createMockApi({ liveUrl: FAKE_LIVE_URL }).db.drops[LOST]!.code!;
    await open(LOST, () => {}, { search: `?code=${code}` });
    expect(document.querySelector("[data-winner]")).toHaveTextContent("Abel_77 won");
  });

  it("won: the four rows — entry, your bids, you spent, Extra to pay ETB 0 — and Claim my prize while AWARDED", async () => {
    const { mock } = await open(WON);
    const rows = Array.from(document.querySelectorAll("dl > div")).map((row) => text(row));
    // ETB 10 entry + 2 bids (2 + 3): ETB 15 spent, the bids' ETB 5 (golden fee ladder row 2).
    expect(rows).toEqual([
      "Entry feeETB 10",
      "Your bids2 · ETB 5",
      "You spentETB 15",
      "Extra to pay for the prizeETB 0",
    ]);
    // How it was won is the lost view's: no log read for a winner (Q4).
    expect(mock.log.some((entry) => entry.op === "GET /drops/{dropId}/bids")).toBe(false);
    expect(screen.getByRole("link", { name: "Claim my prize" })).toHaveAttribute(
      "href",
      `/claim/?code=${dropCode(WON)}`,
    );
  });

  it("won and claimed (FULFILLED): the prize's status, not the claim", async () => {
    await open(WON, (mock) => {
      mock.db.results[WON]!.status = "FULFILLED";
    });
    expect(screen.getByRole("link", { name: "See prize status" })).toHaveAttribute(
      "href",
      `/claim/status/?code=${dropCode(WON)}`,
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
    expect(screen.getByRole("heading", { name: "This drop was cancelled" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: mock.db.drops[CANCELLED]!.product.name }),
    ).toBeInTheDocument();
    const refund = document.querySelector("[data-refund]");
    expect(text(refund)).toContain("+ETB 28");
    expect(text(refund)).toContain("ETB 28 is back in your balance.");
    expect(screen.getByText("Product problem")).toBeInTheDocument();
    // The balance read after the screen opened (the mock's ETB 85).
    expect(text(document.querySelector("[data-balance-now]"))).toBe("Balance nowETB 85");
  });

  it("cancelled with nothing refunded to this user (0: signed in, never joined): no refund block (M1)", async () => {
    await open(CANCELLED, (mock) => {
      mock.db.results[CANCELLED]!.refundedSantim = 0;
    });
    expect(screen.getByRole("heading", { name: "This drop was cancelled" })).toBeInTheDocument();
    expect(document.querySelector("[data-refund]")).toBeNull();
    expect(document.body.textContent).not.toMatch(/back in your balance|ETB 0/);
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

  it("pending while the drop runs, asked again every 3 s (no jitter drawn); once the server decides it, shown and never asked again (Q3)", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0); // this screen's jitter: none
    const { mock } = await open(LIVE);
    expect(screen.getByText("The result isn't in yet")).toBeInTheDocument();
    expect(screen.getByText(RUNNING)).toBeInTheDocument();
    const before = reads(mock, RESULT);
    await run(3_000);
    expect(reads(mock, RESULT)).toBe(before + 1);
    // The server closes and settles the drop: the next read says how it ended (someone else won).
    mock.db.drops[LIVE]!.status = "AWARDED";
    mock.db.results[LIVE] = {
      ...mock.db.results[LOST]!,
      dropId: LIVE,
      code: mock.db.drops[LIVE]!.code,
      mine: null,
    };
    await run(3_000);
    expect(document.querySelector("[data-winner]")).toHaveTextContent("Abel_77 won");
    const settled = reads(mock, RESULT);
    await run(30_000);
    expect(reads(mock, RESULT)).toBe(settled);
  });

  /** The gaps between the result's reads over `forMs`, sampled every 250 ms (whatever the mount's own timing). */
  async function readGaps(mock: MockApi, forMs: number): Promise<number[]> {
    const times: number[] = [];
    let last = reads(mock, RESULT);
    for (let at = 250; at <= forMs; at += 250) {
      await run(250);
      const now = reads(mock, RESULT);
      if (now > last) times.push(at);
      last = now;
    }
    return times.slice(1).map((at, i) => at - times[i]!);
  }

  it("pending past half a minute: asked every 10 s plus this screen's jitter, no longer every 3 s (Q3, L5; F75 D8)", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5); // a jitter of 1 s: every 4 s, then every 11 s
    const { mock } = await open(LIVE);
    const gaps = await readGaps(mock, 60_000);
    const slow = gaps.findIndex((gap) => gap !== 4_000);
    expect(slow).toBeGreaterThan(4); // the first half minute's
    expect(gaps.slice(slow)).toEqual(gaps.slice(slow).map(() => 11_000));
    expect(gaps.slice(slow).length).toBeGreaterThanOrEqual(2);
  });

  it("F75 D8: the first half minute is jittered too, never faster than before: 3 s plus this screen's jitter", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5); // a jitter of 1 s
    const { mock } = await open(LIVE);
    // Every 4 s, not every 3 s as every screen that landed with it would.
    expect(await readGaps(mock, 20_000)).toEqual([4_000, 4_000, 4_000, 4_000]);
  });

  it("pending follows the drop's own status, read again with the result: paused, resumed, closed (L1)", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0); // this screen's jitter: none
    const { mock } = await open(LIVE, (mock) => {
      mock.db.drops[LIVE]!.status = "PAUSED";
    });
    expect(screen.getByText(PAUSED)).toBeInTheDocument();
    mock.db.drops[LIVE]!.status = "LIVE";
    await run(3_000);
    expect(screen.queryByText(PAUSED)).toBeNull();
    expect(screen.getByText(RUNNING)).toBeInTheDocument();
    mock.db.drops[LIVE]!.status = "CLOSED";
    const dropReads = reads(mock, DROP);
    await run(3_000);
    expect(reads(mock, DROP)).toBe(dropReads + 1);
    expect(screen.getByText("Drop ended · result coming")).toBeInTheDocument();
  });

  it("pending after the drop closed (the result not settled yet): Drop ended · result coming (plan D8)", async () => {
    await open(LIVE, (mock) => {
      mock.db.drops[LIVE]!.status = "CLOSED";
    });
    expect(screen.getByText("The result isn't in yet")).toBeInTheDocument();
    expect(screen.getByText("Drop ended · result coming")).toBeInTheDocument();
    expect(screen.queryByText(RUNNING)).toBeNull();
  });

  it("a well-formed id of no drop (404): not available, not a Try again that can't work (Q1)", async () => {
    await open("d0000000-0000-4000-8000-00000000dead");
    await run(10_000);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "This drop isn't available",
    );
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("offline: G3, and Try again reads the result again", async () => {
    let offline: ReturnType<MockApi["scenario"]> | null = null;
    const { mock } = await open(LOST, (mock) => {
      offline = mock.scenario("result:NETWORK");
      mock.handlers.unshift(offline);
    });
    await run(10_000); // the app's own retries
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("You're offline");
    mock.handlers.splice(mock.handlers.indexOf(offline!), 1);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await run(50);
    expect(document.querySelector("[data-winner]")).toHaveTextContent("Abel_77 won");
  });

  it("any other refusal (a 403 on the drop's read): the generic error with Try again", async () => {
    await open(WON, (mock) => {
      mock.handlers.unshift(mock.scenario("drop:FORBIDDEN"));
      mock.handlers.unshift(mock.scenario("dropByCode:FORBIDDEN")); // F57b: the drop's one read, by its code
    });
    await run(10_000);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Claim my prize" })).toBeNull();
  });

  it("the outcome is announced: its headline lands in a polite region that was there while loading", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await open(LOST, () => {}, {
      delay: (path) => (path.endsWith("/result") ? held : undefined),
    });
    const region = document.querySelector('[aria-live="polite"][data-outcome]');
    expect(region).not.toBeNull();
    expect(region?.textContent).toBe("");
    release();
    await run(50);
    expect(document.querySelector('[aria-live="polite"][data-outcome]')).toBe(region);
    expect(region).toHaveTextContent("Abel_77 won");
  });
});

describe("result-support (F29a AC4)", () => {
  it("Problem with this drop? copies the drop's code, then opens /help with it (F34c)", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const { mock } = await open(LOST);
    const code = mock.db.drops[LOST]!.code!;
    fireEvent.click(screen.getByRole("link", { name: /Problem with this drop/ }));
    await run(100);
    expect(writeText).toHaveBeenCalledWith(code);
    expect(navigation.push).toHaveBeenCalledWith(`/help/?code=${code}`);
  });
});

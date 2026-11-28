// D1–D4, the result screen (F08a), on the app's real wiring: the session, the QueryClient, SessionGate and the shared
// mock API, which serves the four sample results (FIXTURE_IDS.won/lost/cancelled/noWinner). The user is Selam_42.
// Fake timers drive the queries' retries and the 3 s ask-again of a result that isn't final yet.
import { FIXTURE_IDS, createMockApi, type MockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive } from "@drop/live/testing";
import { act, fireEvent, screen, within } from "@testing-library/react";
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

/** `prefers-reduced-motion`, switchable per test (jsdom has no matchMedia). */
const motion = vi.hoisted(() => ({ reduce: false }));
beforeEach(() => {
  motion.reduce = false;
  window.matchMedia = (query: string) =>
    ({
      get matches() {
        return query.includes("reduce") && motion.reduce;
      },
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList;
});

const { won: WON, lost: LOST, cancelled: CANCELLED, noWinner: NO_WINNER } = FIXTURE_IDS;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 23, 17, 36, 40));
});
afterEach(() => {
  vi.useRealTimers();
});

const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** A string with the no-break spaces that keep amounts whole read as spaces. */
const text = (node: Element | null | undefined) => node?.textContent?.replaceAll(" ", " ") ?? null;
/** The outcome's headline (the next drop's section has an h2 of its own). */
const headline = () => {
  const heading = document.querySelector("[data-outcome] h2");
  if (!heading) throw new Error("no outcome headline");
  return heading;
};
/** The label → value rows of the page's summary card. */
const rows = () =>
  [...document.querySelectorAll("[data-result-rows] dt")].map((term) => [
    text(term),
    text(term.nextElementSibling),
  ]);
const resultReads = (mock: MockApi) =>
  mock.log.filter((entry) => entry.op === "GET /drops/{dropId}/result").length;

/** One page load of `/drop/result?id=`. */
async function open(id: string, mock: MockApi = createMockApi({ liveUrl: FAKE_LIVE_URL })) {
  navigation.setUrl(`/drop/result/?id=${id}`);
  const page = await renderLiveRoom(createFakeLive(), {
    mock,
    route: ({ api, session }) => <ResultRoute api={api} session={session} />,
    copy: PAGE_MESSAGES.result,
  });
  await run(50);
  return page;
}

describe("the result screen (F08a)", () => {
  it("D1: won shows the product, the celebration and Claim my prize to /claim", async () => {
    await open(WON);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Result");
    expect(headline()).toHaveTextContent("You won the Galaxy A17!");
    expect(
      screen.getByText("It's yours, free. We'll call you to agree a delivery time and place."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Claim my prize" })).toHaveAttribute(
      "href",
      `/claim/?id=${WON}`,
    );
    // Over the product's photo, never over the headline (design-match D2).
    const confetti = document.querySelector('[data-confetti][aria-hidden="true"]');
    expect(
      confetti?.closest("[data-celebrate]")?.querySelector("img, [data-confetti]"),
    ).not.toBeNull();
    expect(document.querySelector("[data-outcome]")?.contains(confetti!)).toBe(false);
    expect(confetti?.parentElement?.hasAttribute("data-celebrate")).toBe(true);
    // One job: no next drop, no other button.
    expect(screen.queryByText("Next drop")).toBeNull();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/?tab=results");
  });

  it("D1 under reduced motion has no confetti", async () => {
    motion.reduce = true;
    await open(WON);
    expect(headline()).toHaveTextContent("You won the Galaxy A17!");
    expect(document.querySelector("[data-confetti]")).toBeNull();
  });

  it("D1 once the prize was delivered: See prize status, no celebration, no call line", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.drops[WON]!.status = "FULFILLED";
    mock.db.results[WON]!.status = "FULFILLED";
    await open(WON, mock);
    expect(headline()).toHaveTextContent("You won the Galaxy A17!");
    expect(screen.getByRole("link", { name: "See prize status" })).toHaveAttribute(
      "href",
      `/claim/?id=${WON}`,
    );
    expect(screen.queryByRole("link", { name: "Claim my prize" })).toBeNull();
    expect(screen.queryByText(/We'll call you/)).toBeNull();
    expect(document.querySelector("[data-confetti]")).toBeNull();
  });

  it("D2: lost shows the winner, the user's bids and spend, total bids and the next drop", async () => {
    await open(LOST);
    expect(headline()).toHaveTextContent('Abel_77 won the LG 55" TV');
    expect(screen.getByText("Thanks for taking part.")).toBeInTheDocument();
    expect(rows()).toEqual([
      ["Your bids", "1"],
      ["You spent", "ETB 22"],
      ["Bids in this drop", "412"],
    ]);
    const next = screen.getByRole("region", { name: "Next drop" });
    expect(within(next).getByRole("link", { name: /Join · ETB 10/ })).toHaveAttribute(
      "href",
      `/drop/?id=${FIXTURE_IDS.lgTv}`,
    );
    expect(screen.queryByRole("link", { name: /Claim/ })).toBeNull();
    expect(document.querySelector("[data-confetti]")).toBeNull();
  });

  it("D2 for someone who wasn't in the drop: only the drop's total, none of theirs, and no thanks for taking part", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.results[LOST]!.mine = null;
    await open(LOST, mock);
    expect(headline()).toHaveTextContent('Abel_77 won the LG 55" TV');
    expect(rows()).toEqual([["Bids in this drop", "412"]]);
    expect(screen.queryByText("Thanks for taking part.")).toBeNull();
  });

  it("D2 with no upcoming drop: See upcoming drops instead of a card", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.drops[FIXTURE_IDS.lgTv]!.status = "LIVE";
    await open(LOST, mock);
    expect(headline()).toHaveTextContent('Abel_77 won the LG 55" TV');
    expect(screen.queryByRole("region", { name: "Next drop" })).toBeNull();
    expect(screen.getByRole("link", { name: "See upcoming drops" })).toHaveAttribute(
      "href",
      "/?tab=upcoming",
    );
  });

  it("won only from mine.won: the user's own handle as winner without mine.won is D2, and mine.won with another's is D1", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.results[LOST]!.winnerHandle = mock.db.me.handle; // Selam_42
    const first = await open(LOST, mock);
    expect(headline()).toHaveTextContent('Selam_42 won the LG 55" TV');
    expect(screen.queryByRole("link", { name: "Claim my prize" })).toBeNull();
    expect(document.querySelector("[data-confetti]")).toBeNull();
    first.view.unmount();

    const other = createMockApi({ liveUrl: FAKE_LIVE_URL });
    other.db.results[LOST]!.mine = { won: true, bidsUsed: 1, spentSantim: 2200 };
    await open(LOST, other);
    expect(headline()).toHaveTextContent('You won the LG 55" TV!');
    expect(screen.getByRole("link", { name: "Claim my prize" })).toHaveAttribute(
      "href",
      `/claim/?id=${LOST}`,
    );
  });

  it("D3: cancelled shows the reason and the refund, entry fee included", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.results[CANCELLED]!.refundedSantim = 1500;
    mock.db.results[CANCELLED]!.mine = { won: false, bidsUsed: 2, spentSantim: 1500 };
    await open(CANCELLED, mock);
    expect(headline()).toHaveTextContent("This drop was cancelled");
    expect(rows()).toEqual([["Reason", "[CANCEL REASON]"]]);
    expect(text(document.querySelector("[data-refund]"))).toBe("ETB 15 is back in your balance.");
    expect(screen.getByRole("link", { name: "See upcoming drops" })).toHaveAttribute(
      "href",
      "/?tab=upcoming",
    );
  });

  it("amounts only as the API sends them: no refund line without a refund (null or 0)", async () => {
    const first = await open(CANCELLED);
    expect(headline()).toHaveTextContent("This drop was cancelled");
    expect(document.querySelector("[data-refund]")).toBeNull();
    expect(screen.queryByText(/back in your balance/)).toBeNull();
    first.view.unmount();

    const zero = createMockApi({ liveUrl: FAKE_LIVE_URL });
    zero.db.results[CANCELLED]!.refundedSantim = 0;
    await open(CANCELLED, zero);
    expect(headline()).toHaveTextContent("This drop was cancelled");
    expect(screen.queryByText(/back in your balance/)).toBeNull();
  });

  it("D3: postponed shows its own title and the entry fee's refund", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.drops[CANCELLED]!.status = "POSTPONED";
    Object.assign(mock.db.results[CANCELLED]!, {
      status: "POSTPONED",
      cancelReason: null,
      totalBids: 0,
      refundedSantim: 1000,
      mine: { won: false, bidsUsed: 0, spentSantim: 1000 },
    });
    await open(CANCELLED, mock);
    expect(headline()).toHaveTextContent("This drop was postponed");
    expect(screen.getByText("It won't take place as planned.")).toBeInTheDocument();
    expect(text(document.querySelector("[data-refund]"))).toBe("ETB 10 is back in your balance.");
  });

  it("D4: no winner, with the user's own bids and spend when they were in it", async () => {
    const first = await open(NO_WINNER);
    expect(headline()).toHaveTextContent("No winner this time");
    expect(
      screen.getByText(
        "Nobody bid in this drop, so nobody won it. The product goes to a later drop.",
      ),
    ).toBeInTheDocument();
    expect(rows()).toEqual([]);
    first.view.unmount();

    const joined = createMockApi({ liveUrl: FAKE_LIVE_URL });
    joined.db.results[NO_WINNER]!.mine = { won: false, bidsUsed: 0, spentSantim: 1000 };
    await open(NO_WINNER, joined);
    expect(rows()).toEqual([
      ["Your bids", "0"],
      ["You spent", "ETB 10"],
    ]);
  });

  it.each([
    ["D1", WON],
    ["D2", LOST],
    ["D3", CANCELLED],
    ["D4", NO_WINNER],
  ])("%s: See the bid log opens the drop's fairness page (F10b D9)", async (_, id) => {
    await open(id);
    expect(screen.getByRole("link", { name: "See the bid log" })).toHaveAttribute(
      "href",
      `/settings/fairness/?id=${id}`,
    );
  });

  it("a drop that never started has no chain, so no bid log link", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.results[CANCELLED]!.finalHash = null; // cancelled before its start (0.12.0)
    await open(CANCELLED, mock);
    expect(headline()).toHaveTextContent("This drop was cancelled");
    expect(screen.queryByRole("link", { name: "See the bid log" })).toBeNull();
  });

  it("a result that isn't final says so and is fetched again until it is", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    const galaxy = FIXTURE_IDS.galaxy;
    await open(galaxy, mock);
    expect(headline()).toHaveTextContent("The result isn't in yet");
    expect(screen.getByText("It shows here as soon as the drop ends.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Watch live" })).toHaveAttribute(
      "href",
      `/drop/live/?id=${galaxy}`,
    );
    const before = resultReads(mock);
    await run(3_000);
    expect(resultReads(mock)).toBe(before + 1);

    // The server closes the drop: the next read says how it ended.
    mock.db.drops[galaxy]!.status = "AWARDED";
    const closedAt = new Date().toISOString();
    mock.db.results[galaxy] = {
      dropId: galaxy,
      code: mock.db.drops[galaxy]!.code,
      status: "AWARDED",
      winnerHandle: "Meron_19",
      closedAt,
      endedAt: closedAt,
      totalBids: 3412,
      finalHash: "h",
      winningBid: { seq: 3412, handle: "Meron_19", acceptedAt: closedAt },
      bidderCount: 1284,
      winnerBidsUsed: 5,
      winnerSpentSantim: 3800, // ETB 10 + the first five fees (2 + 3 + 5 + 8 + 10)
      winnerPhoneMask: null,
      cancelReason: null,
      refundedSantim: null,
      mine: { won: false, bidsUsed: 4, spentSantim: 2800 },
    };
    await run(3_000);
    expect(headline()).toHaveTextContent("Meron_19 won the Galaxy A17");
    // Final: not asked again.
    const settled = resultReads(mock);
    await run(10_000);
    expect(resultReads(mock)).toBe(settled);
  });

  it("a paused drop's result is asked again too (the same rule as the copy: not final, running)", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    const galaxy = FIXTURE_IDS.galaxy;
    mock.db.drops[galaxy]!.status = "PAUSED";
    await open(galaxy, mock);
    expect(headline()).toHaveTextContent("The result isn't in yet");
    expect(screen.getByText("It shows here as soon as the drop ends.")).toBeInTheDocument();
    const before = resultReads(mock);
    await run(3_000);
    expect(resultReads(mock)).toBe(before + 1);
  });

  it("a scheduled drop's result says it hasn't started and isn't fetched again", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    await open(FIXTURE_IDS.lgTv, mock);
    expect(headline()).toHaveTextContent("The result isn't in yet");
    expect(screen.getByText("This drop hasn't started yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See details" })).toHaveAttribute(
      "href",
      `/drop/?id=${FIXTURE_IDS.lgTv}`,
    );
    expect(resultReads(mock)).toBe(1);
    await run(10_000);
    expect(resultReads(mock)).toBe(1);
  });

  it("offline: G3, and Try again reads the result again", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    const offline = mock.scenario("result:NETWORK");
    mock.handlers.unshift(offline);
    await open(LOST, mock);
    await run(10_000); // the app's two retries
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("You're offline");
    mock.handlers.splice(mock.handlers.indexOf(offline), 1);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await run(50);
    expect(headline()).toHaveTextContent('Abel_77 won the LG 55" TV');
  });

  it("an id that isn't a drop's, or a drop that doesn't exist: not available, with a way to the upcoming drops", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    const first = await open("demo-drop", mock);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Result");
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "This drop isn't available",
    );
    expect(resultReads(mock)).toBe(0);
    first.view.unmount();

    await open("d0000000-0000-4000-8000-00000000dead");
    await run(10_000);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "This drop isn't available",
    );
  });

  it("the drop's detail can't be read: G3 rather than a headline without the product", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.handlers.unshift(mock.scenario("drop:NETWORK"));
    await open(WON, mock);
    await run(10_000);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("You're offline");
    expect(screen.queryByRole("link", { name: "Claim my prize" })).toBeNull();
  });

  it("any other refusal (a 403 on the drop's read): the generic error with Try again", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.handlers.unshift(mock.scenario("drop:FORBIDDEN"));
    await open(WON, mock);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Claim my prize" })).toBeNull();
  });

  it("the outcome is announced: the headline lands in a polite live region that was there while loading", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    navigation.setUrl(`/drop/result/?id=${LOST}`);
    await renderLiveRoom(createFakeLive(), {
      delay: (path) => (path.endsWith("/result") ? held : undefined),
      route: ({ api, session }) => <ResultRoute api={api} session={session} />,
      copy: PAGE_MESSAGES.result,
    });
    await run(50);
    const region = document.querySelector('[aria-live="polite"][data-outcome]');
    expect(region).not.toBeNull();
    expect(region?.textContent).toBe("");
    release();
    await run(50);
    expect(document.querySelector('[aria-live="polite"][data-outcome]')).toBe(region);
    expect(within(region as HTMLElement).getByRole("heading", { level: 2 })).toHaveTextContent(
      'Abel_77 won the LG 55" TV',
    );
  });
});

import { act, screen } from "@testing-library/react";
import { useState, type ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { FeedRow } from "./FeedRow";
import { LeaderRow } from "./LeaderRow";

const NOW = Date.UTC(2026, 10, 21, 18, 0, 0); // the fake phone clock
const iso = (ms: number) => new Date(ms).toISOString();
const NBSP = " ";
const MASK = "+251 9•• ••• •42";
const SHOWN = MASK.replaceAll(" ", NBSP);
const digits = (text: string | null | undefined) => (text ?? "").replace(/\D/g, "");
/** Is the mask on screen exactly as given, with its no-break spaces (Testing Library's text matcher folds them)? */
const shown = () => [...document.querySelectorAll("p")].some((p) => p.textContent === SHOWN);
type Bidder = Extract<ComponentProps<typeof FeedRow>, { kind: "bidder" }>;
const row = (props: Partial<Bidder> = {}) => (
  <ul>
    <FeedRow
      kind="bidder"
      handle="Meron_19"
      phoneMask={MASK}
      seq={12}
      at={iso(NOW)}
      serverOffsetMs={0}
      {...props}
    />
  </ul>
);

describe("FeedRow", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("the initial, the handle, the API's mask as given (on one line), #seq and the age", () => {
    renderIntl(row());
    const item = screen.getByRole("listitem");
    expect(item.querySelector('[aria-hidden="true"]')?.textContent).toBe("M");
    expect(screen.getByText("Meron_19")).toBeInTheDocument();
    expect(shown()).toBe(true);
    expect(screen.getByText("#12")).toBeInTheDocument();
    expect(screen.getByText("now")).toBeInTheDocument();
  });

  it("no mask → Verified telebirr user · number hidden", () => {
    renderIntl(row({ phoneMask: null }));
    expect(screen.getByText("Verified telebirr user · number hidden")).toBeInTheDocument();
  });

  it("a mask that isn't masked is hidden, never shown", () => {
    renderIntl(row({ phoneMask: "+251 911 234 542" }));
    expect(screen.getByText("Verified telebirr user · number hidden")).toBeInTheDocument();
    expect(digits(screen.getByRole("listitem").textContent)).not.toContain("911");
  });

  it("no other number on the row than the mask, #seq and the age", () => {
    renderIntl(row({ handle: "Abel", seq: 7, at: iso(NOW - 6_000) }));
    // 7 (seq) · 6 (s ago) · 251 9 42 (the mask)
    expect(digits(screen.getByRole("listitem").textContent)).toBe("7" + "6" + "251942");
  });

  it("now, 6 s ago, 4 min ago — on the server's clock", () => {
    renderIntl(row({ at: iso(NOW) }));
    expect(screen.getByText("now")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(6_000));
    expect(screen.getByText("6 s ago")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(239_000)); // 245 s
    expect(screen.getByText("4 min ago")).toBeInTheDocument();
  });

  it("the server offset is applied: a bid at the server's now is 3 s ago on a phone 3 s behind", () => {
    renderIntl(row({ at: iso(NOW), serverOffsetMs: 3_000 }));
    expect(screen.getByText("3 s ago")).toBeInTheDocument();
  });

  it("in Amharic", () => {
    renderIntl(row({ at: iso(NOW - 6_000), phoneMask: null }), "am");
    expect(screen.getByText("ከ6 ሰከንድ በፊት")).toBeInTheDocument();
    expect(screen.getByText("የተረጋገጠ telebirr ተጠቃሚ · ቁጥር ተደብቋል")).toBeInTheDocument();
  });

  it("rows share one 1 s ticker", () => {
    const set = vi.spyOn(globalThis, "setInterval");
    renderIntl(
      <ul>
        {[1, 2, 3, 4, 5].map((seq) => (
          <FeedRow
            key={seq}
            kind="bidder"
            handle={"Bidder_" + seq}
            phoneMask={null}
            seq={seq}
            at={iso(NOW - seq * 1_000)}
            serverOffsetMs={0}
          />
        ))}
      </ul>,
    );
    expect(vi.getTimerCount()).toBe(1);
    expect(set).toHaveBeenCalledWith(expect.any(Function), 1000);
  });

  it("your row says (you) and is highlighted", () => {
    renderIntl(row({ you: true }));
    expect(screen.getByText("(you)")).toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveClass("bg-practice-bg");
  });

  it("practice bots say Practice bot, never a number (a bot row has no phoneMask to pass)", () => {
    renderIntl(
      <ul>
        <FeedRow kind="bot" handle="Bot_1" seq={3} at={iso(NOW)} serverOffsetMs={0} />
      </ul>,
    );
    expect(screen.getByText("Practice bot")).toBeInTheDocument();
    expect(screen.getByRole("listitem").textContent).not.toMatch(/\u2022/);
  });
});

describe("LeaderRow", () => {
  it("someone else: Leading now, the handle and the drop's bid count", () => {
    const { container } = renderIntl(<LeaderRow handle="Meron_19" bidCount={1284} you={false} />);
    expect(screen.getByText("Leading now")).toBeInTheDocument();
    expect(screen.getByText("Meron_19")).toBeInTheDocument();
    expect(screen.getByText("1,284")).toBeInTheDocument();
    expect(screen.getByText("bids")).toBeInTheDocument();
    expect(container.firstElementChild).not.toHaveClass("bg-leading-bg");
  });

  it("you: green, with (you)", () => {
    const { container } = renderIntl(<LeaderRow handle="Selam_42" bidCount={5} you />);
    expect(container.firstElementChild).toHaveClass("bg-leading-bg");
    expect(screen.getByText("Leading now")).toHaveClass("text-leading");
    expect(screen.getByText("(you)")).toBeInTheDocument();
  });

  it("two lines of text and no phone line, so it keeps its 64 px; no number but the bid count", () => {
    const { container } = renderIntl(<LeaderRow handle="Meron" bidCount={3} you={false} />);
    expect(container.querySelectorAll(".min-w-0 > p")).toHaveLength(2);
    expect(digits(container.textContent)).toBe("3");
    expect(screen.queryByText(/number hidden/)).toBeNull();
  });

  it("the first bid reads 1 bid, not 1 bids", () => {
    renderIntl(<LeaderRow handle="Meron" bidCount={1} you={false} />);
    expect(screen.getByText("bid")).toBeInTheDocument();
  });
});

type Bid = { handle: string; phoneMask: string | null; seq: number; agoMs: number; you?: boolean };

/** "Latest bids": the rows, newest first, their times fixed when the state opens (so they age as it runs). */
function FeedList({ bids, bot = false }: { bids: Bid[]; bot?: boolean }) {
  const [opened] = useState(() => Date.now());
  return (
    <ul className="flex flex-col gap-1">
      {bids.map((bid) =>
        bot && !bid.you ? (
          <FeedRow
            key={bid.seq}
            kind="bot"
            handle={bid.handle}
            seq={bid.seq}
            at={new Date(opened - bid.agoMs).toISOString()}
            serverOffsetMs={0}
          />
        ) : (
          <FeedRow
            key={bid.seq}
            kind="bidder"
            handle={bid.handle}
            phoneMask={bid.phoneMask}
            seq={bid.seq}
            at={new Date(opened - bid.agoMs).toISOString()}
            serverOffsetMs={0}
            you={bid.you}
          />
        ),
      )}
    </ul>
  );
}

describe("FeedRow's states (were stories, F38)", () => {
  itRendersEachState([
    {
      // A masked number (opted in), number hidden (not opted in), your own bid, and times from now to minutes ago.
      name: "Feed",
      render: () => (
        <FeedList
          bids={[
            { handle: "Meron_19", phoneMask: "+251 9•• ••• •42", seq: 213, agoMs: 0 },
            { handle: "Selam_42", phoneMask: null, seq: 212, agoMs: 6_000, you: true },
            { handle: "Abel_77", phoneMask: null, seq: 211, agoMs: 21_000 },
            { handle: "Hana_08", phoneMask: "+251 9•• ••• •17", seq: 210, agoMs: 75_000 },
            { handle: "Dawit_3", phoneMask: null, seq: 209, agoMs: 245_000 },
          ]}
        />
      ),
      check: (page) => {
        const rows = page.querySelectorAll("ul > li");
        expect(rows).toHaveLength(5);
        expect(page.querySelectorAll("li[data-you]")).toHaveLength(1);
      },
    },
    {
      // A5b: practice bots say "Practice bot", never a number.
      name: "Bots",
      render: () => (
        <FeedList
          bot
          bids={[
            { handle: "Bot_2", phoneMask: null, seq: 9, agoMs: 2_000 },
            { handle: "Selam_42", phoneMask: null, seq: 8, agoMs: 9_000, you: true },
            { handle: "Bot_1", phoneMask: null, seq: 7, agoMs: 14_000 },
          ]}
        />
      ),
      check: (page) => expect(page.textContent).not.toMatch(/\u2022/), // bots never show a number
    },
  ]);
});

describe("LeaderRow's states (were stories, F38)", () => {
  itRendersEachState([
    {
      // Someone else leads.
      name: "Other",
      render: () => <LeaderRow handle="Meron_19" bidCount={213} you={false} />,
      check: (page) => expect(page.querySelector("[data-you]")).toBeNull(),
    },
    {
      // The server says you lead: green.
      name: "You",
      render: () => <LeaderRow handle="Selam_42" bidCount={214} you />,
      check: (page) => expect(page.querySelector("[data-you]")).toHaveClass("bg-leading-bg"),
    },
  ]);
});

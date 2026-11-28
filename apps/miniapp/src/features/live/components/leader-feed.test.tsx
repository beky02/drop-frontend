// F28a AC6: the leader block and the latest bids — the mask only when the API gives one ("Verified · number hidden"
// otherwise), "(you)" on the user's own rows, three rows newest first, ages on the server's clock, no full number; the
// tone lines from the server's two answers.
import { I18nProvider } from "@drop/i18n";
import { InfoIcon } from "@drop/ui";
import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { PageCopy, rootCopy } from "../../../test/copy";
import { BidFeed, latestBids } from "./bid-feed";
import { LeaderBlock } from "./leader-block";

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

const copy = PAGE_MESSAGES.live;
const renderCopy = (ui: ReactNode, locale: "en" | "am" = "en") =>
  render(
    <I18nProvider {...rootCopy(copy)} locale={locale}>
      <PageCopy copy={copy}>{ui}</PageCopy>
    </I18nProvider>,
  );
const NBSP = String.fromCharCode(160);
const pageText = () => (document.body.textContent ?? "").replaceAll(NBSP, " ");
const FULL_NUMBER = /\+?251\s?9\d{8}|\b09\d{8}\b/;

const NOW = Date.UTC(2026, 10, 27, 17, 0, 0);
const row = (seq: number, handle: string, secondsAgo: number, phoneMask: string | null) => ({
  seq,
  handle,
  phoneMask,
  at: new Date(NOW - secondsAgo * 1000).toISOString(),
  feeSantim: 1000,
  bidNumber: 1,
});

describe("LeaderBlock (F28a AC6)", () => {
  it("the leader with the mask the API gave, the drop's bid count, the outbid line", () => {
    renderCopy(
      <LeaderBlock
        leader={{ handle: "Meron_19", phoneMask: "+251 9•• ••• •07", you: false }}
        bidCount={312}
        tone={{ kind: "outbid" }}
      />,
    );
    expect(pageText()).toContain("Leading now");
    expect(pageText()).toContain("Meron_19");
    expect(pageText()).toContain("+251 9•• ••• •07");
    expect(pageText()).toContain("312");
    expect(screen.getByText("You were outbid. Bid back to lead.")).toBeInTheDocument();
  });

  it("no mask from the API: 'Verified · number hidden', never a number", () => {
    renderCopy(
      <LeaderBlock
        leader={{ handle: "Dawit_5", phoneMask: null, you: false }}
        bidCount={1}
        tone={null}
      />,
    );
    expect(pageText()).toContain("Verified · number hidden");
    expect(pageText()).not.toMatch(FULL_NUMBER);
  });

  it.each([
    ["en", "You · Selam_42"],
    ["am", "እርስዎ · Selam_42"],
  ] as const)(
    "the user leads (both answers agree): 'You · handle' (the board's, not the rows' '(you)') and the green line, %s",
    (locale, name) => {
      renderCopy(
        <LeaderBlock
          leader={{ handle: "Selam_42", phoneMask: "+251 9•• ••• •42", you: true }}
          bidCount={313}
          tone={{ kind: "leading" }}
        />,
        locale,
      );
      expect(pageText()).toContain(name);
      expect(pageText()).not.toContain("(you)");
      if (locale === "en") {
        expect(document.querySelector("[data-tone='leading']")).toHaveTextContent(
          "If nobody bids before 0:00, you win.",
        );
      }
    },
  );

  it.each([
    [{ kind: "joined", feeSantim: 200 } as const, "You're in. Your first bid is ETB 2."],
    [
      { kind: "low", demo: true, feeSantim: 1000 } as const,
      "Your demo balance is used up. Ask the DROP team for more.",
    ],
    [{ kind: "allUsed", maxBids: 10 } as const, "You've used all 10 bids. Wait for the result."],
  ])("the %o line", (tone, text) => {
    renderCopy(<LeaderBlock leader={null} bidCount={0} tone={tone} />);
    expect(document.querySelector("[data-tone]")?.textContent?.replaceAll(NBSP, " ")).toBe(text);
  });

  it("phase 1's demo-low line takes the info icon: it offers no action, so no 'bid back' arrow (review D7)", () => {
    renderCopy(
      <LeaderBlock
        leader={null}
        bidCount={0}
        tone={{ kind: "low", demo: true, feeSantim: 1000 }}
      />,
    );
    const shown = document.querySelector("[data-tone] svg")!.innerHTML;
    const info = render(<InfoIcon />).container.querySelector("svg")!.innerHTML;
    expect(shown).toBe(info);
  });

  it("phase 2's low line has no approved copy: no line", () => {
    renderCopy(
      <LeaderBlock
        leader={null}
        bidCount={0}
        tone={{ kind: "low", demo: false, feeSantim: 1000 }}
      />,
    );
    expect(document.querySelector("[data-tone]")).toBeNull();
  });
});

describe("BidFeed (F28a AC6)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  const rows = [
    row(308, "Abel_77", 40, "+251 9•• ••• •18"),
    row(309, "Dawit_5", 30, null),
    row(310, "Abel_77", 14, "+251 9•• ••• •18"),
    row(311, "Selam_42", 6, "+251 9•• ••• •42"),
    row(312, "Meron_19", 0, "+251 9•• ••• •07"),
  ];

  it("the newest three, newest first", () => {
    expect(latestBids(rows).map((r) => r.seq)).toEqual([312, 311, 310]);
  });

  it("three rows: '(you)' on the user's own, the masks as given, '#seq', ages on the server's clock", async () => {
    renderCopy(
      <BidFeed
        rows={rows}
        myHandle="Selam_42"
        serverOffsetMs={0}
        logHref="/drop/bids/?code=DR-1"
      />,
    );
    await vi.advanceTimersByTimeAsync(1_000);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    const texts = items.map((item) => (item.textContent ?? "").replaceAll(NBSP, " "));
    expect(texts[0]).toContain("Meron_19");
    expect(texts[0]).toContain("#312");
    expect(texts[1]).toContain("Selam_42(you)");
    expect(items[1]).toHaveAttribute("data-you", "true");
    expect(texts[2]).toContain("#310");
    expect(within(items[0]!).getByText(/s ago|now/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Full bid log/ })).toHaveAttribute(
      "href",
      "/drop/bids/?code=DR-1",
    );
    expect(pageText()).not.toMatch(FULL_NUMBER);
  });

  it("a row without a mask: 'Verified · number hidden'", async () => {
    renderCopy(
      <BidFeed
        rows={[row(309, "Dawit_5", 30, null)]}
        myHandle={null}
        serverOffsetMs={0}
        logHref={null}
      />,
    );
    await vi.advanceTimersByTimeAsync(1_000);
    expect(pageText()).toContain("Verified · number hidden");
  });

  it("the age on the server's clock: a phone 6 s behind still says 6 s ago for a bid 6 s ago", async () => {
    renderCopy(
      <BidFeed
        rows={[row(311, "Selam_42", 6, null)]}
        myHandle={null}
        serverOffsetMs={0}
        logHref={null}
      />,
    );
    await vi.advanceTimersByTimeAsync(1_000);
    expect(pageText()).toContain("7 s ago");
  });
});

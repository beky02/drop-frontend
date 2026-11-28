// F29a AC3: G4's "How it was won" — the bid before the winning one, the winning bid, then 0:00, oldest first, from the
// log's newest rows; the sentence's seconds from `closedAt − winningBid.acceptedAt`; only the winning beat when the log
// failed or has fewer rows.
import type { Schemas } from "@drop/api";
import { I18nProvider } from "@drop/i18n";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { PageCopy, rootCopy } from "../../../test/copy";
import { HowItWasWon, bidBefore, quietSeconds } from "./how-it-was-won";

const copy = PAGE_MESSAGES.result;
const Link = ({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) => (
  <a href={href} className={className}>
    {children}
  </a>
);
const bid = (
  seq: number,
  handle: string,
  bidNumber: number,
  acceptedAt: string,
): Schemas["PublicBid"] =>
  ({
    seq,
    handle,
    bidNumber,
    acceptedAt,
    prevHash: "0".repeat(64),
    hash: "0".repeat(64),
  }) as Schemas["PublicBid"];

const WINNING = { seq: 1912, handle: "Hana_08", acceptedAt: "2026-11-24T18:14:07.000Z" };
const CLOSED = "2026-11-24T18:14:37.000Z";
// The log's newest three, newest first (`order=desc`): the winning bid, the one before, one before that.
const LATEST = [
  bid(1912, "Hana_08", 5, WINNING.acceptedAt),
  bid(1911, "Abel_77", 10, "2026-11-24T18:13:51.000Z"),
  bid(1910, "Meron_19", 9, "2026-11-24T18:13:40.000Z"),
];

const show = (latest: readonly Schemas["PublicBid"][] | null) =>
  render(
    <I18nProvider {...rootCopy(copy)} locale="en">
      <PageCopy copy={copy}>
        <HowItWasWon
          winningBid={WINNING}
          winnerBidsUsed={5}
          closedAt={CLOSED}
          latest={latest}
          bidsHref="/drop/bids/?code=DR-4P7ZK"
          Link={Link}
        />
      </PageCopy>
    </I18nProvider>,
  );
/** Each beat's text (its avatar's initial, decorative, included). */
const beats = () =>
  Array.from(document.querySelectorAll("li")).map((li) => li.textContent?.replaceAll(" ", " "));

describe("HowItWasWon (F29a AC3)", () => {
  it("oldest first: the bid before the winning one, the winning bid (green), 0:00 at the close; 30 seconds", () => {
    show(LATEST);
    expect(beats()).toEqual([
      expect.stringMatching(/^9:13:51 PM\w?Abel_77bid #10$/),
      expect.stringMatching(/^9:14:07 PM\w?Hana_08bid #5$/),
      expect.stringMatching(/^9:14:37 PM0:00Clock hit 0:00$/),
    ]);
    expect(document.querySelector('[data-beat="winning"]')).toHaveTextContent("Hana_08");
    expect(document.querySelector("[data-how-text]")).toHaveTextContent(
      "Nobody bid in the 30 seconds after Hana_08, so the clock hit 0:00 and Hana_08 won.",
    );
    expect(screen.getByRole("link", { name: /See every bid/ })).toHaveAttribute(
      "href",
      "/drop/bids/?code=DR-4P7ZK",
    );
  });

  it.each([
    ["the log failed (null)", null],
    ["the log has only the winning bid", [LATEST[0]!]],
  ])("%s: only the winning beat", (_, latest) => {
    show(latest);
    expect(beats()).toEqual([expect.stringMatching(/Hana_08bid #5$/)]);
  });

  it("the seconds are whole and never negative; the bid before is exactly the one before the winning seq", () => {
    expect(quietSeconds(CLOSED, WINNING.acceptedAt)).toBe(30);
    expect(quietSeconds("2026-11-24T18:14:07.600Z", WINNING.acceptedAt)).toBe(1);
    expect(quietSeconds(WINNING.acceptedAt, CLOSED)).toBe(0);
    expect(bidBefore([...LATEST].reverse(), WINNING.seq)?.seq).toBe(1911);
    expect(bidBefore(LATEST, 1910)).toBeNull();
    // A lagging read without the bid just before the winning one: not an older bid in its place (review L3).
    expect(bidBefore([LATEST[0]!, LATEST[2]!], WINNING.seq)).toBeNull();
  });
});

import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { ANNOUNCE_MS, StatusLine, type StatusLineProps } from "./StatusLine";

const line = () => document.querySelector<HTMLElement>("[data-status] > p")!;
const region = () => document.querySelector<HTMLElement>('[aria-live="assertive"]')!;
/** An amount never splits from its "ETB": the line joins them with a no-break space. */
const nb = (text: string) => text.replaceAll("ETB ", "ETB ");

describe("StatusLine", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const copy: [StatusLineProps, string][] = [
    [{ status: "notYet" }, "You haven't bid yet"],
    [{ status: "practice" }, "Try a bid. Nothing is charged."],
    [{ status: "leading" }, "You're leading"],
    [{ status: "outbid", by: "Meron_19" }, "You've been outbid by Meron_19"],
    [
      { status: "topup", balanceSantim: 400, nextFeeSantim: 1000 },
      nb("Balance ETB 4 · next bid ETB 10"),
    ],
    [{ status: "allUsed", maxBids: 10 }, "You've used all 10 bids. Wait for the result."],
    [{ status: "daily", limitSantim: 30000 }, nb("You've reached your daily limit (ETB 300)")],
    [{ status: "ended" }, "Drop ended · result coming"],
    [{ status: "offline" }, "Connection lost"],
    [{ status: "paused" }, "The drop is paused. The clock stands still."],
    [
      { status: "monthly", limitSantim: 200000 },
      nb("You've reached your monthly limit (ETB 2,000)"),
    ],
  ];
  for (const [props, text] of copy) {
    it(`${props.status}: "${text}"`, () => {
      renderIntl(<StatusLine {...props} />);
      expect(line().textContent).toBe(text);
    });
  }

  it("topup and daily read their amounts from santim, all used the drop's own ladder", () => {
    const { rerender } = renderIntl(
      <StatusLine status="topup" balanceSantim={450} nextFeeSantim={1500} />,
    );
    expect(line().textContent).toBe(nb("Balance ETB 4.50 · next bid ETB 15"));
    rerender(<StatusLine status="daily" limitSantim={200000} />);
    expect(line().textContent).toBe(nb("You've reached your daily limit (ETB 2,000)"));
    rerender(<StatusLine status="allUsed" maxBids={6} />);
    expect(line().textContent).toBe("You've used all 6 bids. Wait for the result.");
    rerender(<StatusLine status="allUsed" maxBids={1} />);
    expect(line().textContent).toBe("You've used your 1 bid. Wait for the result.");
  });

  it("Amharic: the amount stays with its ETB (it split as 'ETB / 10' at 360 px)", () => {
    renderIntl(<StatusLine status="topup" balanceSantim={400} nextFeeSantim={1000} />, "am");
    expect(line().textContent).toBe(nb("ቀሪ ሂሳብ ETB 4 · ቀጣዩ ቢድ ETB 10"));
  });

  it("outbid is amber with an up arrow, leading green with a check, the rest neutral", () => {
    const { rerender } = renderIntl(<StatusLine status="outbid" by="Meron_19" />);
    expect(line()).toHaveClass("bg-outbid-bg", "text-outbid");
    rerender(<StatusLine status="leading" />);
    expect(line()).toHaveClass("bg-leading-bg", "text-leading");
    rerender(<StatusLine status="notYet" />);
    expect(line()).toHaveClass("text-v1-secondary");
    expect(line().className).not.toMatch(/bg-/);
  });

  it("offline text is v1-secondary (the offline grey is too light for text); only its icon is offline grey", () => {
    renderIntl(<StatusLine status="offline" />);
    expect(line()).toHaveClass("text-v1-secondary");
    expect(line()).not.toHaveClass("text-offline");
    expect(line().querySelector("svg")).toHaveClass("text-offline");
  });

  it("becoming outbid is announced once, assertively; then the region clears, so the line is read once", () => {
    const { rerender } = renderIntl(<StatusLine status="leading" />);
    expect(region()).toHaveAttribute("aria-atomic", "true");
    expect(region().textContent).toBe("");
    rerender(<StatusLine status="outbid" by="Meron_19" />);
    expect(region().textContent).toBe("You've been outbid by Meron_19");
    expect(line()).not.toHaveAttribute("aria-hidden"); // the line stays readable
    act(() => vi.advanceTimersByTime(ANNOUNCE_MS));
    expect(region().textContent).toBe("");
    rerender(<StatusLine status="topup" balanceSantim={400} nextFeeSantim={1000} />);
    expect(region().textContent).toBe("");
  });

  it("a new leader while you're still outbid isn't announced again", () => {
    const { rerender } = renderIntl(<StatusLine status="leading" />);
    rerender(<StatusLine status="outbid" by="Meron_19" />);
    expect(region().textContent).toBe("You've been outbid by Meron_19");
    rerender(<StatusLine status="outbid" by="Abel_77" />);
    expect(region().textContent).toBe("You've been outbid by Meron_19"); // unchanged: no new speech
    expect(line().textContent).toBe("You've been outbid by Abel_77");
    act(() => vi.advanceTimersByTime(ANNOUNCE_MS));
    rerender(<StatusLine status="outbid" by="Hana_08" />);
    expect(region().textContent).toBe("");
  });

  it("outbid → offline → outbid (a reconnect) isn't announced again; leading → outbid is", () => {
    const { rerender } = renderIntl(<StatusLine status="leading" />);
    rerender(<StatusLine status="outbid" by="Meron_19" />);
    act(() => vi.advanceTimersByTime(ANNOUNCE_MS));
    rerender(<StatusLine status="offline" />);
    rerender(<StatusLine status="outbid" by="Meron_19" />);
    expect(region().textContent).toBe("");
    rerender(<StatusLine status="leading" />);
    rerender(<StatusLine status="outbid" by="Abel_77" />);
    expect(region().textContent).toBe("You've been outbid by Abel_77");
  });

  it("none (the room's server answers disagree for a moment, F06a A3): no line, the region stays; none → outbid is announced", () => {
    const { rerender } = renderIntl(<StatusLine status="leading" />);
    rerender(<StatusLine status="none" />);
    expect(document.querySelector("[data-status] > p")).toBeNull();
    expect(region().textContent).toBe("");
    rerender(<StatusLine status="outbid" by="Meron_19" />);
    expect(region().textContent).toBe("You've been outbid by Meron_19");
  });

  it("mounted already outbid (a reload) announces nothing", () => {
    renderIntl(<StatusLine status="outbid" by="Meron_19" />);
    expect(region().textContent).toBe("");
  });
});

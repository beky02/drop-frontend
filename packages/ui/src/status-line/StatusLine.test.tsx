import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
import { StatusLine, type StatusLineProps } from "./StatusLine";

const line = () => document.querySelector<HTMLElement>("[data-status] > p")!;
const region = () => document.querySelector<HTMLElement>('[aria-live="assertive"]')!;

describe("StatusLine", () => {
  const copy: [StatusLineProps, string][] = [
    [{ status: "notYet" }, "You haven't bid yet"],
    [{ status: "practice" }, "Try a bid. Nothing is charged."],
    [{ status: "leading" }, "You're leading"],
    [{ status: "outbid", by: "Meron_19" }, "You've been outbid by Meron_19"],
    [
      { status: "topup", balanceSantim: 400, nextFeeSantim: 1000 },
      "Balance ETB 4 · next bid ETB 10",
    ],
    [{ status: "allUsed", maxBids: 10 }, "You've used all 10 bids. Wait for the result."],
    [{ status: "daily", limitSantim: 30000 }, "You've reached your daily limit (ETB 300)"],
    [{ status: "ended" }, "Drop ended · result coming"],
    [{ status: "offline" }, "Connection lost"],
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
    expect(line().textContent).toBe("Balance ETB 4.50 · next bid ETB 15");
    rerender(<StatusLine status="daily" limitSantim={200000} />);
    expect(line().textContent).toBe("You've reached your daily limit (ETB 2,000)");
    rerender(<StatusLine status="allUsed" maxBids={6} />);
    expect(line().textContent).toBe("You've used all 6 bids. Wait for the result.");
  });

  it("Amharic", () => {
    renderIntl(<StatusLine status="topup" balanceSantim={400} nextFeeSantim={1000} />, "am");
    expect(line().textContent).toBe("ቀሪ ሂሳብ ETB 4 · ቀጣዩ ቢድ ETB 10");
  });

  it("outbid is amber with an up arrow, leading green with a check, the rest neutral", () => {
    const { rerender } = renderIntl(<StatusLine status="outbid" by="Meron_19" />);
    expect(line()).toHaveClass("bg-outbid-bg", "text-outbid");
    rerender(<StatusLine status="leading" />);
    expect(line()).toHaveClass("bg-leading-bg", "text-leading");
    rerender(<StatusLine status="notYet" />);
    expect(line()).toHaveClass("text-text-2");
    expect(line().className).not.toMatch(/bg-/);
  });

  it("offline text is text-2 (the offline grey is too light for text); only its icon is offline grey", () => {
    renderIntl(<StatusLine status="offline" />);
    expect(line()).toHaveClass("text-text-2");
    expect(line()).not.toHaveClass("text-offline");
    expect(line().querySelector("svg")).toHaveClass("text-offline");
  });

  it("outbid is announced once, assertively; nothing else is", () => {
    const { rerender } = renderIntl(<StatusLine status="leading" />);
    expect(region()).toHaveAttribute("aria-atomic", "true");
    expect(region().textContent).toBe("");
    expect(line()).not.toHaveAttribute("aria-hidden");
    rerender(<StatusLine status="outbid" by="Meron_19" />);
    expect(region().textContent).toBe("You've been outbid by Meron_19");
    // The visible line is hidden from screen readers meanwhile, so it is read once, not twice.
    expect(line()).toHaveAttribute("aria-hidden", "true");
    expect(screen.getAllByText("You've been outbid by Meron_19")).toHaveLength(2);
    rerender(<StatusLine status="topup" balanceSantim={400} nextFeeSantim={1000} />);
    expect(region().textContent).toBe("");
    expect(line()).not.toHaveAttribute("aria-hidden");
  });
});

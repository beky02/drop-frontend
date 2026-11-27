import { describe, expect, it } from "vitest";
import { renderIntl } from "../../test/render";
import { StatusPill } from "./StatusPill";

const pill = (container: HTMLElement) => container.querySelector("[data-status]")!;

describe("StatusPill", () => {
  it.each([
    ["live", "LIVE", ["bg-red", "text-white"]],
    ["upcoming", "UPCOMING", ["bg-indigo", "text-white"]],
    ["ended", "ENDED", ["bg-line-soft", "text-text-3"]],
  ] as const)("%s: the word in its colours", (kind, word, classes) => {
    const { container } = renderIntl(<StatusPill kind={kind} />);
    expect(pill(container)).toHaveTextContent(word);
    expect(pill(container)).toHaveClass(...classes, "h-pill-h", "rounded-pill", "font-bold");
  });

  it("only LIVE carries the white dot, hidden from screen readers", () => {
    const live = renderIntl(<StatusPill kind="live" />);
    const dot = live.container.querySelector("[data-live-dot]");
    expect(dot).toHaveClass("bg-white");
    expect(dot).toHaveAttribute("aria-hidden", "true");
    live.unmount();
    for (const kind of ["upcoming", "ended"] as const) {
      const { container, unmount } = renderIntl(<StatusPill kind={kind} />);
      expect(container.querySelector("[data-live-dot]")).toBeNull();
      unmount();
    }
  });

  it("in Amharic, at caption size (13 px), never micro", () => {
    const words = { live: "ቀጥታ", upcoming: "የሚመጣ", ended: "አልቋል" } as const;
    for (const [kind, word] of Object.entries(words) as [keyof typeof words, string][]) {
      const { container, unmount } = renderIntl(<StatusPill kind={kind} />, "am");
      expect(pill(container)).toHaveTextContent(word);
      expect(pill(container)).toHaveClass("text-caption");
      expect(pill(container)).not.toHaveClass("text-micro");
      unmount();
    }
  });
});

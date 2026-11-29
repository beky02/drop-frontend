import { describe, expect, it } from "vitest";
import { renderIntl } from "../../test/render";
import { Skeleton } from "./Skeleton";

const root = (container: HTMLElement) => container.firstElementChild as HTMLElement;
const blocks = (container: HTMLElement) => container.querySelectorAll(".bg-line-soft");

describe("Skeleton (kit)", () => {
  it("a line by default: one decorative block, hidden from screen readers", () => {
    const { container } = renderIntl(<Skeleton />);
    expect(root(container)).toHaveAttribute("aria-hidden", "true");
    expect(blocks(container)).toHaveLength(1);
    expect(blocks(container)[0]).toHaveClass("h-4", "w-full");
    expect(container.textContent).toBe("");
  });

  it.each([
    ["row", 3],
    ["line", 1],
  ] as const)("%s: its blocks", (variant, count) => {
    const { container } = renderIntl(<Skeleton variant={variant} />);
    expect(blocks(container)).toHaveLength(count);
  });

  it("card: the States board's G1 card, a 112 px photo well over a 60 % and an 80 % bar (F39)", () => {
    const { container } = renderIntl(<Skeleton variant="card" />);
    const card = root(container).firstElementChild as HTMLElement;
    expect(card).toHaveClass("overflow-hidden", "rounded-v2-btn", "bg-white");
    const [well, bars] = [...card.children] as HTMLElement[];
    expect(well).toHaveClass("h-28", "bg-line");
    expect([...bars!.children].map((bar) => bar.className)).toEqual([
      expect.stringContaining("w-3/5"),
      expect.stringContaining("w-4/5"),
    ]);
  });

  it("count stacks that many", () => {
    const { container } = renderIntl(<Skeleton variant="row" count={4} />);
    expect(root(container).children).toHaveLength(4);
  });

  it("className sizes the block (a short line)", () => {
    const { container } = renderIntl(<Skeleton className="w-1/2" />);
    expect(blocks(container)[0]).toHaveClass("w-1/2");
  });

  it("pulses only under motion-safe: no other animation or transition class anywhere", () => {
    const { container } = renderIntl(<Skeleton variant="card" count={2} />);
    const classes = [root(container), ...root(container).querySelectorAll("*")].flatMap((el) =>
      [...el.classList].filter((c) => /animate|transition/.test(c)),
    );
    expect(classes).toEqual(["motion-safe:animate-pulse"]);
  });

  it("in Amharic it renders the same (no text of its own)", () => {
    const { container } = renderIntl(<Skeleton variant="row" />, "am");
    expect(root(container)).toHaveAttribute("aria-hidden", "true");
    expect(container.textContent).toBe("");
  });
});

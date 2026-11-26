import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../../test/render";
import { ChecklistCard, type ChecklistRow } from "./ChecklistCard";

const ROWS: ChecklistRow[] = [
  { id: "signed-in", title: "Signed in", sub: "Your number is verified", state: "done" },
  {
    id: "practice",
    title: "Try a free practice drop",
    sub: "1 minute · nothing to pay",
    state: "todo",
    href: "/practice/",
    linkLabel: "Go",
  },
  {
    id: "balance",
    title: "Your balance covers 7 of your 10 bids",
    state: "amber",
    href: "/me/wallet/",
    linkLabel: "Top up",
    stateLabel: "Needs your action,",
  },
];

/** A row's marker: the drawn circle before its text. */
const marker = (item: HTMLElement) => item.querySelector('[aria-hidden="true"]') as HTMLElement;

describe("ChecklistCard", () => {
  it("a titled card of steps, in order", () => {
    renderIntl(<ChecklistCard title="Get started" sub="1 of 3 done" rows={ROWS} />);
    const card = screen.getByRole("region", { name: "Get started" });
    expect(
      within(card).getByRole("heading", { level: 2, name: "Get started" }),
    ).toBeInTheDocument();
    expect(within(card).getByText("1 of 3 done")).toBeInTheDocument();
    const list = within(card).getByRole("list");
    expect(list.tagName).toBe("OL");
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
  });

  it("done: a ✓ on green, the title struck through, and “Done,” said before it", () => {
    renderIntl(<ChecklistCard title="Get started" rows={[ROWS[0]!]} />);
    const item = screen.getByRole("listitem");
    expect(marker(item)).toHaveClass("bg-green-tint", "text-green-text");
    expect(marker(item).querySelector("svg")).toBeInTheDocument();
    expect(screen.getByText("Signed in")).toHaveClass("line-through");
    expect(within(item).getByText("Done,")).toHaveClass("sr-only");
    expect(item).toHaveTextContent(/^Done, Signed in/);
    expect(within(item).getByText("Your number is verified")).toBeInTheDocument();
  });

  it("to do: an empty circle with a line ring, no state word unless given", () => {
    renderIntl(
      <ChecklistCard title="Get started" rows={[{ id: "a", title: "Practise", state: "todo" }]} />,
    );
    const item = screen.getByRole("listitem");
    expect(marker(item)).toHaveClass("border-2", "border-line-strong", "bg-white");
    expect(marker(item)).toBeEmptyDOMElement();
    expect(item.querySelector(".sr-only")).toBeNull();
    expect(screen.getByText("Practise")).not.toHaveClass("line-through");
  });

  it("amber: “!” on amber, with the state word the screen gives", () => {
    renderIntl(<ChecklistCard title="Get ready" rows={[ROWS[2]!]} />);
    const item = screen.getByRole("listitem");
    expect(marker(item)).toHaveClass("bg-amber-tint", "text-amber-text");
    expect(marker(item)).toHaveTextContent("!");
    expect(within(item).getByText("Needs your action,")).toHaveClass("sr-only");
  });

  it("a row with an href is one link, named by its text and its link word", () => {
    renderIntl(<ChecklistCard title="Get started" rows={ROWS} />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    const practice = screen.getByRole("link", { name: /Try a free practice drop/ });
    expect(practice).toHaveAttribute("href", "/practice/");
    expect(practice).toHaveAccessibleName(
      /^Try a free practice drop\s?1 minute · nothing to pay\s?Go$/,
    );
    expect(practice).toHaveClass("focus-ring", "min-h-tap-min");
    expect(screen.getByRole("link", { name: /Top up$/ })).toHaveAttribute("href", "/me/wallet/");
    // A row without one is no link.
    const done = screen.getAllByRole("listitem")[0]!;
    expect(within(done).queryByRole("link")).toBeNull();
  });

  it("open: the fold button says expanded and the rows show", () => {
    renderIntl(
      <ChecklistCard
        title="Get started"
        rows={ROWS}
        folded={false}
        onToggleFold={() => {}}
        foldLabel="Fold the steps"
      />,
    );
    const toggle = screen.getByRole("button", { name: "Fold the steps" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveClass("size-tap-min", "focus-ring");
    const list = screen.getByRole("list");
    expect(toggle).toHaveAttribute("aria-controls", list.id);
    expect(list).toBeVisible();
  });

  it("folded: the rows are hidden, the header and footer stay; the button toggles", async () => {
    const onToggle = vi.fn();
    function Folding() {
      const [folded, setFolded] = useState(true);
      return (
        <ChecklistCard
          title="Get started"
          rows={ROWS}
          folded={folded}
          onToggleFold={() => {
            setFolded(!folded);
            onToggle();
          }}
          foldLabel="Fold the steps"
          footer={<button type="button">Don&apos;t show on Home</button>}
        />
      );
    }
    renderIntl(<Folding />);
    const toggle = screen.getByRole("button", { name: "Fold the steps" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByText("Signed in")).not.toBeVisible();
    expect(screen.getByRole("heading", { name: "Get started" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Don't show on Home" })).toBeVisible();
    await userEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledOnce();
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("list")).toBeVisible();
  });

  it("without a fold: no fold button", () => {
    renderIntl(<ChecklistCard title="Get ready" rows={ROWS} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("with a footer action, below the rows; without, none", async () => {
    const onHide = vi.fn();
    const { unmount } = renderIntl(
      <ChecklistCard
        title="Get started"
        rows={ROWS}
        footer={
          <button type="button" onClick={onHide}>
            Don&apos;t show on Home
          </button>
        }
      />,
    );
    const hide = screen.getByRole("button", { name: "Don't show on Home" });
    expect(hide.parentElement).toHaveClass("border-t", "border-line-soft");
    await userEvent.click(hide);
    expect(onHide).toHaveBeenCalledOnce();
    unmount();
    const { container } = renderIntl(<ChecklistCard title="Get started" rows={ROWS} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector(".border-t")).toBeNull();
  });

  it("in Amharic: “ተጠናቋል፣” before a done step", () => {
    renderIntl(
      <ChecklistCard
        title="እንጀምር"
        rows={[
          { id: "a", title: "በስልክ ገብተዋል", state: "done" },
          { id: "b", title: "ነፃ የልምምድ ጨረታ ይሞክሩ", sub: "1 ደቂቃ · ምንም አይከፈልም", state: "todo" },
        ]}
      />,
      "am",
    );
    expect(screen.getByRole("region", { name: "እንጀምር" })).toBeInTheDocument();
    const [done] = screen.getAllByRole("listitem");
    expect(within(done!).getByText("ተጠናቋል፣")).toHaveClass("sr-only");
    // Amharic at 13 px at least.
    expect(screen.getByText("1 ደቂቃ · ምንም አይከፈልም")).toHaveClass("text-caption");
  });
});

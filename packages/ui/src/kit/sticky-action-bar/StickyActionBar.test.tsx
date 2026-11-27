import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "../button/Button";
import { renderIntl } from "../../test/render";
import { STICKY_ACTION_BAR_SPACE, StickyActionBar } from "./StickyActionBar";

const bar = (container: HTMLElement) => container.querySelector("[data-sticky-action-bar]");

describe("StickyActionBar", () => {
  it("left, button and note: white, the top shadow, pinned over the safe area", () => {
    const { container } = renderIntl(
      <StickyActionBar
        left={<span>Balance ETB 85</span>}
        button={<Button>Join · ETB 10</Button>}
        note="The entry fee is non-refundable."
      />,
    );
    expect(bar(container)).toHaveClass("fixed", "bottom-0", "bg-white", "shadow-sheet");
    expect(bar(container)?.firstElementChild).toHaveClass(
      "pb-[max(var(--s-6),env(safe-area-inset-bottom))]",
    );
    const left = screen.getByText("Balance ETB 85");
    const button = screen.getByRole("button", { name: "Join · ETB 10" });
    // The left slot comes before the button, the note after both.
    expect(left.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const note = screen.getByText("The entry fee is non-refundable.");
    expect(button.compareDocumentPosition(note)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(note).toHaveClass("text-caption", "text-center");
    expect(STICKY_ACTION_BAR_SPACE).toMatch(/^pb-\[calc\(.+env\(safe-area-inset-bottom\)\)\]$/);
  });

  it("without a note or a left slot: the button alone", () => {
    const { container } = renderIntl(<StickyActionBar button={<Button>Enter live drop</Button>} />);
    expect(screen.getByRole("button", { name: "Enter live drop" })).toBeInTheDocument();
    expect(container.querySelector("[data-note]")).toBeNull();
    expect(container.querySelector("[data-left]")).toBeNull();
  });

  it("speaks Amharic", () => {
    renderIntl(
      <StickyActionBar
        left={<span>ቀሪ ሂሳብ</span>}
        button={<Button loading>ይቀላቀሉ · ETB 10</Button>}
        note="ገብተዋል · መጠባበቂያ ክፍል"
      />,
      "am",
    );
    expect(screen.getByRole("button")).toHaveAccessibleName("ይቀላቀሉ · ETB 10 እባክዎ ይጠብቁ…");
    expect(screen.getByText("ገብተዋል · መጠባበቂያ ክፍል")).toHaveClass("text-caption");
  });
});

import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../../test/render";
import { MaskedPhone } from "./MaskedPhone";

const NBSP = " ";
const HIDDEN = "Verified · number hidden";

describe("MaskedPhone (AC3, CLAUDE.md rule 9)", () => {
  it("shows the API's mask exactly, on one line (no-break spaces), kept out of translation", () => {
    const { container } = renderIntl(<MaskedPhone phoneMask="+251 9•• ••• •42" />);
    const mask = container.firstElementChild as HTMLElement;
    expect(mask.textContent).toBe(`+251${NBSP}9••${NBSP}•••${NBSP}•42`);
    expect(mask).toHaveAttribute("translate", "no");
    expect(mask).toHaveAttribute("lang", "en");
    expect(mask).toHaveAttribute("dir", "ltr");
    expect(mask).toHaveClass("tabular-nums", "whitespace-nowrap");
    expect(screen.queryByText(HIDDEN)).toBeNull();
  });

  it("no mask (null, undefined, empty): Verified · number hidden", () => {
    for (const phoneMask of [null, undefined, ""]) {
      const { container, unmount } = renderIntl(<MaskedPhone phoneMask={phoneMask} />);
      expect(container).toHaveTextContent(HIDDEN);
      expect(container.textContent).not.toMatch(/\d/);
      unmount();
    }
  });

  it("a value with more digits than a mask keeps is hidden, never shown", () => {
    const leaks = [
      "+251 912 345 142", // a full number
      "+251 9•• 345 142", // a badly masked one
      "0912 345 142", // national form
      "+251 9•• ••• 142", // three digits at the end
      "+251 ፱፩፪ ••• •42", // Ethiopic numerals count as digits too
    ];
    for (const phoneMask of leaks) {
      const { container, unmount } = renderIntl(<MaskedPhone phoneMask={phoneMask} />);
      expect(container, phoneMask).toHaveTextContent(HIDDEN);
      expect(container.textContent, phoneMask).not.toContain("142");
      expect(container.textContent, phoneMask).not.toContain("345");
      unmount();
    }
  });

  it("a value without a mask dot is hidden", () => {
    for (const phoneMask of ["+251 9xx xxx x42", "+251 9** *** *42", "hidden"]) {
      const { container, unmount } = renderIntl(<MaskedPhone phoneMask={phoneMask} />);
      expect(container, phoneMask).toHaveTextContent(HIDDEN);
      unmount();
    }
  });

  it("takes the row's type and colour", () => {
    const { container } = renderIntl(
      <MaskedPhone phoneMask={null} className="text-caption text-text-3" />,
    );
    expect(container.firstElementChild).toHaveClass("text-caption", "text-text-3");
  });

  it("in Amharic: የተረጋገጠ · ቁጥር ተደብቋል, and the mask as given", () => {
    const hidden = renderIntl(<MaskedPhone phoneMask={null} />, "am");
    expect(hidden.container).toHaveTextContent("የተረጋገጠ · ቁጥር ተደብቋል");
    hidden.unmount();
    const { container } = renderIntl(<MaskedPhone phoneMask="+251 9•• ••• •42" />, "am");
    expect(container.textContent).toBe(`+251${NBSP}9••${NBSP}•••${NBSP}•42`);
  });
});

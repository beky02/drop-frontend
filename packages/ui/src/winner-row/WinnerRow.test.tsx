import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
import { WinnerRow } from "./WinnerRow";

describe("WinnerRow", () => {
  it("is a list item with the handle and the product, the photo decorative and without a referrer", () => {
    renderIntl(
      <ul>
        <WinnerRow
          handle="Selam_42"
          productName="Galaxy A17"
          imageUrl="https://cdn.drop.test/a.svg"
        />
      </ul>,
    );
    const row = screen.getByRole("listitem");
    expect(within(row).getByText("Selam_42")).toBeInTheDocument();
    expect(within(row).getByText("Galaxy A17")).toBeInTheDocument();
    const img = row.querySelector("img");
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(img).toHaveAttribute("loading", "lazy");
  });

  it("only an https (or inline data) photo loads", () => {
    for (const bad of ["http://cdn.drop.test/a.jpg", "javascript:alert(1)", ""]) {
      const { unmount } = renderIntl(
        <ul>
          <WinnerRow handle="Abel_77" productName='LG 55" TV' imageUrl={bad} />
        </ul>,
      );
      expect(document.querySelector("img")).toBeNull();
      expect(screen.getByText("Abel_77")).toBeInTheDocument();
      unmount();
    }
  });
});

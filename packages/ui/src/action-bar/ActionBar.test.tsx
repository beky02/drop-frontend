import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "../button/Button";
import { renderIntl } from "../test/render";
import { ACTION_BAR_SPACE, ActionBar } from "./ActionBar";

describe("ActionBar", () => {
  it("pins its content to the bottom of the screen, white with the sheet's radius and shadow", () => {
    renderIntl(
      <ActionBar>
        <Button>Join drop · ETB 10</Button>
        <p>Joining closes at Nov 21, 8:00 PM</p>
      </ActionBar>,
    );
    const bar = document.querySelector("[data-action-bar]");
    expect(bar).toHaveClass("fixed", "bottom-0", "inset-x-0");
    expect(bar?.firstElementChild).toHaveClass("bg-white", "rounded-t-sheet", "shadow-v1-sheet");
    expect(screen.getByRole("button", { name: "Join drop · ETB 10" })).toBeInTheDocument();
    expect(screen.getByText("Joining closes at Nov 21, 8:00 PM")).toBeInTheDocument();
  });

  it("keeps clear of the phone's home indicator, and gives pages the space to scroll past it", () => {
    renderIntl(<ActionBar>x</ActionBar>);
    expect(document.querySelector("[data-action-bar] > div")?.className).toContain(
      "env(safe-area-inset-bottom)",
    );
    expect(ACTION_BAR_SPACE).toContain("env(safe-area-inset-bottom)");
  });
});

import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
import { SettingsRow } from "./SettingsRow";

describe("SettingsRow", () => {
  it("a link named by all its visible text, label then subtitle (WCAG 2.5.3), at least 48 px tall", () => {
    renderIntl(
      <ul>
        <SettingsRow href="/settings/limits/" label="My limits" description="Daily ETB 300" />
        <SettingsRow href="/settings/help/" label="Help & support" />
      </ul>,
    );
    const limits = screen.getByRole("link", { name: /^My limits/ });
    expect(limits).toHaveAttribute("href", "/settings/limits/");
    // axe's label-content-name-mismatch: the visible subtitle must be part of the name, not only a description.
    expect(limits).toHaveAccessibleName(/^My limits\s?Daily ETB 300$/);
    expect(limits).not.toHaveAttribute("aria-labelledby");
    expect(limits).toHaveClass("min-h-12");
    expect(screen.getByRole("link", { name: "Help & support" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});

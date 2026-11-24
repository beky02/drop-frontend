import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
import { SettingsRow } from "./SettingsRow";

describe("SettingsRow", () => {
  it("a link named by its label, described by its subtitle, at least 48 px tall", () => {
    renderIntl(
      <ul>
        <SettingsRow href="/settings/limits/" label="My limits" description="Daily ETB 300" />
        <SettingsRow href="/settings/help/" label="Help & support" />
      </ul>,
    );
    const limits = screen.getByRole("link", { name: "My limits" });
    expect(limits).toHaveAttribute("href", "/settings/limits/");
    expect(limits).toHaveAccessibleDescription("Daily ETB 300");
    expect(limits).toHaveClass("min-h-12");
    expect(screen.getByRole("link", { name: "Help & support" })).not.toHaveAttribute(
      "aria-describedby",
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});

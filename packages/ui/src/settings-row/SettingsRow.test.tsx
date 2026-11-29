import { useT } from "@drop/i18n";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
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

/** F2's Play group: How it works, Fairness, My limits (with the limits as its subtitle). */
function PlayList() {
  const t = useT("settings");
  return (
    <ul className="rounded-card bg-white px-4">
      <SettingsRow href="/settings/how/" label={t("how")} description={t("howSub")} />
      <SettingsRow href="/settings/fairness/" label={t("fair")} description={t("fairSub")} />
      <SettingsRow
        href="/settings/limits/"
        label={t("limits")}
        description={t("limitsSub", { daily: "ETB 300", monthly: "ETB 2,000" })}
      />
    </ul>
  );
}

describe("SettingsRow's states (were stories, F38)", () => {
  itRendersEachState([{ name: "List", render: () => <PlayList /> }]);
});

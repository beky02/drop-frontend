import { useT } from "@drop/i18n";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { Tabs } from "./Tabs";

const ITEMS = [
  { id: "live", label: "Live now" },
  { id: "upcoming", label: "Upcoming" },
  { id: "results", label: "Results" },
] as const;
type Tab = (typeof ITEMS)[number]["id"];

/** A screen owning the selection, as Home will. */
function Home({ onChange }: { onChange?: (tab: Tab) => void }) {
  const [tab, setTab] = useState<Tab>("live");
  return (
    <Tabs
      label="Drops"
      items={ITEMS}
      value={tab}
      onChange={(next) => {
        onChange?.(next);
        setTab(next);
      }}
    >
      <p>List of {tab}</p>
    </Tabs>
  );
}

const tab = (name: string) => screen.getByRole("tab", { name });

describe("Tabs", () => {
  it("a named tablist; the selected tab is aria-selected and the only one in the Tab order", () => {
    renderIntl(<Home />);
    expect(screen.getByRole("tablist", { name: "Drops" })).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    expect(tab("Live now")).toHaveAttribute("aria-selected", "true");
    expect(tab("Live now")).toHaveAttribute("tabindex", "0");
    for (const name of ["Upcoming", "Results"]) {
      expect(tab(name)).toHaveAttribute("aria-selected", "false");
      expect(tab(name)).toHaveAttribute("tabindex", "-1");
    }
  });

  it("arrow keys, Home and End move focus and select, wrapping at the ends", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderIntl(<Home onChange={onChange} />);
    await user.tab();
    expect(tab("Live now")).toHaveFocus();

    await user.keyboard("{ArrowRight}");
    expect(tab("Upcoming")).toHaveFocus();
    expect(tab("Upcoming")).toHaveAttribute("aria-selected", "true");
    expect(tab("Upcoming")).toHaveAttribute("tabindex", "0");
    expect(tab("Live now")).toHaveAttribute("tabindex", "-1");

    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(tab("Live now")).toHaveFocus(); // wrapped
    await user.keyboard("{ArrowLeft}");
    expect(tab("Results")).toHaveFocus();
    await user.keyboard("{Home}");
    expect(tab("Live now")).toHaveFocus();
    await user.keyboard("{End}");
    expect(tab("Results")).toHaveFocus();
    expect(onChange.mock.calls.map(([id]) => id)).toEqual([
      "upcoming",
      "results",
      "live",
      "results",
      "live",
      "results",
    ]);
  });

  it("a tap selects; the panel is labelled by the selected tab and every tab controls it", () => {
    renderIntl(<Home />);
    fireEvent.click(tab("Results"));
    const panel = screen.getByRole("tabpanel", { name: "Results" });
    expect(panel).toHaveAttribute("tabindex", "0"); // reachable when its content has nothing to focus
    expect(panel).toHaveTextContent("List of results");
    for (const each of screen.getAllByRole("tab")) {
      expect(each).toHaveAttribute("aria-controls", panel.id);
    }
  });

  it("the selection follows the prop, not the tap; a tap on the selected tab asks nothing", () => {
    const onChange = vi.fn();
    renderIntl(
      <Tabs label="Drops" items={ITEMS} value="live" onChange={onChange}>
        <p>List</p>
      </Tabs>,
    );
    fireEvent.click(tab("Live now"));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(tab("Upcoming"));
    expect(onChange).toHaveBeenCalledWith("upcoming");
    expect(tab("Live now")).toHaveAttribute("aria-selected", "true");
  });

  it("without a panel, no tab points at one", () => {
    renderIntl(<Tabs label="Drops" items={ITEMS} value="live" onChange={() => {}} />);
    expect(screen.queryByRole("tabpanel")).toBeNull();
    for (const each of screen.getAllByRole("tab"))
      expect(each).not.toHaveAttribute("aria-controls");
  });
});

/** Home's tabs (A2), starting on one tab; the arrows and taps move the selection. */
function HomeTabs({ start }: { start: Tab }) {
  const t = useT();
  const [tab, setTab] = useState<Tab>(start);
  return (
    <Tabs
      label={t("common.nav.drops")}
      items={[
        { id: "live", label: t("home.tabs.live") },
        { id: "upcoming", label: t("home.tabs.upcoming") },
        { id: "results", label: t("home.tabs.results") },
      ]}
      value={tab}
      onChange={setTab}
    >
      <p className="text-body text-v1-secondary">{t(`home.tabs.${tab}`)}</p>
    </Tabs>
  );
}

/** The n-th tab is the one selected, and its panel is there. */
function selectedTab(page: HTMLElement, n: number) {
  const tabs = [...page.querySelectorAll('[role="tab"]')];
  expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual(
    tabs.map((_, i) => String(i === n)),
  );
  expect(page.querySelector('[role="tabpanel"]')).not.toBeNull();
}

describe("Tabs' states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "Live",
      render: () => <HomeTabs start="live" />,
      check: (page) => selectedTab(page, 0),
    },
    {
      name: "Results",
      render: () => <HomeTabs start="results" />,
      check: (page) => selectedTab(page, 2),
    },
  ]);
});

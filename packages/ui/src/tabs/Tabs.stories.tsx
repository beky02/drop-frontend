import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Tabs } from "./Tabs";

const meta = { title: "DesignSystem/Tabs" } satisfies Meta;
export default meta;
type Story = StoryObj;

type Tab = "live" | "upcoming" | "results";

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

export const Live: Story = { render: () => <HomeTabs start="live" /> };

export const Results: Story = { render: () => <HomeTabs start="results" /> };

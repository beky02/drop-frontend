import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { SettingsRow } from "./SettingsRow";

const meta = { title: "DesignSystem/SettingsRow" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** F2's Play group: How it works, Fairness, My limits (with the limits as its subtitle). */
export const List: Story = {
  render: function List() {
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
  },
};

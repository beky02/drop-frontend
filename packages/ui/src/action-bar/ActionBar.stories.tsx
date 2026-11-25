import { useFormatEtb, useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../button/Button";
import { ACTION_BAR_SPACE, ActionBar } from "./ActionBar";

const meta = { title: "DesignSystem/ActionBar" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** A3's sticky join: the price on the button, the closing time and the non-refundable note under it. */
export const Join: Story = {
  render: function Join() {
    const t = useT("detail");
    const etb = useFormatEtb();
    return (
      <div className={`min-h-[480px] bg-paper ${ACTION_BAR_SPACE}`}>
        <ActionBar>
          <Button>{t("cta", { fee: etb(1000) })}</Button>
          <p className="text-center text-small text-v1-secondary">
            {t("closes", { time: "Nov 21, 8:00 PM" })}
          </p>
        </ActionBar>
      </div>
    );
  },
};

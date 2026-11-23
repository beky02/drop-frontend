import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Banner } from "./Banner";

const meta = { title: "DesignSystem/Banner", parameters: { bare: true } } satisfies Meta;
export default meta;
type Story = StoryObj;

export const Phase: Story = {
  render: function Phase() {
    const t = useT("live");
    const names = useT("detail");
    // C6: what the room shows 60 s before the final phase (F06a D6).
    return (
      <Banner variant="phase">
        {t("phaseBanner", { phase: names("phases.3"), time: "1:00", reset: "0:30" })}
      </Banner>
    );
  },
};

export const Reconnecting: Story = { render: () => <Banner variant="reconnecting" /> };

export const Practice: Story = { render: () => <Banner variant="practice" /> };

import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Banner } from "./Banner";

const meta = { title: "DesignSystem/Banner", parameters: { bare: true } } satisfies Meta;
export default meta;
type Story = StoryObj;

export const Phase: Story = {
  render: function Phase() {
    const t = useT("live");
    return <Banner variant="phase">{t("phaseBanner")}</Banner>;
  },
};

export const Reconnecting: Story = { render: () => <Banner variant="reconnecting" /> };

export const Practice: Story = { render: () => <Banner variant="practice" /> };

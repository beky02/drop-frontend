import type { Meta, StoryObj } from "@storybook/react-vite";
import { BottomNav } from "./BottomNav";

const meta = {
  title: "DesignSystem/BottomNav",
  component: BottomNav,
  // It floats over the page by itself.
  parameters: { bare: true },
  args: { hrefs: { drops: "#drops", wallet: "#wallet", settings: "#settings" } },
} satisfies Meta<typeof BottomNav>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Drops: Story = { args: { current: "drops" } };

export const Wallet: Story = { args: { current: "wallet" } };

export const Settings: Story = { args: { current: "settings" } };

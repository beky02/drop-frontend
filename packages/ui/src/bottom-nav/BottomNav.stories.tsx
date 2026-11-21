import type { Meta, StoryObj } from "@storybook/react-vite";
import { BOTTOM_NAV_SPACE, BottomNav, type NavLinkProps } from "./BottomNav";

/** Stands in for next/link: a real link that doesn't navigate the Storybook frame away. */
function StoryLink({ children, ...props }: NavLinkProps) {
  return (
    <a {...props} onClick={(event) => event.preventDefault()}>
      {children}
    </a>
  );
}

const meta = {
  title: "DesignSystem/BottomNav",
  component: BottomNav,
  // It floats over the page by itself.
  parameters: { bare: true },
  args: { hrefs: { drops: "/", wallet: "/wallet", settings: "/settings" }, Link: StoryLink },
  // A page under it reserves its space, as every screen with the nav must.
  decorators: [
    (Story) => (
      <div className={BOTTOM_NAV_SPACE}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BottomNav>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Drops: Story = { args: { current: "drops" } };

export const Wallet: Story = { args: { current: "wallet" } };

export const Settings: Story = { args: { current: "settings" } };

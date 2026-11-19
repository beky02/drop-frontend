import type { Meta, StoryObj } from "@storybook/react-vite";

// Developer-only story proving Storybook and Tailwind are wired up; F03 replaces it with the components.
const meta = {
  title: "Setup/Tailwind",
} satisfies Meta;

export default meta;

export const Wired: StoryObj = {
  render: () => (
    <p className="m-4 rounded-2xl bg-slate-900 p-4 font-sans text-white">
      Tailwind works in Storybook · ጨረታዎች
    </p>
  ),
};

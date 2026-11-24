import type { Meta, StoryObj } from "@storybook/react-vite";
import { ProductPhoto } from "../product-photo/ProductPhoto";
import { Confetti } from "./Confetti";

const meta = { title: "DesignSystem/Confetti", parameters: { bare: true } } satisfies Meta;
export default meta;
type Story = StoryObj;

/** A stand-in photo, inline so Storybook and the checks need no network (as ProductPhoto's story). */
const PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#E6E9F1"/><rect x="80" y="70" width="240" height="140" rx="8" fill="#1B1A3A"/></svg>',
)}`;

/** D1: the pieces fall once over the won product's photo (none under reduced motion). */
export const Celebrate: Story = {
  render: () => (
    <div className="relative">
      <ProductPhoto imageUrl={PHOTO} />
      <Confetti />
    </div>
  ),
};

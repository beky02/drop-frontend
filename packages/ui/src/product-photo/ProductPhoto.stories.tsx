import type { Meta, StoryObj } from "@storybook/react-vite";
import { ProductPhoto } from "./ProductPhoto";

const meta = { title: "DesignSystem/ProductPhoto", component: ProductPhoto } satisfies Meta<
  typeof ProductPhoto
>;
export default meta;
type Story = StoryObj<typeof meta>;

/** A stand-in photo, inline so Storybook and the checks need no network. */
const PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#E6E9F1"/><rect x="80" y="70" width="240" height="140" rx="8" fill="#1B1A3A"/></svg>',
)}`;

/** A3's image well with the yellow tag. */
export const WithTag: Story = { args: { imageUrl: PHOTO, tag: true } };

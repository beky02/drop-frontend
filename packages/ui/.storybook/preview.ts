import type { Preview } from "@storybook/react-vite";
import "../styles.css";

const preview: Preview = {
  parameters: {
    viewport: { defaultViewport: "mobile1" },
  },
};

export default preview;

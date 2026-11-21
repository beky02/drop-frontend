import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { WinnerRow } from "./WinnerRow";

const meta = { title: "DesignSystem/WinnerRow" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** Stand-in photos, inline so Storybook and the checks need no network. */
const photo = (fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#E6E9F1"/><rect x="16" y="8" width="16" height="32" rx="3" fill="${fill}"/></svg>`,
  )}`;

/** Home's recent winners (PRD S1): handles and products from the Results tab. */
export const Recent: Story = {
  render: function Recent() {
    const t = useT("home");
    return (
      <section className="rounded-card bg-white px-4 py-2">
        <h2 className="pt-2 text-title text-indigo">{t("winnersTitle")}</h2>
        <ul>
          <WinnerRow handle="Selam_42" productName="Galaxy A17" imageUrl={photo("#2C2B57")} />
          <WinnerRow handle="Abel_77" productName='LG 55" TV' imageUrl={photo("#1B1A3A")} />
        </ul>
      </section>
    );
  },
};

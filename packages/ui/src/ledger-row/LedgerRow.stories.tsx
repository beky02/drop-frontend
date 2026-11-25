import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { LedgerRow } from "./LedgerRow";

const meta = { title: "DesignSystem/LedgerRow" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** Wallet history (F1): the API's labels, signed santim — a bid −800, the entry −1000, a top-up +10000. */
export const History: Story = {
  render: function History() {
    const t = useT("wallet");
    return (
      <section className="rounded-card bg-white px-4 py-2">
        <h2 className="pt-2 text-small font-bold text-v1-secondary">{t("todayH")}</h2>
        <ul>
          <LedgerRow
            label={t("bidRow", { n: 4, product: "Galaxy A17" })}
            amountSantim={-800}
            meta="20:41"
          />
          <LedgerRow
            label={t("entryRow", { product: "Galaxy A17" })}
            amountSantim={-1000}
            meta="20:30"
          />
          <LedgerRow label={t("topupRow")} amountSantim={10000} meta="20:12" />
        </ul>
      </section>
    );
  },
};

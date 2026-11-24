import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../button/Button";
import { LimitBar } from "./LimitBar";

const meta = { title: "DesignSystem/LimitBar" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** F5's daily card: ETB 80 of the default ETB 300 (santim from the API), with its Change button. */
export const Daily: Story = {
  render: function Daily() {
    const t = useT("limits");
    return (
      <LimitBar
        title={t("dailyTitle")}
        period="day"
        spentSantim={8000}
        limitSantim={30000}
        action={
          <Button variant="secondary" size="md">
            {t("change")}
          </Button>
        }
      />
    );
  },
};

/** From 80 % of the limit: amber (ETB 246 of ETB 300). */
export const Near: Story = {
  render: function Near() {
    const t = useT("limits");
    return (
      <LimitBar title={t("dailyTitle")} period="day" spentSantim={24600} limitSantim={30000} />
    );
  },
};

/** At the limit: red. */
export const AtLimit: Story = {
  render: function AtLimit() {
    const t = useT("limits");
    return (
      <LimitBar title={t("dailyTitle")} period="day" spentSantim={30000} limitSantim={30000} />
    );
  },
};

/** The monthly card with a pending raise (the caller formats the API's pending value and time). */
export const Pending: Story = {
  render: function Pending() {
    const t = useT("limits");
    return (
      <LimitBar
        title={t("monthlyTitle")}
        period="month"
        spentSantim={125000}
        limitSantim={150000}
        pending={t("pending", { amount: "ETB 2,000", time: "Nov 25, 8:00 PM" })}
      />
    );
  },
};

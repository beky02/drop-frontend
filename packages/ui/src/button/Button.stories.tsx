import { useFormatEtb, useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { CheckIcon } from "../icons";
import { Button } from "./Button";

const meta = { title: "DesignSystem/Button" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** A chargeable action: the price is on the button (CLAUDE.md rule 7). */
function PayButton({ busy = false }: { busy?: boolean }) {
  const t = useT("join");
  const etb = useFormatEtb();
  return <Button busy={busy}>{t("payBtn", { fee: etb(1000) })}</Button>;
}

export const Primary: Story = { render: () => <PayButton /> };

export const Busy: Story = { render: () => <PayButton busy /> };

export const Dark: Story = {
  render: function Dark() {
    const t = useT("join");
    return <Button variant="dark">{t("toWaiting")}</Button>;
  },
};

export const Secondary: Story = {
  render: function Secondary() {
    const t = useT("home");
    return (
      <Button variant="secondary" size="md" icon={<CheckIcon />}>
        {t("joinedBtn")}
      </Button>
    );
  },
};

export const Text: Story = {
  render: function Text() {
    const t = useT("common");
    return (
      <Button variant="text" size="md">
        {t("notNow")}
      </Button>
    );
  },
};

export const Disabled: Story = {
  render: function Disabled() {
    const t = useT("live");
    return <Button disabled>{t("dailyBtn")}</Button>;
  },
};

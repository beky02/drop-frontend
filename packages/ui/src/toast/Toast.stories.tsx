import { useFormatEtb, useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Toast, ToastSlot } from "./Toast";

const meta = { title: "DesignSystem/Toast" } satisfies Meta;
export default meta;
type Story = StoryObj;

export const Info: Story = {
  render: function Info() {
    const t = useT("live");
    return (
      <ToastSlot>
        <Toast tone="info" title={t("toastTitle")} body={t("toastBody", { seconds: "0.4" })} />
      </ToastSlot>
    );
  },
};

export const Success: Story = {
  render: function Success() {
    const t = useT("live");
    const etb = useFormatEtb();
    return (
      <ToastSlot>
        <Toast
          tone="success"
          title={t("placedTitle", { n: 5 })}
          body={t("placedBody", { fee: etb(1000) })}
        />
      </ToastSlot>
    );
  },
};

import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Switch } from "./Switch";

const meta = { title: "DesignSystem/Switch" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** In a screen the value comes back from the server; here a tap is answered at once. */
function Reminders({ initial, busy = false }: { initial: boolean; busy?: boolean }) {
  const t = useT("settings");
  const [checked, setChecked] = useState(initial);
  return (
    <div className="rounded-card bg-white px-4">
      <Switch
        label={t("alerts")}
        description={t("alertsSub")}
        checked={checked}
        onChange={setChecked}
        busy={busy}
      />
    </div>
  );
}

export const Off: Story = { render: () => <Reminders initial={false} /> };

export const On: Story = { render: () => <Reminders initial /> };

export const Saving: Story = { render: () => <Reminders initial={false} busy /> };

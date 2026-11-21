import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Checkbox } from "./Checkbox";

const meta = { title: "DesignSystem/Checkbox" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** A1's 18+ confirmation; in the screen the value is the form's, here a tap is answered at once. */
function Adult({ initial, disabled = false }: { initial: boolean; disabled?: boolean }) {
  const t = useT("welcome");
  const [checked, setChecked] = useState(initial);
  return (
    <div className="rounded-card bg-white px-4">
      <Checkbox label={t("adult")} checked={checked} onChange={setChecked} disabled={disabled} />
    </div>
  );
}

export const Unchecked: Story = { render: () => <Adult initial={false} /> };

export const Checked: Story = { render: () => <Adult initial /> };

/** Locked while the consent it belongs to is sending. */
export const Disabled: Story = { render: () => <Adult initial disabled /> };

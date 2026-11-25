import { useFormatEtb, useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Button } from "../button/Button";
import { Sheet, SheetRows } from "./Sheet";

const meta = { title: "DesignSystem/Sheet", parameters: { bare: true } } satisfies Meta;
export default meta;
type Story = StoryObj;

/** Sample santim amounts: entry ETB 10, balance ETB 85, max ETB 168 (the API sends these in a screen). */
const ENTRY = 1000;
const BALANCE = 8500;
const MAX = 16800;

/** A4 "Pay entry" as an example of the summary card: open at first, reopened from the page's button. */
function PayEntry({ busy = false }: { busy?: boolean }) {
  const t = useT();
  const etb = useFormatEtb();
  const [open, setOpen] = useState(true);
  const fee = etb(ENTRY);
  return (
    <div className="flex min-h-dvh flex-col justify-end p-4">
      <Button data-testid="sheet-opener" onClick={() => setOpen(true)}>
        {t("detail.cta", { fee })}
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("join.payTitle")}
        primary={{ label: t("join.payBtn", { fee }), onClick: () => {}, busy }}
        secondary={{ label: t("common.notNow"), onClick: () => setOpen(false) }}
      >
        <SheetRows
          rows={[
            { label: t("join.entry"), value: fee },
            { label: t("join.from"), value: `${etb(BALANCE)} → ${etb(BALANCE - ENTRY)}` },
            // The row the user decides on is `strong` (C1's "Most this drop can cost").
            { label: t("live.sheetMax"), value: etb(MAX), tone: "strong" },
          ]}
        />
        <p className="mt-3 text-small text-v1-secondary">
          {t("join.note", { fee, max: etb(MAX) })}
        </p>
      </Sheet>
    </div>
  );
}

export const Summary: Story = { render: () => <PayEntry /> };

export const Busy: Story = { render: () => <PayEntry busy /> };

import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { States } from "./States";

const meta = { title: "DesignSystem/States" } satisfies Meta;
export default meta;
type Story = StoryObj;

const noop = () => {};
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** A break ending `ms` from when the story opens (fixed for the story's life, so the countdown runs). */
function OnBreak({
  ms,
  clock = true,
  excluded = false,
}: {
  ms: number | null;
  clock?: boolean;
  excluded?: boolean;
}) {
  const [until] = useState(() => (ms === null ? null : new Date(Date.now() + ms).toISOString()));
  return (
    <States
      state="onBreak"
      breakUntil={until}
      serverOffsetMs={clock ? 0 : null}
      excluded={excluded}
      onLimits={noop}
    />
  );
}

/** G4 is a sheet over the page: ETB 100 (10000 santim) that telebirr didn't confirm. */
function PaymentFailed({
  retryBusy = false,
  noRetry = false,
}: {
  retryBusy?: boolean;
  noRetry?: boolean;
}) {
  const [open, setOpen] = useState(true);
  return (
    <States
      state="paymentFailed"
      open={open}
      onClose={() => setOpen(false)}
      amountSantim={10000}
      onRetry={noRetry ? undefined : noop}
      retryBusy={retryBusy}
      onChangeAmount={noop}
    />
  );
}

export const G1Loading: Story = { render: () => <States state="loading" /> };

export const G1Slow: Story = { render: () => <States state="loading" count={1} slow /> };

export const G2Empty: Story = {
  render: () => <States state="empty" onAlerts={noop} onPractice={noop} />,
};

/** G2 once drop alerts are on (F04a): no alerts button, a body that doesn't ask for them, the status line in its place. */
export const G2AlertsOn: Story = {
  render: function G2AlertsOn() {
    const t = useT("home");
    return <States state="empty" note={t("alertsOn")} onPractice={noop} />;
  },
};

export const G3Offline: Story = { render: () => <States state="offline" onRetry={noop} /> };

export const G4PaymentFailed: Story = {
  parameters: { bare: true },
  render: () => <PaymentFailed />,
};

export const G4Retrying: Story = {
  parameters: { bare: true },
  render: () => <PaymentFailed retryBusy />,
};

/** The live room's final phase (F06c review M1): no priced retry, only "Change amount". */
export const G4NoRetry: Story = {
  parameters: { bare: true },
  render: () => <PaymentFailed noRetry />,
};

export const G5JoinClosed: Story = {
  render: () => <States state="joinClosed" onWatch={noop} onUpcoming={noop} />,
};

/** The last day of a 24 h break. */
export const G6OnBreak: Story = { render: () => <OnBreak ms={5 * HOUR + 14 * 60_000} /> };

/** A 7-day break, just started. */
export const G6OnBreakDays: Story = { render: () => <OnBreak ms={7 * DAY - 1_000} /> };

/** Without a server clock (every screen but the live room, F10a D2): the end as a date and time in Addis. */
export const G6OnBreakDate: Story = { render: () => <OnBreak ms={7 * DAY} clock={false} /> };

/** `EXCLUDED`: a pause set by DROP's operations, with its end (`/me.excludedUntil`). */
export const G6Excluded: Story = {
  render: () => <OnBreak ms={30 * DAY} clock={false} excluded />,
};

/** `EXCLUDED` without an end time: no end line. */
export const G6ExcludedNoEnd: Story = { render: () => <OnBreak ms={null} excluded /> };

/** The user's own masked number (rule 9: never a full one here). */
export const G7Unreachable: Story = {
  render: () => (
    <States
      state="unreachable"
      phoneMasked="+251 9•• ••• •42"
      onCallAgain={noop}
      onChangePhone={noop}
    />
  ),
};

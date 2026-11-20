import { formatCountdown } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";

const meta = { title: "DesignSystem/Tokens" } satisfies Meta;
export default meta;
type Story = StoryObj;

// The design-spec §2 board: every token from tokens.css, the type scale (in the current language), radii and
// elevation. Token names are developer identifiers, not copy.
const COLOURS = [
  "indigo",
  "indigo-2",
  "mint",
  "mint-busy",
  "link",
  "paper",
  "surface",
  "line",
  "text-2",
  "text-3",
  "tag",
  "phase-1",
  "phase-2",
  "phase-3",
  "phase-4",
  "final-bg",
  "leading",
  "leading-bg",
  "outbid",
  "outbid-bg",
  "offline",
  "danger-bg",
  "practice-bg",
  "toast",
  "white",
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-small font-bold text-text-2" lang="en" translate="no">
        {title}
      </h2>
      {children}
    </section>
  );
}

function TokenBoard() {
  const t = useT();
  return (
    <div>
      <Section title="Colours">
        <ul className="grid grid-cols-3 gap-2">
          {COLOURS.map((name) => (
            <li key={name} className="text-micro text-text-3" lang="en" translate="no">
              <span
                className="mb-1 block h-10 rounded-chip border border-line"
                style={{ background: `var(--c-${name})` }}
              />
              {name}
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Type">
        <p className="text-display">{t("live.roomTitle")}</p>
        <p className="text-title">{t("join.payTitle")}</p>
        <p className="text-body">{t("states.offBody")}</p>
        <p className="text-small text-text-2">{t("live.hintLoading")}</p>
        <p className="text-micro text-text-2">{t("live.ago", { n: 6 })}</p>
        <p className="text-clock tabular-nums">{formatCountdown(52_000)}</p>
      </Section>
      <Section title="Radii · elevation">
        <div className="flex flex-wrap gap-3">
          <span className="size-14 rounded-chip bg-white shadow-toast" />
          <span className="size-14 rounded-btn bg-mint" />
          <span className="size-14 rounded-card bg-white shadow-sheet" />
          <span className="h-14 w-20 rounded-t-sheet bg-indigo" />
        </div>
      </Section>
    </div>
  );
}

export const Board: Story = { render: () => <TokenBoard /> };

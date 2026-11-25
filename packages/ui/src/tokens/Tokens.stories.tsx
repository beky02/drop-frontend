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
      <h2 className="mb-2 text-small font-bold text-v1-secondary" lang="en" translate="no">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A developer caption (token names aren't copy) above a sample. */
function Sample({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="mb-3">
      <p className="text-micro text-v1-secondary" lang="en" translate="no">
        {name}
      </p>
      {children}
    </div>
  );
}

function Swatch({ name, className }: { name: string; className: string }) {
  return (
    <figure className="w-20">
      <span className={`block ${className}`} />
      <figcaption className="mt-1 text-micro text-v1-body" lang="en" translate="no">
        {name}
      </figcaption>
    </figure>
  );
}

function TokenBoard() {
  const t = useT();
  return (
    <div>
      <Section title="Colours">
        <ul className="grid grid-cols-3 gap-2">
          {COLOURS.map((name) => (
            <li key={name} className="text-micro text-v1-body" lang="en" translate="no">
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
        <Sample name="text-display · 26/34/700">
          <p className="text-display">{t("live.roomTitle")}</p>
        </Sample>
        <Sample name="text-title · 18/24/700">
          <p className="text-title">{t("join.payTitle")}</p>
        </Sample>
        <Sample name="text-body · 15/24">
          <p className="text-body">{t("states.offBody")}</p>
        </Sample>
        <Sample name="text-small · 13/18, am 13/20">
          <p className="text-small text-v1-secondary">{t("live.hintLoading")}</p>
        </Sample>
        <Sample name="text-micro · 12/16, am 13/20">
          <p className="text-micro text-v1-secondary">{t("live.ago", { n: 6 })}</p>
        </Sample>
        <Sample name="text-clock + tabular-nums · 56/800">
          <p className="text-clock tabular-nums">{formatCountdown(52_000)}</p>
        </Sample>
      </Section>
      <Section title="Radii · elevation">
        <div className="flex flex-wrap gap-3">
          <Swatch
            name="chip 12 · shadow-toast"
            className="size-14 rounded-chip bg-white shadow-toast"
          />
          <Swatch name="btn 16" className="size-14 rounded-btn bg-mint" />
          <Swatch
            name="card 20 · shadow-v1-sheet"
            className="size-14 rounded-card bg-white shadow-v1-sheet"
          />
          <Swatch name="sheet 24 (top)" className="h-14 w-20 rounded-t-sheet bg-indigo" />
        </div>
      </Section>
    </div>
  );
}

export const Board: Story = { render: () => <TokenBoard /> };

"use client";

import type { Schemas } from "@drop/api";
import { formatCountdown } from "@drop/core-ts";
import { useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import { FeeTable, PhaseBadge, ProductPhoto, noBreak } from "@drop/ui";
import { useId, type ReactNode } from "react";

/** PhaseBadge names the four phases by position (PRD §4.3): Warm-up, Heating, Hot, Final. */
const NAMED_PHASES = 4;

function Section({ title, children }: { title: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-6">
      <h2 id={id} className="text-title text-indigo">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Stat({
  label,
  value,
  wide = false,
}: {
  label: ReactNode;
  value: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={`min-w-0 rounded-card bg-white px-3 py-2 ${wide ? "flex-[1.8]" : "flex-1"}`}>
      {/* Two lines' room for the label (Amharic wraps), so the three values start on one line (review D6). */}
      <dt className="min-h-10 text-small text-v1-secondary">{label}</dt>
      <dd className="text-body font-bold text-indigo tabular-nums">{value}</dd>
    </div>
  );
}

/**
 * A3's body (design-spec §4; plan gate G1: the design's facts only): the photo with the tag, the product name (the
 * page's h1), the store line, three stats (entry · joined · each bid), the specs, the fee table, the phases and the six
 * rules. Every number is the API's: the fee, the ladder and its total, the phases' resets. At an entry fee of 0 the
 * entry stat and the table's entry row are left out and rule 1 says joining is free (§8.5).
 */
export function DetailContent({ drop }: { drop: Schemas["DropDetail"] }) {
  const t = useT();
  const format = useFormatEtb();
  // Amounts in wrapping text never split from their "ETB" (design-match D2).
  const etb = (santim: number) => noBreak(format(santim));
  const num = useFormatNumber();
  const fee = drop.entryFeeSantim;
  const free = fee === 0;
  const ladder = drop.ladderSantim;
  const first = ladder[0]!;
  const last = ladder[ladder.length - 1]!;
  const range = first === last ? etb(first) : t("join.range", { from: etb(first), to: etb(last) });
  const specs = Object.entries(drop.product.specs ?? {});
  const store = drop.product.retailerReference;
  const phases = drop.phases;
  const firstReset = phases[0]?.resetS;
  const lastReset = phases[phases.length - 1]?.resetS;

  return (
    <>
      <ProductPhoto imageUrl={drop.product.image} tag />
      <h1 className="mt-4 text-display break-words text-indigo">{drop.product.name}</h1>
      {store ? (
        <p className="mt-1 text-small text-v1-secondary">{t("detail.store", { store })}</p>
      ) : null}

      <dl className="mt-4 flex gap-2">
        {free ? null : <Stat label={t("detail.entryLabel")} value={etb(fee)} />}
        <Stat label={t("detail.joinedLabel")} value={num(drop.registeredCount)} />
        <Stat label={t("detail.bidsLabel")} value={range} wide />
      </dl>

      {specs.length > 0 ? (
        <Section title={t("detail.specsTitle")}>
          <dl className="rounded-card bg-white px-4 py-1">
            {specs.map(([label, value]) => (
              <div
                key={label}
                className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-0"
              >
                <dt className="text-body text-v1-secondary">{label}</dt>
                <dd className="text-right text-body font-bold text-v1-body">{value}</dd>
              </div>
            ))}
          </dl>
        </Section>
      ) : null}

      <div className="mt-6">
        <FeeTable
          entryFeeSantim={fee}
          ladderSantim={ladder}
          maxSpendSantim={drop.maxSpendSantim}
          headingLevel={2}
        />
      </div>

      {phases.length > 0 ? (
        <Section title={t("detail.phaseTitle")}>
          <ul role="list" className="flex flex-wrap gap-2">
            {phases.slice(0, NAMED_PHASES).map((phase, index) => (
              <li key={phase.fromS}>
                <PhaseBadge phaseIndex={index} resetS={phase.resetS} />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section title={t("detail.howTitle")}>
        <ol className="flex list-decimal flex-col gap-2 rounded-card bg-white py-3 pr-4 pl-9 text-body text-v1-body">
          <li>{free ? t("detail.rulesFree") : t("detail.rules.0", { fee: etb(fee) })}</li>
          <li>{t("detail.rules.1")}</li>
          <li>{t("detail.rules.2")}</li>
          <li>{t("detail.rules.3")}</li>
          {firstReset !== undefined && lastReset !== undefined ? (
            <li>
              {t("detail.rules.4", {
                first: formatCountdown(firstReset * 1000),
                last: formatCountdown(lastReset * 1000),
              })}
            </li>
          ) : null}
          <li>{t("detail.rules.5")}</li>
        </ol>
      </Section>
    </>
  );
}

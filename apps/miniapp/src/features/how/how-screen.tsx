"use client";

import { useT } from "@drop/i18n";
import { SettingsRow, type RowLinkProps } from "@drop/ui";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { BackHeader } from "../../components/back-header";

/** The sections and their numbered lines (`how.<section>.0–n`), in reading order. */
const SECTIONS = [
  { title: "beforeTitle", lines: ["before.0", "before.1", "before.2"] },
  {
    title: "biddingTitle",
    lines: ["bidding.0", "bidding.1", "bidding.2", "bidding.3", "bidding.4", "bidding.5"],
  },
  { title: "clockTitle", lines: ["clock.0", "clock.1", "clock.2"] },
  { title: "zeroTitle", lines: ["zero.0", "zero.1", "zero.2"] },
  { title: "cancelTitle", lines: ["cancel.0"] },
] as const;

/** No prefetch: on 3G a route's payload would compete with the page's own (CLAUDE.md rule 10). */
function AppLink({ href, ...props }: RowLinkProps) {
  return <Link href={href} prefetch={false} {...props} />;
}

/**
 * F3 How it works (design-spec §4, PRD §4.1; F10b plan D4): the rules in plain words, read without a session. No
 * amount, fee or phase time: they belong to each drop and come from the API on its own page (design-spec §8.5).
 */
export function HowScreen() {
  const t = useT("how");
  const moreId = useId();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-paper px-4 pb-6">
      <BackHeader back="/settings/">{t("title")}</BackHeader>
      <p className="text-body text-text-3">{t("intro")}</p>
      {SECTIONS.map((section) => (
        <Section key={section.title} title={t(section.title)}>
          {/* role="list": Safari drops a list's role when list-style is none. */}
          <ul role="list" className="mt-2 flex flex-col gap-2">
            {section.lines.map((line) => (
              <li key={line} className="flex items-start gap-3 text-body text-text-3">
                <span
                  aria-hidden="true"
                  className="mt-2.5 size-1.5 shrink-0 rounded-full bg-indigo"
                />
                <span>{t(line)}</span>
              </li>
            ))}
          </ul>
        </Section>
      ))}
      <section aria-labelledby={moreId}>
        <h2 id={moreId} className="px-1 text-small font-bold text-text-2">
          {t("moreTitle")}
        </h2>
        <ul role="list" className="mt-2 rounded-card bg-white px-4">
          <SettingsRow
            href="/settings/fairness/"
            label={t("fairLink")}
            description={t("fairLinkSub")}
            Link={AppLink}
          />
          <SettingsRow
            href="/settings/limits/"
            label={t("limitsLink")}
            description={t("limitsLinkSub")}
            Link={AppLink}
          />
        </ul>
      </section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-card bg-white p-4">
      <h2 id={id} className="text-title text-indigo">
        {title}
      </h2>
      {children}
    </section>
  );
}

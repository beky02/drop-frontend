"use client";

import { dropsQuery, toProblem, type ApiClient, type Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { SettingsRow, States, type RowLinkProps } from "@drop/ui";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Suspense, useId, type ReactNode } from "react";
import { BackHeader } from "../../components/back-header";
import { GenericError } from "../../components/generic-error";
import { api as appApi } from "../../lib/api";
import { dropHref } from "../../lib/links";

export interface FairnessDeps {
  api?: ApiClient;
}
type Deps = Required<FairnessDeps>;

/**
 * `/settings/fairness` (F4; F10b plan): the pledge, how the winner is decided, how the log is kept and the recent drops,
 * each opening its bid log (G5, `/drop/bids?code=`: F31a took the per-drop log from here; its CSV, terms and day-hash
 * links wait for F34's fairness page). Public reads only, without a token, so it needs no session.
 */
export function FairnessRoute({ api = appApi }: FairnessDeps) {
  const deps: Deps = { api };
  return (
    <Suspense
      fallback={
        <Shell back="/me/">
          <States state="loading" count={1} />
        </Shell>
      }
    >
      <Shell back="/me/">
        <General api={deps.api} />
      </Shell>
    </Suspense>
  );
}

function Shell({ back, children }: { back: `/${string}`; children: ReactNode }) {
  const t = useT("fairness");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-paper px-4 pb-6">
      <BackHeader back={back}>{t("title")}</BackHeader>
      {children}
    </main>
  );
}

/** The general page's three explained sections (`fairness.<section>.0–n`). */
const SECTIONS = [
  { title: "pledgeTitle", lines: ["pledge.0", "pledge.1", "pledge.2"] },
  { title: "winnerTitle", lines: ["winner.0", "winner.1"] },
  { title: "logTitle", lines: ["log.0", "log.1", "log.2"] },
] as const;

function General({ api }: { api: ApiClient }) {
  const t = useT("fairness");
  return (
    <>
      <p className="text-body text-v1-body">{t("intro")}</p>
      {SECTIONS.map((section) => (
        <TextSection key={section.title} title={t(section.title)}>
          <ul role="list" className="mt-2 flex flex-col gap-2">
            {section.lines.map((line) => (
              <li key={line} className="flex items-start gap-3 text-body text-v1-body">
                <span
                  aria-hidden="true"
                  className="mt-2.5 size-1.5 shrink-0 rounded-full bg-indigo"
                />
                <span>{t(line)}</span>
              </li>
            ))}
          </ul>
        </TextSection>
      ))}
      <RecentDrops api={api} />
    </>
  );
}

function TextSection({ title, children }: { title: string; children: ReactNode }) {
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

/** No prefetch: on 3G a route's payload would compete with the page's own (CLAUDE.md rule 10). */
function AppLink({ href, ...props }: RowLinkProps) {
  return <Link href={href} prefetch={false} {...props} />;
}

/**
 * The bid logs and winners without a drop (plan D8): the first page of Home's Results tab, newest first, each opening
 * its log. A row's id must be a drop id to be linked.
 */
function RecentDrops({ api }: { api: ApiClient }) {
  const t = useT("fairness");
  const titleId = useId();
  const results = useQuery(dropsQuery(api, "results", false));
  const retry = () => void results.refetch();

  let body: ReactNode;
  if (results.isPending) {
    body = <States state="loading" count={1} />;
  } else if (results.data) {
    const items = results.data.items.filter((drop) => dropHref("/drop/bids", drop) !== null);
    body =
      items.length === 0 ? (
        <p className="rounded-card bg-white p-4 text-body text-v1-secondary">{t("recentEmpty")}</p>
      ) : (
        <ul role="list" className="mt-2 rounded-card bg-white px-4">
          {items.map((drop) => (
            <SettingsRow
              key={drop.id}
              href={dropHref("/drop/bids", drop) as `/${string}`}
              label={drop.product.name}
              description={<Outcome drop={drop} />}
              Link={AppLink}
            />
          ))}
        </ul>
      );
  } else {
    body =
      toProblem(results.error).code === "NETWORK" ? (
        <States state="offline" onRetry={retry} retryBusy={results.isFetching} />
      ) : (
        <GenericError onRetry={retry} busy={results.isFetching} />
      );
  }

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="px-1 text-small font-bold text-v1-secondary">
        {t("recentTitle")}
      </h2>
      {body}
    </section>
  );
}

/** A recent drop's line: its winner, or what became of it. */
function Outcome({ drop }: { drop: Schemas["DropSummary"] }) {
  const t = useT("fairness");
  if (drop.winnerHandle) return t("recentWinner", { handle: drop.winnerHandle });
  switch (drop.status) {
    case "NO_WINNER":
      return t("recentNoWinner");
    case "CANCELLED":
      return t("recentCancelled");
    case "POSTPONED":
      return t("recentPostponed");
    default:
      return t("recentEnded");
  }
}

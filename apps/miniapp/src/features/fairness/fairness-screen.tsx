"use client";

// I2 Fairness (`/fairness`; the F4Fairness board on the V2 kit; F34b): the pledge, how the winner is decided, every bid
// on record (→ Winners, where each drop opens its bid log), and, for experts, the daily verification code. A day's
// code is published once the day is over in Addis (from 00:05 the next day, contract), so the page reads the latest day
// that can be out, yesterday, and names it (the owner, 29 Nov 2026): found, not out yet, or failed. Public reads only.
import { dailyRootQuery, type ApiClient } from "@drop/api";
import { toEthiopian } from "@drop/core-ts";
import { useFormatDate, useLocale, useT } from "@drop/i18n";
import { useNow } from "@drop/ui";
import { BackBar, Button, Skeleton } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { api as appApi } from "../../lib/api";
import { ShellLink } from "../../shell/shell-link";
import { addisDay } from "./fairness-view";

export interface FairnessDeps {
  api?: ApiClient;
}

const DAY_MS = 86_400_000;

export function FairnessScreen({ api = appApi }: FairnessDeps) {
  const t = useT("fairness");
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <BackBar title={t("title")} backTo="/me/" Link={ShellLink} />
      <main className="flex flex-col gap-s-7 px-page-x pt-s-2 pb-s-8">
        <section className="flex gap-s-5 rounded-v2-card bg-green-tint p-s-6">
          <ShieldIcon />
          <div className="min-w-0">
            <p className="text-v2-body font-bold text-text">{t("pledge")}</p>
            <p className="text-body-s text-text-2">{t("pledgeBody")}</p>
          </div>
        </section>
        <section aria-labelledby="fairness-how">
          <h2 id="fairness-how" className="mb-s-3 text-v2-body font-bold text-text">
            {t("howTitle")}
          </h2>
          <ol className="flex flex-col gap-s-3">
            {(["0", "1", "2"] as const).map((n, i) => (
              <li key={n} className="flex gap-s-4 text-body-s text-text-2">
                <b className="w-4 shrink-0 text-text tabular-nums">{i + 1}</b>
                <span>{t(`how.${n}`)}</span>
              </li>
            ))}
          </ol>
        </section>
        <section aria-labelledby="fairness-log">
          <h2 id="fairness-log" className="mb-s-2 text-v2-body font-bold text-text">
            {t("logTitle")}
          </h2>
          <p className="text-body-s text-text-2">{t("logBody")}</p>
          <ShellLink
            href="/winners/"
            className="mt-s-2 flex min-h-12 items-center text-body-s font-bold text-link focus-ring"
          >
            {t("seeRecent")} ›
          </ShellLink>
          <DailyCode api={api} />
        </section>
      </main>
    </div>
  );
}

/** "For experts": opens onto the latest day's root (read only once opened). */
function DailyCode({ api }: { api: ApiClient }) {
  const t = useT("fairness");
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="mt-s-2 border-t border-line-soft">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-12 w-full items-center justify-between gap-s-4 text-left text-body-s font-bold text-text focus-ring"
      >
        <span>{t("experts")}</span>
        <svg
          aria-hidden="true"
          width={16}
          height={16}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 ${open ? "rotate-180" : ""}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <div id={id} hidden={!open}>
        {open ? <Latest api={api} /> : null}
      </div>
    </div>
  );
}

function Latest({ api }: { api: ApiClient }) {
  const t = useT("fairness");
  const common = useT("common");
  const now = useNow(60_000);
  // The latest Addis day that can be published: yesterday (the server's own clock offset is not needed for a day).
  const day = now === null ? null : addisDay(new Date(now - DAY_MS).toISOString());
  const root = useQuery({ ...dailyRootQuery(api, day ?? ""), enabled: day !== null });
  const dated = useAddisDate();
  if (day === null || root.isPending) {
    return (
      <div aria-busy="true" className="pb-s-4">
        <Skeleton variant="row" />
      </div>
    );
  }
  if (root.isError) {
    return (
      <div className="flex flex-col items-start gap-s-3 pb-s-4">
        <p role="alert" className="text-body-s text-red-text">
          {t("dayFailed")}
        </p>
        <Button variant="quiet" onClick={() => void root.refetch()} loading={root.isFetching}>
          {common("tryAgain")}
        </Button>
      </div>
    );
  }
  if (root.data === null)
    return <p className="pb-s-4 text-body-s text-text-2">{t("dayPending")}</p>;
  return (
    <div className="mb-s-4 flex flex-col gap-s-2 rounded-v2-card bg-paper p-s-5">
      <p className="text-caption font-bold text-text">{t("dayTitle", { date: dated(day) })}</p>
      <code className="text-caption break-words text-text tabular-nums">
        {root.data.rootHash.match(/.{1,8}/g)!.join(" ")}
      </code>
      <p className="text-caption text-text-2">{t("codeNote")}</p>
    </div>
  );
}

/** An Addis `YYYY-MM-DD` as "28 Nov" in en, the Ethiopian month and day in am (as H2's days, F34a). */
function useAddisDate() {
  const common = useT("common");
  const locale = useLocale();
  const formatDate = useFormatDate();
  return (key: string) => {
    // Noon in Addis: the same calendar day whatever the formatter's zone.
    const noon = `${key}T09:00:00.000Z`;
    if (locale !== "am") return formatDate(noon, "day");
    const [year, month, day] = key.split("-").map(Number) as [number, number, number];
    const eth = toEthiopian({ year, month, day });
    return `${common(`ethMonth.${eth.month}` as "ethMonth.1")} ${eth.day}`;
  };
}

function ShieldIcon() {
  return (
    <svg
      aria-hidden="true"
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 text-green-text"
    >
      <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </svg>
  );
}

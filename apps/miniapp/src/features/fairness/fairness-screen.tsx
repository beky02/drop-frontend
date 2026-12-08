"use client";

// I2 Fairness (`/fairness`; the F4Fairness board on the V2 kit; F34b): the pledge, how the winner is decided, every bid
// on record (→ Winners, where each drop opens its bid log), and, for experts, the daily verification code. A day's
// code is published once the day is over in Addis (from 00:05 the next day, contract), so the page reads the latest day
// that can be out, yesterday, and names it (the owner, 29 Nov 2026): found, not out yet, or failed. Public reads only.
// From 1024 px the desktop page (F99, desktop-fairness.tsx) takes its place; below, this page is unchanged.
import { dailyRootQuery, type ApiClient } from "@drop/api";
import { useT } from "@drop/i18n";
import { useNow } from "@drop/ui";
import { BackBar, Button, Skeleton } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { addisDay, useAddisDate } from "../../lib/addis-date";
import { api as appApi } from "../../lib/api";
import { ShellLink } from "../../shell/shell-link";
import { BackLink } from "../../lib/back";
import { InfoSwitch } from "../info-desktop/info-switch";
import { LazyDesktopFairness } from "./desktop-fairness-lazy";

export interface FairnessDeps {
  api?: ApiClient;
}

const DAY_MS = 86_400_000;

export function FairnessScreen({ api = appApi }: FairnessDeps) {
  return (
    <InfoSwitch
      phone={(hidden) => <FairnessPhone api={api} hidden={hidden} />}
      desktop={<LazyDesktopFairness api={api} />}
    />
  );
}

/** The phone page (I2, F34b), unchanged by F99; `hidden` from 1024 px, where the desktop page shows. */
function FairnessPhone({ api, hidden }: { api: ApiClient; hidden: boolean }) {
  const t = useT("fairness");
  return (
    // The board: a paper page with three white cards (the pledge, the steps, the log with "For experts").
    <div className={`flex min-h-dvh flex-col bg-paper ${hidden ? "lg:hidden" : ""}`}>
      <BackBar title={t("title")} backTo="/me/" Link={BackLink} />
      <main className="flex flex-col gap-s-4 px-page-x pt-s-1 pb-s-7">
        <section className="flex items-start gap-s-5 rounded-v2-card bg-white px-s-7 py-s-6">
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-box bg-green-tint"
          >
            <ShieldIcon />
          </span>
          <div className="min-w-0">
            <p className="text-v2-body font-bold text-text">{t("pledge")}</p>
            <p className="text-body-s text-text-2">{t("pledgeBody")}</p>
          </div>
        </section>
        <section
          aria-labelledby="fairness-how"
          className="flex flex-col gap-s-4 rounded-v2-card bg-white px-s-7 py-s-5"
        >
          <h2 id="fairness-how" className="text-body-s font-bold text-text">
            {t("howTitle")}
          </h2>
          <ol className="flex flex-col gap-s-4">
            {(["0", "1", "2"] as const).map((n, i) => (
              <li key={n} className="flex gap-s-4 text-body-s text-text">
                <b
                  aria-hidden="true"
                  className="flex size-5.5 shrink-0 items-center justify-center rounded-pill bg-line-soft text-caption tabular-nums"
                >
                  {i + 1}
                </b>
                <span>{t(`how.${n}`)}</span>
              </li>
            ))}
          </ol>
        </section>
        <section
          aria-labelledby="fairness-log"
          className="flex flex-col gap-s-2 rounded-v2-card bg-white px-s-7 py-s-5 inset-shadow-ring-1"
        >
          <h2 id="fairness-log" className="text-body-s font-bold text-text">
            {t("logTitle")}
          </h2>
          <p className="text-body-s text-text-2">{t("logBody")}</p>
          <ShellLink
            href="/winners/"
            className="flex min-h-12 items-center text-caption font-bold text-link focus-ring"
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
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-12 w-full items-center justify-between gap-s-4 text-left text-caption font-bold text-text-3 focus-ring"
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
  // The latest Addis day that can be published: yesterday (a day's date needs no server offset).
  const day = now === null ? null : addisDay(new Date(now - DAY_MS).toISOString());
  const root = useQuery({ ...dailyRootQuery(api, day ?? ""), enabled: day !== null });
  const dated = useAddisDate();
  if (day === null || root.isPending) {
    return (
      <div aria-busy="true" className="pb-s-2">
        <Skeleton variant="row" />
      </div>
    );
  }
  // Every state names the day it speaks of, so "that day's" points somewhere (design-match D3).
  const title = (
    <p className="text-caption font-bold text-text">{t("dayTitle", { date: dated(day) })}</p>
  );
  if (root.isError) {
    return (
      <div className="flex flex-col items-start gap-s-2 pb-s-2">
        {title}
        <p role="alert" className="text-caption text-red-text">
          {t("dayFailed")}
        </p>
        <Button variant="quiet" onClick={() => void root.refetch()} loading={root.isFetching}>
          {common("tryAgain")}
        </Button>
      </div>
    );
  }
  if (root.data === null) {
    return (
      <div className="flex flex-col gap-s-2 pb-s-2">
        {title}
        <p className="text-caption text-text-3">{t("dayPending")}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-s-2 pb-s-2">
      {title}
      <code className="rounded-md bg-paper px-s-4 py-s-3 text-caption break-words text-text tabular-nums">
        {root.data.rootHash.match(/.{1,8}/g)!.join(" ")}
      </code>
      <p className="text-caption text-text-3">{t("codeNote")}</p>
    </div>
  );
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

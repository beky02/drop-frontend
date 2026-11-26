"use client";

import { meQuery, toProblem, type ApiClient, type Schemas } from "@drop/api";
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { Button, ChevronLeftIcon, LimitBar, States, noBreak } from "@drop/ui";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useId, useRef, useState, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { BreakSheet } from "./break-sheet";
import { FIELDS, type LimitKind } from "./limit-input";
import { LimitSheet } from "./limit-sheet";
import { useSetLimit, useTakeBreak, type BreakDuration } from "./use-limits";

export interface LimitsDeps {
  api?: ApiClient;
  session?: Session;
}

const BREAKS = [
  { duration: "24h", label: "break24h" },
  { duration: "7d", label: "break7d" },
  { duration: "30d", label: "break30d" },
] as const;

/**
 * F5 My limits (design-spec §4, PRD S7 and §7.2; F10a plan): today's and this month's spend against the limits, each
 * changed from its sheet (lower now, raise after 24 h); a 24 h / 7 d / 30 d break and the 6-month self-exclusion, each
 * from its confirm sheet; and G6 at the top while a break or an exclusion runs, with its end as a date (no server clock
 * here, D2). Every value is `/me` as the server sent it, read again after each write.
 */
export function LimitsScreen({ api = appApi, session = appSession }: LimitsDeps) {
  const t = useT();
  const { settled, signedIn } = useSettledSession(session);
  const me = useQuery({ ...meQuery(api), enabled: signedIn });

  let body: ReactNode;
  if (!settled || (signedIn && me.isPending)) {
    body = <States state="loading" count={1} />;
  } else if (!signedIn) {
    body = (
      <p className="rounded-card bg-white p-4 text-body text-v1-secondary">
        {t("limits.signedOut")}
      </p>
    );
  } else if (me.data) {
    // The data first: a failed re-read (after a write, on focus) keeps the page, its open sheet and the key a lost
    // answer kept (review Q1); only a page that never read /me shows G3.
    body = <Limits me={me.data} api={api} session={session} />;
  } else {
    const retry = () => void me.refetch();
    body =
      toProblem(me.error).code === "NETWORK" ? (
        <States state="offline" onRetry={retry} retryBusy={me.isFetching} />
      ) : (
        <GenericError onRetry={retry} busy={me.isFetching} />
      );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-paper px-4 pb-6">
      <header className="grid min-h-14 grid-cols-[3rem_minmax(0,1fr)_3rem] items-center gap-2">
        <Link
          href="/settings/"
          prefetch={false}
          aria-label={t("common.back")}
          className="-ml-3 flex size-12 items-center justify-center rounded-full text-indigo focus-visible:outline-2 focus-visible:outline-indigo"
        >
          <ChevronLeftIcon className="size-6" />
        </Link>
        <h1 className="text-center text-title text-indigo">{t("limits.title")}</h1>
        <span aria-hidden="true" />
      </header>
      {body}
    </main>
  );
}

type Saved = { kind: LimitKind; answer: Schemas["Limits"] };

function Limits({ me, api, session }: { me: Schemas["Me"]; api: ApiClient; session: Session }) {
  const t = useT("limits");
  const etb = useFormatEtb();
  const formatDate = useFormatDate();
  const dailyId = useId();
  const monthlyId = useId();
  const breakId = useId();
  const setLimit = useSetLimit({ api, session });
  const takeBreak = useTakeBreak({ api, session });
  // Each opening is a new sheet (`n` is its key), so it starts empty, without the last one's message.
  const [limitSheet, setLimitSheet] = useState<{ kind: LimitKind; open: boolean; n: number }>({
    kind: "daily",
    open: false,
    n: 0,
  });
  const [breakSheet, setBreakSheet] = useState<{
    duration: BreakDuration;
    open: boolean;
    n: number;
  }>({ duration: "24h", open: false, n: 0 });
  /** The last change the server answered, said in the status line. */
  const [saved, setSaved] = useState<Saved | null>(null);
  /** A break was just taken here: G6 took the sheet's place, so its title takes focus and is read. */
  const [breakTaken, setBreakTaken] = useState(false);
  /** The break sheet's last close followed a break taken: focus goes to G6's title, not back to "7 days" (A1). */
  const tookBreak = useRef(false);
  const paused = useRef<HTMLDivElement>(null);
  const { limits } = me;
  // An exclusion by DROP wins over the user's own break (plan D3).
  const pausedUntil = me.excludedUntil ?? me.breakUntil;

  const pending = (kind: LimitKind) => {
    const value = limits[FIELDS[kind].pending];
    return value !== null && limits.pendingEffectiveAt
      ? t("pending", {
          amount: noBreak(etb(value)),
          time: formatDate(limits.pendingEffectiveAt, "startsAt"),
        })
      : undefined;
  };
  const openLimit = (kind: LimitKind) => {
    setSaved(null);
    setLimitSheet((sheet) => ({ kind, open: true, n: sheet.n + 1 }));
  };
  const openBreak = (duration: BreakDuration) => {
    tookBreak.current = false;
    setBreakSheet((sheet) => ({ duration, open: true, n: sheet.n + 1 }));
  };

  return (
    <>
      {pausedUntil !== null ? (
        <div ref={paused}>
          <States
            state="onBreak"
            breakUntil={pausedUntil}
            excluded={me.excludedUntil !== null}
            serverOffsetMs={null}
            focusTitle={breakTaken}
          />
        </div>
      ) : null}
      <div className="flex flex-col gap-1">
        <p className="text-body text-v1-body">{t("intro")}</p>
        {/* Always in the tree (never hidden), so the server's answer is read when it arrives. */}
        <p role="status" className="text-small font-bold text-leading">
          {saved ? <SavedLine {...saved} /> : null}
        </p>
      </div>
      <LimitBar
        title={t("dailyTitle")}
        titleId={dailyId}
        period="day"
        spentSantim={limits.todaySpentSantim}
        limitSantim={limits.dailyLimitSantim}
        pending={pending("daily")}
        action={
          <Button
            variant="secondary"
            size="md"
            describedBy={dailyId}
            onClick={() => openLimit("daily")}
          >
            {t("change")}
          </Button>
        }
      />
      <LimitBar
        title={t("monthlyTitle")}
        titleId={monthlyId}
        period="month"
        spentSantim={limits.monthSpentSantim}
        limitSantim={limits.monthlyLimitSantim}
        pending={pending("monthly")}
        action={
          <Button
            variant="secondary"
            size="md"
            describedBy={monthlyId}
            onClick={() => openLimit("monthly")}
          >
            {t("change")}
          </Button>
        }
      />

      <section aria-labelledby={breakId} className="rounded-card bg-white p-4">
        <h2 id={breakId} className="text-title text-indigo">
          {t("breakTitle")}
        </h2>
        <p className="mt-1 text-small text-v1-secondary">{t("breakBody")}</p>
        <div className="mt-3 flex flex-col gap-2">
          {BREAKS.map(({ duration, label }) => (
            <Button
              key={duration}
              variant="secondary"
              size="md"
              describedBy={breakId}
              onClick={() => openBreak(duration)}
            >
              {t(label)}
            </Button>
          ))}
        </div>
      </section>

      <section className="rounded-card bg-white p-4">
        <h2 className="text-title text-indigo">{t("excludeTitle")}</h2>
        <p className="mt-1 text-small text-v1-secondary">{t("excludeBody")}</p>
        <Button variant="text" size="md" className="mt-1" onClick={() => openBreak("6m")}>
          {t("excludeBtn")}
        </Button>
      </section>

      <LimitSheet
        key={limitSheet.n}
        kind={limitSheet.kind}
        limits={limits}
        open={limitSheet.open}
        onClose={() => setLimitSheet((sheet) => ({ ...sheet, open: false }))}
        onSaved={(answer, kind) => {
          setSaved({ kind, answer });
          setLimitSheet((sheet) => ({ ...sheet, open: false }));
        }}
        write={setLimit}
      />
      <BreakSheet
        key={breakSheet.n}
        duration={breakSheet.duration}
        onBreak={me.breakUntil !== null}
        open={breakSheet.open}
        onClose={() => setBreakSheet((sheet) => ({ ...sheet, open: false }))}
        focusOnClose={() =>
          tookBreak.current ? paused.current?.querySelector<HTMLElement>("h2") : null
        }
        onTaken={() => {
          tookBreak.current = true;
          setBreakTaken(true);
          setBreakSheet((sheet) => ({ ...sheet, open: false }));
        }}
        write={takeBreak}
      />
    </>
  );
}

/** What the server did with the last change: the new limit, or the pending raise and when it takes effect. */
function SavedLine({ kind, answer }: Saved) {
  const t = useT("limits");
  const etb = useFormatEtb();
  const formatDate = useFormatDate();
  const pending = answer[FIELDS[kind].pending];
  if (pending !== null && answer.pendingEffectiveAt) {
    return t(kind === "daily" ? "savedRaiseDaily" : "savedRaiseMonthly", {
      amount: noBreak(etb(pending)),
      time: formatDate(answer.pendingEffectiveAt, "startsAt"),
    });
  }
  return t(kind === "daily" ? "savedDaily" : "savedMonthly", {
    amount: noBreak(etb(answer[FIELDS[kind].limit])),
  });
}

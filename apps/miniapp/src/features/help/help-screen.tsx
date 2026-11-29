"use client";

// I5 Help & support (`/help`; the F6Help board on the V2 kit; F34c): search over the common questions, Report a problem
// (from a drop's "Problem with this drop?" row the URL carries `?code=`: the drop, its day and, once served, the bid
// receipts), Chat with us (an `https:` chat link from `/config` only) and Call us (`tel:` from `/config`, once it
// answers), and the questions themselves. The first answer's amounts are `/config`'s `defaultDrop` (rule 3, never a
// literal). The report's send is `use-report.ts` (one key per report, the busy 503 resent with it).
import {
  dropByCodeQuery,
  normalizeDropCode,
  type ApiClient,
  type SupportCaseBody,
} from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { useNow } from "@drop/ui";
import { BackBar, Button, SearchField, Skeleton } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense, useId, useState, type ReactNode } from "react";
import { useConfig } from "../../config/use-config";
import { useDefaultDrop } from "../../config/use-default-drop";
import { addisDay, useAddisDate } from "../../lib/addis-date";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { helpHref } from "../../lib/links";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { DEMO_MONEY, FAQ, FEES_ANSWER, LOST_PHONE, matchesQuery, type FaqIndex } from "./faq";
import { ReportSheet, type Category, type ReportForm } from "./report-sheet";
import { chatHref, telHref } from "./support-links";
import { useReport } from "./use-report";
import { useReportDrop, type ReportDrop } from "./use-report-drop";
import { BackLink } from "../../lib/back";

export interface HelpDeps {
  api?: ApiClient;
  session?: Session;
}

/** The route: the drop's code from the URL (`?code=`), read inside `<Suspense>` (static export). */
export function HelpRoute(deps: HelpDeps) {
  return (
    <Suspense fallback={<HelpScreen {...deps} code={null} />}>
      <FromUrl {...deps} />
    </Suspense>
  );
}

function FromUrl(deps: HelpDeps) {
  return <HelpScreen {...deps} code={useSearchParams().get("code")} />;
}

export function HelpScreen({
  api = appApi,
  session = appSession,
  code,
}: HelpDeps & { code: string | null }) {
  const t = useT("help");
  const { settled, signedIn } = useSettledSession(session);
  const config = useConfig(api);
  const report = useReportDrop(api, code, signedIn);
  const send = useReport({ api, session });
  const [query, setQuery] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [form, setForm] = useState<ReportForm>({ category: null, message: "" });

  const openReport = (category?: Category) => {
    if (category) setForm((current) => ({ ...current, category }));
    setSheetOpen(true);
  };
  const close = () => {
    // The answer is never hidden while the report is on its way (rule 2).
    if (send.busy) return;
    if (send.sent) {
      send.clear();
      setForm({ category: null, message: "" });
    }
    setSheetOpen(false);
  };
  const submit = () => {
    if (!form.category) return;
    const body: SupportCaseBody = {
      category: form.category,
      message: form.message,
      ...(report.drop ? { dropId: report.drop.id } : {}),
      ...(report.drop?.bidIds ? { bidIds: report.drop.bidIds } : {}),
    };
    send.send(body);
  };

  const chat = config.fromServer ? chatHref(config.support.chatUrl) : null;
  const call = config.fromServer ? telHref(config.support.phone) : null;

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <BackBar title={t("title")} backTo="/me/" Link={BackLink} />
      <main className="flex flex-1 flex-col gap-s-4 px-page-x pt-s-2 pb-s-8">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder={t("search")}
          label={t("search")}
        />
        <ReportRow
          settled={settled}
          signedIn={signedIn}
          // A1 brings a visitor back here, with the drop (F33's `next`).
          login={`/welcome/?next=${encodeURIComponent(helpHref(code))}`}
          drop={report.drop}
          pending={report.pending}
          failed={report.failed}
          onOpen={() => openReport()}
        />
        {chat || call ? (
          <div className={chat && call ? "grid grid-cols-2 gap-s-4" : "grid grid-cols-1"}>
            {chat ? (
              <Contact href={chat} icon={<ChatIcon />} external>
                {t("chat")}
              </Contact>
            ) : null}
            {call ? (
              <Contact href={call} icon={<PhoneIcon />}>
                {t("call")}
              </Contact>
            ) : null}
          </div>
        ) : null}
        <h2 className="mx-s-2 mt-s-2 text-caption font-bold text-text-3">{t("faqTitle")}</h2>
        <Questions
          api={api}
          query={query}
          // The server's answer only (the fallback is phase 1's): the question never shows and then goes (review Q7).
          demoMoney={config.fromServer && config.money.demo}
          onLostPhone={signedIn ? () => openReport("ACCOUNT") : null}
          code={code}
        />
      </main>
      {signedIn ? (
        <ReportSheet
          open={sheetOpen}
          onClose={close}
          drop={report.drop}
          dropPending={report.pending}
          dropFailed={report.failed}
          onDropRetry={report.retry}
          dropRetrying={report.retrying}
          form={form}
          onForm={setForm}
          onSend={submit}
          busy={send.busy}
          error={send.error}
          sent={send.sent}
        />
      ) : null}
    </div>
  );
}

/**
 * The amber row: from a drop it names the drop and its day; a visitor is sent to log in first (A1). Nothing is decided
 * before the session settles (a user being signed in is never sent to A1: quality review Q1).
 */
function ReportRow({
  settled,
  signedIn,
  drop,
  pending,
  failed,
  onOpen,
  login,
}: {
  settled: boolean;
  signedIn: boolean;
  /** A1 with the way back to Help (a visitor's link). */
  login: `/${string}`;
  drop: ReportDrop | null;
  pending: boolean;
  failed: boolean;
  onOpen: () => void;
}) {
  const t = useT("help");
  const common = useT("common");
  const dayOf = useDropDay();
  // A phrasing placeholder (the kit's Skeleton is a block, and this sits inside the row's button).
  const placeholder = (
    <span
      aria-hidden="true"
      className="mt-1 block h-3.5 w-40 rounded-sm bg-line-soft motion-safe:animate-pulse"
    />
  );
  const sub = !settled
    ? placeholder
    : !signedIn
      ? t("reportVisitor")
      : pending
        ? placeholder
        : failed
          ? common("errorTitle")
          : drop
            ? t(drop.bidIds ? "reportSubBids" : "reportSub", {
                product: drop.product,
                date: dayOf(drop.startAt),
              })
            : t("reportNone");
  const inner = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-white text-amber-text">
        <FlagIcon />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-v2-body font-bold text-text">{t("report")}</span>
        <span className="text-caption text-text-3">{sub}</span>
      </span>
      <ChevronIcon className="shrink-0 text-text" />
    </>
  );
  const className =
    "flex min-h-tap-min w-full items-center gap-s-5 rounded-v2-card bg-amber-tint px-s-6 py-s-5 text-left focus-ring";
  if (!settled) {
    return (
      <button type="button" aria-busy="true" aria-disabled="true" className={className}>
        {inner}
      </button>
    );
  }
  return signedIn ? (
    <button type="button" onClick={onOpen} className={className}>
      {inner}
    </button>
  ) : (
    <ShellLink href={login} className={className}>
      {inner}
    </ShellLink>
  );
}

/** "today" when the drop's Addis day is today, else the day (en "Nov 28", am the Ethiopian month and day). */
function useDropDay() {
  const t = useT("help");
  const dated = useAddisDate();
  const now = useNow(60_000);
  return (startAt: string) => {
    const day = addisDay(startAt);
    return now !== null && addisDay(new Date(now).toISOString()) === day ? t("today") : dated(day);
  };
}

function Contact({
  href,
  icon,
  external,
  children,
}: {
  href: string;
  icon: ReactNode;
  external?: boolean;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="flex h-15 items-center justify-center gap-s-5 rounded-v2-card bg-white text-body-s font-bold text-text inset-shadow-ring-1 focus-ring"
    >
      {icon}
      {children}
    </a>
  );
}

/** Common questions: one answer open at a time (the board opens the first), filtered by the search. */
function Questions({
  api,
  query,
  demoMoney,
  onLostPhone,
  code,
}: {
  api: ApiClient;
  query: string;
  /** Phase 1's demo money (`/config`'s `money.demo`): its own question shows. */
  demoMoney: boolean;
  onLostPhone: (() => void) | null;
  /** The drop Help was opened from (`?code=`): its own figures win over the default drop's (the owner, F25b). */
  code: string | null;
}) {
  const t = useT("help");
  const etb = useFormatEtb();
  const defaults = useDefaultDrop(api);
  // The opened drop's own answer (`GET /drops/by-code`, the report row's same query and cache): only its figures, never
  // the user's `/me` state or the session's, so a failed `/me` or a settling session can't change them (review Q1).
  const normal = code ? normalizeDropCode(code) : null;
  const opened = useQuery({ ...dropByCodeQuery(api, normal ?? ""), enabled: normal !== null });
  // A code that names no drop (404 → null), or none: the default drop's figures. One that couldn't be read: none (no
  // answer without its numbers), never another drop's in its place. While it is read the answer waits (no swap).
  const noDrop = normal === null || (opened.isSuccess && opened.data === null);
  const waiting = noDrop ? defaults.isPending : opened.isPending;
  const figures = noDrop ? (defaults.data ?? null) : (opened.data ?? null);
  const [open, setOpen] = useState<FaqIndex | null>(0);
  const idBase = useId();
  const answerOf = (index: FaqIndex): string | null => {
    if (index !== FEES_ANSWER) return t(`a.${index}`);
    return !waiting && figures
      ? t("a.0", {
          entry: etb(figures.entryFeeSantim),
          max: etb(figures.maxSpendSantim),
        })
      : null;
  };
  // The fees' answer needs its amounts: left out when they can't be read (no answer without its numbers).
  const shown = FAQ.filter((index) => {
    if (index === FEES_ANSWER && !figures && !waiting) return false;
    // A free entry has no entry fee to explain (money review M1; design-spec §8.5).
    if (index === FEES_ANSWER && !waiting && figures?.entryFeeSantim === 0) return false;
    if (index === DEMO_MONEY && !demoMoney) return false;
    return matchesQuery(query, t(`q.${index}`), answerOf(index) ?? "");
  });
  if (shown.length === 0) {
    return (
      <p role="status" className="px-s-2 text-body-s text-text-3">
        {t("noMatch", { query: query.trim() })}
      </p>
    );
  }
  return (
    <ul className="rounded-v2-card bg-white px-s-7 inset-shadow-ring-1">
      {shown.map((index, at) => {
        const expanded = open === index;
        const answerId = `${idBase}-a${index}`;
        const answer = answerOf(index);
        return (
          <li key={index} className={at < shown.length - 1 ? "border-b border-line-soft" : ""}>
            <h3>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={answerId}
                onClick={() => setOpen(expanded ? null : index)}
                className="flex min-h-13 w-full items-center justify-between gap-s-5 py-s-4 text-left text-body-s font-bold text-text focus-ring"
              >
                {t(`q.${index}`)}
                <ChevronDownIcon className={expanded ? "shrink-0 rotate-180" : "shrink-0"} />
              </button>
            </h3>
            <div id={answerId} hidden={!expanded} className="pb-s-6">
              {answer === null ? (
                <Skeleton className="h-4 w-full" />
              ) : (
                <p className="text-body-s text-text-2">{answer}</p>
              )}
              {index === LOST_PHONE && onLostPhone ? (
                <Button variant="quiet" onClick={onLostPhone} className="mt-s-4">
                  {t("lostLink")}
                </Button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function FlagIcon() {
  return (
    <svg
      aria-hidden="true"
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 21V4M5 4h12l-2 4 2 4H5" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg
      aria-hidden="true"
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 5h16v11H9l-5 4z" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg
      aria-hidden="true"
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
    </svg>
  );
}

/** The board's row chevron, pointing right. */
function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

/** The board's question chevron, pointing down; turned up when its answer is open. */
function ChevronDownIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

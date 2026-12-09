"use client";

// H3's row (V2Notifications; F32a): a notice written by the app from its `type` and `params` (the server sends no
// sentences), with its icon, its time and the unread dot, opening its screen (03-flows §11). A notice the app can't write
// (an unknown type, or one missing what its line needs) is the generic row: the product's name (else "Notifications")
// and the time, opening
// nothing (plan D3). Every amount is the API's santim through `formatEtb()` (rule 3).
import type { Schemas } from "@drop/api";
import { useDateLine, useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { noBreak } from "@drop/ui";
import Link from "next/link";
import { useCallback } from "react";
import { dropHref, type DropPath } from "../../../lib/links";
import { resultHref } from "../../../lib/result-href";
import { NoticeIconTile, type NoticeIcon } from "./notification-icons";

export type Notice = Schemas["Notification"];

/** What a row shows: its icon, its two lines, and where it goes (`null`: nowhere, no link). */
export interface NoticeView {
  icon: NoticeIcon;
  title: string;
  /** The line under the title, before the time; `null` when the row has only its time. */
  sub: string | null;
  href: string | null;
}

/** A drop notice's screen, by code first (`dropHref`); `null` when the notice names no drop. */
const dropLink = (notice: Notice, path: DropPath) =>
  notice.dropId ? dropHref(path, { id: notice.dropId, code: notice.dropCode }) : null;

/**
 * The row for a notice: `view(notice, nowMs)` → icon, title, sub and link (`nowMs`: the now a date's day word is worked
 * out from). A missing param makes the generic row, and so does a type this build doesn't know.
 */
export function useNoticeView(): (notice: Notice, nowMs: number) => NoticeView {
  const t = useT("notifications");
  const etb = useFormatEtb();
  const formatDate = useFormatDate();
  const dateLine = useDateLine();
  return useCallback(
    (notice: Notice, nowMs: number): NoticeView => {
      const { params } = notice;
      const product = notice.productName;
      const generic: NoticeView = {
        icon: "bell",
        title: product ?? t("title"),
        sub: null,
        href: null,
      };
      const linked = (view: Omit<NoticeView, "href">, href: string | null): NoticeView =>
        href ? { ...view, href } : generic;
      switch (notice.type) {
        case "OUTBID":
          if (!product || !params.handle) return generic;
          return linked(
            {
              icon: "up",
              title: t("outbid", { handle: params.handle, product }),
              sub:
                params.nextFeeSantim === undefined || params.nextFeeSantim === null
                  ? null
                  : t("outbidSub", { fee: etb(params.nextFeeSantim) }),
            },
            dropLink(notice, "/drop/live"),
          );
        case "PRIZE_WAITING":
          if (!product) return generic;
          return linked(
            { icon: "win", title: t("prize", { product }), sub: t("prizeSub") },
            dropLink(notice, "/claim"),
          );
        case "DROP_STARTING":
          if (!product || !params.startAt) return generic;
          return linked(
            {
              icon: "bell",
              title: t("starting", { product, time: formatDate(params.startAt, "clock") }),
              sub: t("startingSub"),
            },
            dropLink(notice, "/drop/wait"),
          );
        case "DROP_POSTPONED":
          if (!product || !params.startAt) return generic;
          return linked(
            {
              icon: "bell",
              // The new start as the drop card says it (`dropCard.moved`).
              title: t("moved", { product, when: dateLine(params.startAt, nowMs) }),
              sub: t("movedSub"),
            },
            dropLink(notice, "/drop/wait"),
          );
        case "WINNER_ANNOUNCED":
          if (!product || !params.handle) return generic;
          return linked(
            {
              icon: "crown",
              title: t("winner", { handle: params.handle, product }),
              sub: t("winnerSub"),
            },
            // Everyone's public Winner page (F103), not the participant's own result screen.
            resultHref({ code: notice.dropCode }),
          );
        case "DROP_CANCELLED":
          if (!product) return generic;
          // The refund from the notice (request 023, 0.13.19: that player's `refundedSantim`) in money-copy's approved
          // line; 0 (a free entry with no bids) or none names no amount: the line's first half.
          return {
            icon: "refund",
            title:
              params.amountSantim !== undefined && params.amountSantim > 0
                ? t("refund", { product, refund: noBreak(etb(params.amountSantim)) })
                : t("cancelled", { product }),
            sub: null,
            href: "/me/transactions/?group=REFUND",
          };
        case "CLAIM_UPDATE":
          if (!product) return generic;
          return linked(
            { icon: "win", title: claimLine(t, params.status, product), sub: t("claimSub") },
            dropLink(notice, "/claim/status"),
          );
        case "DEMO_CREDIT":
          if (params.amountSantim === undefined) return generic;
          return {
            icon: "top",
            title: t("demo", { amount: etb(params.amountSantim) }),
            sub: t("demoSub"),
            href: "/me/transactions/?group=TOPUP",
          };
        default:
          return generic;
      }
    },
    [t, etb, formatDate, dateLine],
  );
}

type ClaimStatus = Schemas["Claim"]["status"];
const CLAIM_LINES = [
  "DETAILS_CONFIRMED",
  "CALLING",
  "UNREACHABLE",
  "DELIVERY_AGREED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "FORFEITED",
] as const satisfies readonly ClaimStatus[];

/** A claim update's line by the claim's status; "call me again" asked reads as confirmed (a call is due). */
function claimLine(
  t: ReturnType<typeof useT<"notifications">>,
  status: string | undefined,
  product: string,
) {
  const key = status === "CALLBACK_REQUESTED" ? "DETAILS_CONFIRMED" : status;
  const line = CLAIM_LINES.find((known) => known === key);
  return line ? t(`claim.${line}`, { product }) : t("claim.other", { product });
}

/**
 * One notice: a link named by all its text (title, sub, time, and "Unread" while it is), or a plain row for one that
 * opens nothing (no button role). `onOpen` marks an unread one read: it runs on the tap, and the link goes on without
 * waiting; a row already read sends nothing (review Q3).
 */
export function NotificationRow({
  notice,
  nowMs,
  onOpen,
}: {
  notice: Notice;
  /** The now its day word is worked out from (Today, Yesterday). */
  nowMs: number;
  onOpen: (notice: Notice) => void;
}) {
  const t = useT("notifications");
  const dateLine = useDateLine();
  const view = useNoticeView()(notice, nowMs);
  // The time and its day part on one line ("8:57 ከሰዓት", F12c D1): a no-break space between them.
  const time = dateLine(notice.createdAt, nowMs).replace(/(\d{1,2}:\d{2}) /g, "$1\u00a0");
  const unread = notice.readAt === null;
  const body = (
    <>
      <NoticeIconTile icon={view.icon} />
      <span className="min-w-0 flex-1">
        <span className="block text-body-s font-bold break-words text-text">{view.title}</span>
        <span className="block text-caption text-text-3">
          {view.sub ? t("withTime", { line: view.sub, time }) : time}
        </span>
      </span>
      {unread ? (
        <span className="flex shrink-0 items-center">
          <span aria-hidden="true" className="size-2 rounded-full bg-red" />
          <span className="sr-only">{t("unread")}</span>
        </span>
      ) : null}
    </>
  );
  const row = `flex min-h-18 items-center gap-s-5 px-s-6 py-s-4 ${unread ? "bg-indigo-tint/50" : ""}`;
  return view.href ? (
    <Link
      href={view.href}
      prefetch={false}
      onClick={unread ? () => onOpen(notice) : undefined}
      className={`${row} focus-ring`}
    >
      {body}
    </Link>
  ) : (
    <div className={row}>{body}</div>
  );
}

"use client";

// What My drops' phone and desktop layouts share (F104): each card's rules as hooks, so both draw the same server
// numbers by the same rules, and the small parts both use. The Live now card's rules are F30b's and F30d's, moved here
// unchanged: the followed drop's `you` over the row's numbers, the overdue rule ("result coming", never Bid back), the
// ended card (See the result), nothing optimistic (rule 2), every amount the API's (rule 3).
import { queryKeys, type Schemas } from "@drop/api";
import { formatCountdown, remainingMs, serverNowMs } from "@drop/core-ts";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { useNow, useNowSelect } from "@drop/ui";
import { Photo, safePhoto } from "@drop/ui/kit";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { resultHref } from "../../lib/result-href";
import { cardHref } from "../drops/drop-card-action";
import { useFollowedDrop } from "../drops/live-clock";
import { useServerOffset } from "../drops/live-slots";
import { rowState } from "../home/your-drops";
import { useOverdue, type ReadAt } from "./use-overdue";

type Row = Schemas["MyDropRow"];
type Href = `/${string}`;

/** Won and the prize is the player's: a FORFEITED drop's win isn't (drop-backend: check `status` first; plan D4). */
const WON_PRIZE = new Set<Schemas["DropStatus"]>(["AWARDED", "FULFILLED"]);

/** A start closer than this shows its countdown before the date line ("Starts in 5:14:30 · Today, 8:00 PM"). */
export const COUNTDOWN_UNDER_MS = 86_400_000;

/** The server's now: the shared ticker plus the cards' pong offset (review L4), else a fallback. */
export function useServerNow(intervalMs: number, fallbackMs: number): number {
  const now = useNow(intervalMs);
  const offset = useServerOffset();
  return now === null ? fallbackMs : serverNowMs({ clientNowMs: now, serverOffsetMs: offset ?? 0 });
}

/** A bare amount ("168", no "ETB"): "Spent ETB 28 of 168" (money-copy `myDrops.spent`). */
export const bare = (formatted: string) => formatted.replace(/^ETB\s/, "");

const link = (
  path: "/drop" | "/drop/live" | "/drop/result" | "/claim" | "/claim/status",
  row: Row,
) => (cardHref(path, { id: row.dropId, code: row.code }) ?? "/me/drops/") as Href;

/** What a Live now card's button does. */
export type LiveAction =
  /** Outbid with a bid left: the next bid's fee on it (rule 7). */
  | { kind: "bidBack"; href: Href; feeSantim: number }
  /** Leading: back to the live drop, no price. */
  | { kind: "back"; href: Href }
  /** In it otherwise (no bid yet, bids used up, result coming): today's Enter live drop. */
  | { kind: "enter"; href: Href }
  /** The drop ended while the page is open (review L1): the result. */
  | { kind: "result"; href: Href };

/** A Live now card: follows its drop for the clock and the user's fresh numbers (`you`), never a stale "leading". */
export function useLiveCard(row: Row, readAt: ReadAt | null) {
  const { ref, live, followed } = useFollowedDrop(row.dropId);
  const you = followed ? live.you : null;
  // Its clock ran out, the result not in yet (0.13.24): "result coming", never Bid back.
  const overdue = useOverdue(row, live, followed, readAt);
  const state = rowState(row, you, overdue);
  // The drop closed, was cancelled or moved while the page is open (review L1): no outbid line, no Bid back, the
  // result instead. My drops is marked for its next read, not read here: the live store reads it for a drop the user is
  // in when it closes or is cancelled (lib/live.tsx), and a second read in the close's second is every player's (F75b).
  const ended = live.end !== null;
  const client = useQueryClient();
  useEffect(() => {
    if (ended)
      void client.invalidateQueries({ queryKey: queryKeys.myDropsRoot, refetchType: "none" });
  }, [ended, client]);
  const mine = {
    bidsUsed: you?.bidsUsed ?? row.mine.bidsUsed,
    maxBids: you?.maxBids ?? row.mine.maxBids,
    spentSantim: you?.spentSantim ?? row.mine.spentSantim,
    maxSpendSantim: row.mine.maxSpendSantim,
  };
  // The snapshot's leader only together with a fresh `you`: never one time's leader with another's numbers (review L3).
  const leader = (you ? live.snapshot?.leaderHandle : null) ?? row.leaderHandle;
  const outbidBy =
    !ended && (state.key === "mOut" || state.key === "mOutbid") && leader ? leader : null;
  const resultComing = !ended && state.key === "mEnded";
  const action: LiveAction = ended
    ? { kind: "result", href: link("/drop/result", row) }
    : state.key === "mOut"
      ? { kind: "bidBack", href: link("/drop/live", row), feeSantim: state.feeSantim }
      : state.key === "mLead"
        ? { kind: "back", href: link("/drop/live", row) }
        : { kind: "enter", href: link("/drop/live", row) };
  return { ref, live, followed, mine, outbidBy, resultComing, action };
}

/** A Live now card's button label: the price on Bid back (rule 7), none on the others. */
export function useLiveActionLabel() {
  const t = useT("myDrops");
  const etb = useFormatEtb();
  return (action: LiveAction) =>
    action.kind === "bidBack"
      ? t("bidBack", { fee: etb(action.feeSantim) })
      : action.kind === "back"
        ? t("backLive")
        : action.kind === "enter"
          ? t("enterLive")
          : `${t("seeResult")} ›`;
}

/** "Spent ETB 28 of 168" and "4 of 10 bids used", from the card's numbers. */
export function useLiveNumbers(mine: ReturnType<typeof useLiveCard>["mine"]) {
  const t = useT("myDrops");
  const etb = useFormatEtb();
  return {
    used: t("used", { used: mine.bidsUsed, max: mine.maxBids }),
    spent: t("spent", { spent: etb(mine.spentSantim), maxSpend: bare(etb(mine.maxSpendSantim)) }),
  };
}

/**
 * An upcoming row's start line on the server's clock: under a day away its countdown (core-ts `remainingMs` on the
 * cards' pong offset, else the list read's `X-Server-Time`, as the overdue rule; never the phone's own clock, review L1)
 * then the date line, else "Starts Saturday, 8:00 PM"; with no server clock yet, the date line alone (as the waiting
 * room). The countdown reads the shared 250 ms ticker but re-renders its row only when its text changes (once a second
 * under a day, never beyond it). A moved drop says it was moved, with its new time once (review D5).
 */
export function useStartLine(row: Row, readAt: ReadAt | null): { text: string; moved: boolean } {
  const t = useT("myDrops");
  const dateLine = useDateLine();
  const startMs = Date.parse(row.startAt);
  const pong = useServerOffset();
  const offset =
    pong ??
    (readAt !== null && readAt.serverMs !== null ? readAt.serverMs - readAt.clientMs : null);
  const minute = useNow(60_000);
  const now =
    minute === null
      ? startMs
      : serverNowMs({ clientNowMs: minute, serverOffsetMs: Math.round(offset ?? 0) });
  const when = dateLine(row.startAt, now);
  const counting = !row.postponedFromStartAt && offset !== null;
  const clock = useNowSelect(250, (clientNowMs) => {
    if (!counting || clientNowMs === null) return null;
    const left = remainingMs({
      deadlineMs: startMs,
      clientNowMs,
      serverOffsetMs: Math.round(offset),
    });
    return left > 0 && left < COUNTDOWN_UNDER_MS ? formatCountdown(left) : null;
  });
  if (row.postponedFromStartAt) return { text: t("moved", { when }), moved: true };
  return clock !== null
    ? { text: t("startsIn", { clock, when }), moved: false }
    : { text: t("startsOn", { when }), moved: false };
}

export type Finished =
  | { kind: "won"; claimed: boolean }
  | { kind: "forfeited" } // won, but the prize was forfeited: no Claim (plan D4, the owner)
  | { kind: "lost" }
  | { kind: "noWinner" }
  | { kind: "cancelled" };

/** What a finished row is, from the server's status first, then its outcome. */
export function finishedOf(row: Row): Finished {
  // A drop the funding gate postponed before 0.13.34 (it never started; every entry came back): read as the result
  // reads it, a cancel with its refund (the owner, 28 Nov 2026), never lost. Every postpone since is a new start.
  if (row.status === "CANCELLED" || row.status === "POSTPONED") return { kind: "cancelled" };
  if (row.status === "NO_WINNER") return { kind: "noWinner" };
  if (row.outcome?.won && WON_PRIZE.has(row.status)) {
    const claim = row.outcome.claimStatus;
    return { kind: "won", claimed: claim !== null && claim !== "UNCLAIMED" };
  }
  if (row.outcome?.won && row.status === "FORFEITED") return { kind: "forfeited" };
  return { kind: "lost" };
}

/** A finished card's button: dark Claim (the page's one mint button stays Bid back, AC4), else a soft link. */
export type FinishedAction = { kind: "claim" | "soft"; href: Href; label: string };

export type ChipTone = "won" | "refund" | "neutral";

/** A finished card: its chip, date, result line and button, every amount the row's. */
export function useFinishedCard(row: Row) {
  const t = useT("myDrops");
  const etb = useFormatEtb();
  const dateLine = useDateLine();
  const at = row.deadlineAt ?? row.startAt;
  const now = useServerNow(60_000, Date.parse(at));
  const finished = finishedOf(row);
  const chip: { text: string; tone: ChipTone } = {
    won: { text: t("wonChip"), tone: "won" as const },
    // "Refunded" only when money came back (F66a, F59 M3): a free entry with no bids says Cancelled (home's approved line).
    cancelled: {
      text: t((row.outcome?.refundedSantim ?? 0) > 0 ? "cancelledChip" : "cancelledPlainChip"),
      tone: "refund" as const,
    },
    noWinner: { text: t("noWinnerChip"), tone: "neutral" as const },
    lost: { text: t("endedChip"), tone: "neutral" as const },
    forfeited: { text: t("endedChip"), tone: "neutral" as const },
  }[finished.kind];
  // The result line: every amount the row's (`spentSantim` includes the entry; `refundedSantim` what came back). The
  // owner's lines, approved 28 Nov 2026; still pending: a no-bids cancel's and a no-winner row's, so those show the
  // chip alone.
  const bids = row.mine.bidsUsed;
  const spent = etb(row.mine.spentSantim);
  const line =
    finished.kind === "won"
      ? t("wonLine", { bids, spent })
      : finished.kind === "forfeited"
        ? t("forfeitLine", { bids, spent })
        : finished.kind === "lost" && row.leaderHandle
          ? t("lostLine", { winner: row.leaderHandle, bids, spent })
          : // Only when money came back: never "came back: ETB 0" beside Cancelled (review M3).
            finished.kind === "cancelled" &&
              bids > 0 &&
              row.outcome &&
              row.outcome.refundedSantim > 0
            ? t("cancelledLine", { bids, refund: etb(row.outcome.refundedSantim) })
            : null;
  const action: FinishedAction =
    finished.kind === "won"
      ? finished.claimed
        ? { kind: "soft", href: link("/claim/status", row), label: `${t("prizeStatus")} ›` }
        : { kind: "claim", href: link("/claim", row), label: t("claim") }
      : finished.kind === "cancelled"
        ? // The refund in the ledger: its search takes a whole drop code (B24).
          {
            kind: "soft",
            href: `/me/transactions/?q=${encodeURIComponent(row.code)}`,
            label: `${t("seeTx")} ›`,
          }
        : // The public Winner page (F103's one result link; the spec: `resultHref`).
          {
            kind: "soft",
            href: resultHref(row) ?? link("/drop/result", row),
            label: `${t("seeResult")} ›`,
          };
  return { chip, when: dateLine(at, now), line, action };
}

/** An upcoming row's link: the drop page in its "you're in" state (spec Scope; its Go to waiting room is one tap on). */
export const joinedHref = (row: Row) => link("/drop", row);

/** A product's photo: `imageSmall` when there is one, else the main image (request 021), only an `https:` one. */
export function RowPhoto({
  product,
  className,
}: {
  product: { imageSmall?: string | null; image?: string | null };
  className?: string | undefined;
}) {
  const url = product.imageSmall ?? product.image;
  const photo = url ? safePhoto(url) : null;
  return photo ? (
    <Photo src={photo} alt="" decoding="async" referrerPolicy="no-referrer" className={className} />
  ) : null;
}

/** The board's ✓ before Entry paid (decorative). */
export function TickGlyph({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/** The board's ↑ before "Outbid by …" (decorative). */
export function UpGlyph({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  );
}

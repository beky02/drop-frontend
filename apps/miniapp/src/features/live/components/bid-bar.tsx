"use client";

// The pinned bid bar (boards.md §7): the live clock (the kit's ClockPanel: red for FINAL and LAST), the phase line by
// kind, the spend line "N of M bids left · spent ETB X of Y", the bid button and its hint. Every amount from the
// server's state (room-state), formatted only here; nothing scrolls under it.
import { useFormatEtb, useT } from "@drop/i18n";
import { InfoIcon, noBreak } from "@drop/ui";
import { ClockPanel, type PhaseKind } from "@drop/ui/kit";
import { GenericError } from "../../../components/generic-error";
import { ShellLink } from "../../../shell/shell-link";
import type { RoomButton, RoomHint, RoomSpend, RoomToday } from "../room-state";
import { BidButton } from "./bid-button";
import { PhaseLine } from "./phase-line";

type Biddable = Extract<RoomButton, { state: "ready" | "back" }>;

/** The clock pulses in its last 10 s (V1's `FINAL_MS`; the theme's `animate-clock-pulse`), only with motion on. */
export const PULSE_MS = 10_000;

/** The amount alone, for a line that writes "of 168" after an amount that says ETB (money-copy §3's spend line). */
export const amountOnly = (formatted: string) => formatted.replace(/^ETB\s/, "");

/** The line under the button in words (shared with the desktop room's button, F106: its second line). */
export function useHintText(hint: RoomHint): string {
  const t = useT("liveRoom");
  const live = useT("live");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  let text: string;
  switch (hint.key) {
    case "hBid":
      text = t("hBid", { nextFee: etb(hint.thenSantim), maxBids: hint.maxBids });
      break;
    case "hBack":
      text = t("hBack", { nextFee: etb(hint.thenSantim) });
      break;
    case "nextLast":
      text = live("nextLast", { fee: etb(hint.feeSantim) });
      break;
    case "hintAll":
      text = live("hintAll", { max: etb(hint.maxSpendSantim) });
      break;
    case "topupStatus":
      text = live("topupStatus", { balance: etb(hint.balanceSantim), fee: etb(hint.feeSantim) });
      break;
    case "hLead":
    case "hLoad":
    case "hCheck":
      text = t(hint.key);
      break;
    case "finalTopupPaused":
    case "hintTopup":
      text = live(hint.key);
      break;
    case "topupFull":
      text = live("hintTopup");
      break;
  }
  return text;
}

function Hint({ hint }: { hint: RoomHint }) {
  const text = useHintText(hint);
  return <p className="text-center text-micro text-text-3 tabular-nums">{text}</p>;
}

function SpendLine({ spend }: { spend: RoomSpend }) {
  const t = useT("liveRoom");
  const formatEtb = useFormatEtb();
  return (
    <p className="text-center text-caption text-text-2 tabular-nums">
      {t("spend", {
        left: spend.bidsLeft,
        maxBids: spend.maxBids,
        spent: noBreak(formatEtb(spend.spentSantim)),
        maxSpend: amountOnly(formatEtb(spend.maxSpendSantim)),
      })}
    </p>
  );
}

/** Safer play's today line: amber from 80 % of the daily limit, red at it (V1's C11 colours). */
export function TodayLine({ today }: { today: RoomToday }) {
  const live = useT("live");
  const formatEtb = useFormatEtb();
  return (
    <p
      data-today={today.level}
      className={`text-center text-caption font-bold tabular-nums ${today.level === "at" ? "text-red-text" : "text-amber-text"}`}
    >
      {live("today", {
        spent: noBreak(formatEtb(today.spentSantim)),
        limit: noBreak(formatEtb(today.limitSantim)),
      })}
    </p>
  );
}

export function BidBar({
  remainingMs,
  stale,
  paused = false,
  phaseKind,
  resetS,
  button,
  hint,
  spend,
  today = null,
  onBid,
  onTopup,
  limitsLink = false,
  failed = null,
  practice,
}: {
  /** Time left on the server's clock at the shared tick (core-ts through the live view); null before any. */
  remainingMs: number | null;
  /** The clock isn't live (reconnecting, the socket stopped): shown dimmed, never as a live clock (TDD §9). */
  stale: boolean;
  /** The drop is paused: its clock stands still, so it doesn't pulse. */
  paused?: boolean;
  phaseKind: PhaseKind | null;
  resetS: number | null;
  button: RoomButton;
  hint: RoomHint | null;
  spend: RoomSpend | null;
  /** The today line (safer play on, near or at the daily limit). */
  today?: RoomToday | null;
  onBid: (button: Biddable) => void;
  onTopup?: (amountSantim: number) => void;
  /** "See my limits" under a limit state (safer play on, C9c). */
  limitsLink?: boolean;
  /** The user's own state couldn't be read (no `you`): Try again in place of the button; the clock stays (Q1). */
  failed?: { retry: () => void; busy: boolean } | null;
  /**
   * Practice (F35): its own lines in place of the money ones — the status (null once the user can't bid), the spend
   * line without amounts, the button's label in place of the fee's, and the hint. The room never passes it.
   */
  practice?: { status: string | null; spend: string; bid: string; hint: string };
}) {
  const live = useT("live");
  // Not while the clock isn't live: reconnecting (stale) or the drop paused (the clock stopped, review L2).
  const pulse =
    !stale && !paused && remainingMs !== null && remainingMs > 0 && remainingMs <= PULSE_MS;
  return (
    <section className="shrink-0 rounded-t-sheet bg-white px-s-7 pt-s-6 pb-[calc(var(--spacing-s-7)+env(safe-area-inset-bottom))] shadow-sheet">
      <div className="flex flex-col gap-s-4">
        <div className="flex flex-col items-center gap-s-2">
          {/* The kit's line is the short "resets to"; the room's long phase line follows it. The kit's panel doesn't
              move: the pulse is the room's (boards.md §8), never under reduced motion (05 §6). */}
          <div
            data-pulse={pulse || undefined}
            className={pulse ? "motion-safe:animate-clock-pulse" : undefined}
          >
            <ClockPanel
              size="live"
              remainingMs={remainingMs}
              stale={stale}
              {...(phaseKind ? { phaseKind } : {})}
            />
          </div>
          {resetS !== null ? <PhaseLine kind={phaseKind} resetS={resetS} /> : null}
        </div>
        {failed ? (
          <GenericError onRetry={failed.retry} busy={failed.busy} />
        ) : (
          <>
            {practice ? (
              <>
                {practice.status ? (
                  <p className="flex items-center justify-center gap-s-3 text-center text-body-s font-bold text-text-2">
                    <InfoIcon aria-hidden="true" className="size-4 shrink-0" />
                    <span>{practice.status}</span>
                  </p>
                ) : null}
                <p className="text-center text-caption text-text-2 tabular-nums">
                  {practice.spend}
                </p>
              </>
            ) : null}
            {spend ? <SpendLine spend={spend} /> : null}
            {today ? <TodayLine today={today} /> : null}
            <BidButton
              button={button}
              onBid={onBid}
              {...(onTopup ? { onTopup } : {})}
              {...(practice ? { bidLabel: practice.bid } : {})}
            />
            {hint ? (
              <Hint hint={hint} />
            ) : practice ? (
              <p className="text-center text-micro text-text-3">{practice.hint}</p>
            ) : null}
            {limitsLink ? (
              <ShellLink
                href="/me/limits/"
                className="flex min-h-12 items-center justify-center text-body-l font-bold text-link underline focus-ring"
              >
                {live("dailyLink")}
              </ShellLink>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}

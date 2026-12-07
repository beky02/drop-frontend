"use client";

// The MIX page's floating bar (F90 plan D2; the board's lines 181–189): F27a's `detailBar` drawn as the board's white
// card. Left, on an upcoming drop, "Starts in" and the countdown on the server's clock, so the time stays beside the one
// button while the page scrolls; a running drop keeps today's balance there, an ended one nothing. Right, the one mint
// button with its price, always the drop's `entryFeeSantim` (rules 3, 7), and "then bids from ETB 2" under Join (the
// ladder's cheapest fee); a state with no button says why there instead (today's lines). Today's notes stay under the
// row. The board drops "The entry fee is non-refundable" from under Join: the join sheet says it before Pay.
import type { Schemas } from "@drop/api";
import { remainingMs } from "@drop/core-ts";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { NO_TIME, useNowSelect } from "@drop/ui";
import { Button } from "@drop/ui/kit";
import Link from "next/link";
import { useId, type CSSProperties, type ReactNode } from "react";
import { pushSheet } from "../../lib/back";
import { SIGN_IN_SHEET } from "../../lib/sign-in-pages";
import { remindsBeforeStart } from "../join/sms-reminder";
import type { DetailBar as Bar } from "./cta";
import { isFreeEntry } from "../join/entry-label";
import { barWords } from "./countdown-words";
import { useSmall } from "./detail-facts";
import { statusKind, useCountdownText } from "./detail-stage";

const CARD: CSSProperties = { borderRadius: 22, boxShadow: "0 8px 28px rgba(27,26,58,0.18)" };

export function DetailBar({
  bar,
  drop,
  balanceSantim,
  smsReminders,
  nowMs,
  serverOffsetMs,
  reminderNowMs,
  busy,
  leaving = false,
  closedNote,
  onJoin,
  links,
}: {
  bar: Bar;
  drop: Pick<Schemas["DropDetail"], "status" | "startAt" | "postponedFromStartAt" | "ladderSantim">;
  balanceSantim: number | null;
  /** `Preferences.smsReminders`: "drop alerts are on" (the owner, 27 Nov 2026). */
  smsReminders: boolean;
  nowMs: number;
  /** The pong's offset, null before it (or signed out): then the phone's clock, as the stage's chip. */
  serverOffsetMs: number | null;
  /** The server's now for the reminder's promise, null until the pong's offset is known (review L2). */
  reminderNowMs: number | null;
  /** The join is busy or held for its Retry-After: Join waits (F27a). */
  busy: boolean;
  /**
   * The server said the user is in and the page is on its way to You're in or the room: the way to the waiting room or
   * the room is busy, never a link under a double tap's second touch (F66a, QA2).
   */
  leaving?: boolean;
  /** `states.closedBody`, when the last join was refused after the end and nothing may have charged. */
  closedNote: string | null;
  onJoin: () => void;
  links: { wait: string; live: string; result: string; signInNext: string };
}) {
  const t = useT("dropDetail");
  const etb = useFormatEtb();
  const dateLine = useDateLine();
  const text = useCountdownText();
  const small = useSmall();
  const subId = useId();
  const when = dateLine(drop.startAt, nowMs);
  const upcoming = statusKind(drop.status) === "upcoming"; // as the stage and the when card read it (review Q10)
  const balance =
    balanceSantim === null ? null : (
      <Left label={t("balLabel")} value={etb(balanceSantim)} low={bar.kind === "low"} />
    );
  // On the shared 250 ms ticker through core-ts, like the when card's boxes (their seconds turn together); the bar
  // re-renders only when the words change.
  const startsIn = useNowSelect(250, (clientNowMs) =>
    clientNowMs === null
      ? NO_TIME
      : text.bar(
          barWords(
            remainingMs({
              deadlineMs: Date.parse(drop.startAt),
              clientNowMs,
              serverOffsetMs: serverOffsetMs ?? 0,
            }),
          ),
        ),
  );
  // Join live has no left side: the when card holds the lobby's clock, the join sheet shows the balance before any
  // payment, and the button needs the width for its two lines (Amharic's "Join live" with the next fee under it).
  const left = upcoming ? (
    <Left label={t("startsIn")} value={startsIn} />
  ) : bar.kind === "enterLive" || bar.kind === "ended" || bar.kind === "joinLive" ? null : (
    balance
  );
  const bidsFrom = (
    // The board's dark green on mint (4.56:1, AA for its 11–13 px).
    <span id={subId} aria-hidden="true" className={`block font-semibold text-mint-ink ${small}`}>
      {t("bidsFrom", { fee: etb(Math.min(...drop.ladderSantim)) })}
    </span>
  );
  const joinButton = (label: string) => (
    <Button onClick={onJoin} loading={busy} describedBy={subId}>
      <span className="flex flex-col items-center">
        {label}
        {bidsFrom}
      </span>
    </Button>
  );
  const fee = bar.kind === "join" || bar.kind === "joinLive" ? bar.feeSantim : 0;
  const entry = isFreeEntry(fee) ? t("free") : etb(fee);

  let right: ReactNode = null;
  let note: ReactNode = null;
  switch (bar.kind) {
    case "join":
      right = joinButton(t("join", { entry }));
      break;
    case "joinLive":
      right = joinButton(t("joinLive", { entry }));
      note = <span className="text-red-text">{t("liveWarn")}</span>;
      break;
    case "low":
      right = <Line tone="low">{t("demoLow")}</Line>;
      break;
    case "joined":
      right = leaving ? (
        <Button loading>{t("openRoom")}</Button>
      ) : (
        <Button href={links.wait as `/${string}`} Link={Link}>
          {t("openRoom")}
        </Button>
      );
      note = drop.postponedFromStartAt
        ? t("noteMoved", { when })
        : // "we'll remind you" only while the start is more than 15 minutes away (0.13.21).
          remindsBeforeStart(smsReminders, drop.startAt, reminderNowMs)
          ? t("noteIn", { when })
          : t("noteInQuiet", { when });
      break;
    case "enterLive":
      right = leaving ? (
        <Button loading>{t("enterLive")}</Button>
      ) : (
        <Button href={links.live as `/${string}`} Link={Link}>
          {t("enterLive")}
        </Button>
      );
      break;
    case "ended":
      right = (
        <Button href={links.result as `/${string}`} Link={Link} variant="secondary">
          {t("seeResult")}
        </Button>
      );
      note = closedNote;
      break;
    case "paused":
      right = <Line>{t("paused")}</Line>;
      break;
    case "closed":
      right = <Line>{t("closed")}</Line>;
      break;
    case "opensAt":
      right = <Line>{t("opensAt", { time: dateLine(bar.at, nowMs) })}</Line>;
      break;
    case "signIn":
      // No session to join with: the sign-in sheet over this drop, then its join sheet (the owner, 29 Nov 2026; F36;
      // F79: "Log in or sign up", never leaving the page). Its own entry, so Back closes it.
      right = (
        <Button
          onClick={() =>
            pushSheet(SIGN_IN_SHEET, window, {
              step: "start",
              reason: "join",
              next: links.signInNext,
            })
          }
        >
          {t("signIn")}
        </Button>
      );
      break;
  }

  return (
    <div data-sticky-action-bar className="fixed inset-x-0 bottom-0 z-10">
      <div
        className="mx-auto max-w-md px-s-5"
        style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
      >
        <div className="bg-white p-s-3 pl-s-6" style={CARD}>
          <div className="flex items-center gap-s-5">
            {left ? (
              <div data-left className="shrink-0">
                {left}
              </div>
            ) : null}
            <div className="flex min-w-0 flex-1">{right}</div>
          </div>
          {note ? (
            <div data-note className="mt-s-2 px-s-2 pb-s-1 text-center text-caption text-text-3">
              {note}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** "Starts in" and the countdown, or today's balance (amber when it can't pay the entry). */
function Left({ label, value, low = false }: { label: string; value: string; low?: boolean }) {
  const small = useSmall();
  return (
    <>
      <p className={`font-semibold text-text-3 ${small}`}>{label}</p>
      <p
        className={`font-extrabold tabular-nums ${low ? "text-amber-text" : "text-text"}`}
        style={{ fontSize: 18, lineHeight: "22px" }}
      >
        {value}
      </p>
    </>
  );
}

/** A state with no button says why in its place. */
function Line({ tone, children }: { tone?: "low"; children: ReactNode }) {
  return (
    <p
      className={`py-s-2 text-caption font-semibold ${tone === "low" ? "text-amber-text" : "text-text-2"}`}
    >
      {children}
    </p>
  );
}

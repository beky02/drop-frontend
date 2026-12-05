"use client";

// Detail's sticky bar (C1; the boards V2Detail, V2DetailLow, V2DetailJoined, A3cLive; F27b): F27a's `detailBar` drawn.
// The price is on every priced button, and it is always the drop's `entryFeeSantim` (rules 3, 7); a low balance in
// phase 1 shows the owner's demo line and no button; a paused, closed or not-yet-open drop has no button. The balance
// on the left is the wallet's (the server's).
import type { Schemas } from "@drop/api";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { Button, StickyActionBar } from "@drop/ui/kit";
import Link from "next/link";
import { pushSheet } from "../../lib/back";
import { SIGN_IN_SHEET } from "../../lib/sign-in-pages";
import { remindsBeforeStart } from "../join/sms-reminder";
import type { DetailBar as Bar } from "./cta";
import { isFreeEntry } from "../join/entry-label";

export function DetailBar({
  bar,
  drop,
  balanceSantim,
  smsReminders,
  nowMs,
  reminderNowMs,
  busy,
  leaving = false,
  closedNote,
  onJoin,
  links,
}: {
  bar: Bar;
  drop: Pick<Schemas["DropDetail"], "startAt" | "postponedFromStartAt">;
  balanceSantim: number | null;
  /** `Preferences.smsReminders`: "drop alerts are on" (the owner, 27 Nov 2026). */
  smsReminders: boolean;
  nowMs: number;
  /** The server's now for the reminder's promise, null until the pong's offset is known (review L2). */
  reminderNowMs: number | null;
  /** The join is busy or held for its Retry-After: Join waits (F27a). */
  busy: boolean;
  /**
   * The server said the user is in and the page is on its way to You're in or the room: the way to the waiting room or
   * the room is busy, never a link under a double tap's second touch (F66a, QA2). A join held for its Retry-After isn't
   * this: a user the re-read shows as in keeps the link (review M2).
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
  const balance =
    balanceSantim === null ? null : (
      <Left
        label={t("balLabel")}
        value={etb(balanceSantim)}
        tone={bar.kind === "low" ? "low" : "plain"}
      />
    );
  const when = dateLine(drop.startAt, nowMs);

  switch (bar.kind) {
    case "join":
      return (
        <StickyActionBar
          left={balance}
          button={
            <Button onClick={onJoin} loading={busy}>
              {t("join", { entry: isFreeEntry(bar.feeSantim) ? t("free") : etb(bar.feeSantim) })}
            </Button>
          }
          note={isFreeEntry(bar.feeSantim) ? t("noteFree") : t("noteOk")}
        />
      );
    case "joinLive":
      return (
        <StickyActionBar
          left={balance}
          button={
            <Button onClick={onJoin} loading={busy}>
              {t("joinLive", {
                entry: isFreeEntry(bar.feeSantim) ? t("free") : etb(bar.feeSantim),
              })}
            </Button>
          }
          note={<span className="text-red-text">{t("liveWarn")}</span>}
        />
      );
    case "low":
      return (
        <StickyActionBar
          left={balance}
          button={null}
          note={<span className="text-amber-text">{t("demoLow")}</span>}
        />
      );
    case "joined":
      return (
        <StickyActionBar
          left={<Left label={t("status")} value={t("youIn")} tone="in" />}
          button={
            leaving ? (
              <Button loading>{t("openRoom")}</Button>
            ) : (
              <Button href={links.wait as `/${string}`} Link={Link}>
                {t("openRoom")}
              </Button>
            )
          }
          note={
            drop.postponedFromStartAt
              ? t("noteMoved", { when })
              : // "we'll remind you" only while the start is more than 15 minutes away (0.13.21).
                remindsBeforeStart(smsReminders, drop.startAt, reminderNowMs)
                ? t("noteIn", { when })
                : t("noteInQuiet", { when })
          }
        />
      );
    case "enterLive":
      return (
        <StickyActionBar
          button={
            leaving ? (
              <Button loading>{t("enterLive")}</Button>
            ) : (
              <Button href={links.live as `/${string}`} Link={Link}>
                {t("enterLive")}
              </Button>
            )
          }
        />
      );
    case "ended":
      return (
        <StickyActionBar
          button={
            <Button href={links.result as `/${string}`} Link={Link} variant="secondary">
              {t("seeResult")}
            </Button>
          }
          note={closedNote ?? undefined}
        />
      );
    case "paused":
      return <StickyActionBar left={balance} button={null} note={t("paused")} />;
    case "closed":
      return <StickyActionBar left={balance} button={null} note={t("closed")} />;
    case "opensAt":
      return (
        <StickyActionBar
          left={balance}
          button={null}
          note={t("opensAt", { time: dateLine(bar.at, nowMs) })}
        />
      );
    case "signIn":
      // No session to join with: the sign-in sheet over this drop, then its join sheet (the owner, 29 Nov 2026; F36;
      // F79: "Sign in to join", never leaving the page). Its own entry, so Back closes it.
      return (
        <StickyActionBar
          left={null}
          button={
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
          }
        />
      );
  }
}

function Left({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "plain" | "low" | "in";
}) {
  return (
    <div className="w-21 shrink-0">
      <p className="text-caption text-text-3">{label}</p>
      <p
        className={`text-v2-title font-bold tabular-nums ${
          tone === "low" ? "text-amber-text" : tone === "in" ? "text-green-text" : "text-text"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

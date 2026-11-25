"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import { useEffect, useState, type ReactNode } from "react";
import { cx } from "../cx";
import { ArrowUpIcon, CheckIcon, InfoIcon, PauseIcon, WifiOffIcon } from "../icons";
import { noBreak } from "../no-break";

/** How long the outbid announcement stays in its region before it clears (it is spoken by then). */
export const ANNOUNCE_MS = 3_000;

export type StatusLineProps =
  /** `paused`: DROP paused the drop (F06a Q2). */
  | { status: "notYet" | "practice" | "leading" | "ended" | "offline" | "paused" }
  /**
   * No line, but the announcement region stays mounted (F06a A3): the room has nothing to say for a moment (no user
   * state yet, or the server's two answers disagree), and becoming outbid next must still be announced.
   */
  | { status: "none" }
  /** Someone else leads now: their handle (`leaderHandle`). */
  | { status: "outbid"; by: string }
  /** C9a: the balance and the next bid's fee, both from `you`. */
  | { status: "topup"; balanceSantim: number; nextFeeSantim: number }
  /** C9b: `maxBids` is the drop's ladder length. */
  | { status: "allUsed"; maxBids: number }
  /** C9c: the user's daily limit (`you.dailyLimitSantim`). */
  | { status: "daily"; limitSantim: number }
  /** C9c for the monthly limit (`you.monthlyLimitSantim`; F06a Q1). */
  | { status: "monthly"; limitSantim: number };

type Status = StatusLineProps["status"];

const TONE = {
  outbid: "bg-outbid-bg text-outbid",
  leading: "bg-leading-bg text-leading",
  neutral: "text-v1-secondary",
} as const;

/**
 * Where the user stands (design-spec §3, principle 4): amber with an up arrow when outbid, green with a check when
 * leading, neutral with an info icon otherwise, wifi-off when offline. Amounts arrive in santim, each kept on one
 * line with its "ETB". Only *becoming* outbid is announced (TDD §9: phase changes, outbid and result, assertively) —
 * see {@link useOutbidAnnouncement}; the visible line itself is not a live region.
 */
export function StatusLine(props: StatusLineProps) {
  const t = useT("live");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));

  let tone: keyof typeof TONE = "neutral";
  let icon: ReactNode = <InfoIcon />;
  let text = "";
  switch (props.status) {
    case "none":
      break;
    case "notYet":
      text = t("notYet");
      break;
    case "practice":
      text = t("practiceStatus");
      break;
    case "leading":
      tone = "leading";
      icon = <CheckIcon />;
      text = t("leading");
      break;
    case "outbid":
      tone = "outbid";
      icon = <ArrowUpIcon />;
      text = t("outbid", { handle: props.by });
      break;
    case "topup":
      text = t("topupStatus", {
        balance: etb(props.balanceSantim),
        fee: etb(props.nextFeeSantim),
      });
      break;
    case "allUsed":
      text = t("allUsedStatus", { count: props.maxBids });
      break;
    case "daily":
      text = t("dailyStatus", { limit: etb(props.limitSantim) });
      break;
    case "monthly":
      text = t("monthlyStatus", { limit: etb(props.limitSantim) });
      break;
    case "ended":
      text = t("endedStatus");
      break;
    case "paused":
      icon = <PauseIcon />;
      text = t("pausedStatus");
      break;
    case "offline":
      // The offline grey is for icons only (3.3:1): the text stays v1-secondary.
      icon = <WifiOffIcon className="text-offline" />;
      text = t("offStatus");
      break;
  }
  const announcement = useOutbidAnnouncement(props.status, text);

  return (
    <div data-status={props.status}>
      {props.status === "none" ? null : (
        <p
          className={cx(
            "flex items-center gap-2 rounded-chip px-3 py-2 text-body font-bold",
            TONE[tone],
          )}
        >
          {icon}
          <span>{text}</span>
        </p>
      )}
      <span className="sr-only" aria-live="assertive" aria-atomic="true">
        {announcement}
      </span>
    </div>
  );
}

/**
 * The text for the always-mounted assertive region: the outbid line at the moment the user *becomes* outbid — from
 * leading, not yet, any status but outbid — and nothing otherwise. A new leader while still outbid, or outbid →
 * offline → outbid after a reconnect, says nothing new (the status didn't change; the line shows the new handle).
 * Mounting already outbid says nothing either (a region's first content isn't read). The text clears after
 * {@link ANNOUNCE_MS}, so browse mode reads the visible line once.
 */
function useOutbidAnnouncement(status: Status, text: string): string {
  // The last status that wasn't `offline`: a reconnect returns to it without a change.
  const [settled, setSettled] = useState<Status | null>(status === "offline" ? null : status);
  const [announcement, setAnnouncement] = useState("");
  if (status !== "offline" && status !== settled) {
    setSettled(status);
    setAnnouncement(status === "outbid" ? text : "");
  }
  useEffect(() => {
    if (!announcement) return;
    const id = setTimeout(() => setAnnouncement(""), ANNOUNCE_MS);
    return () => clearTimeout(id);
  }, [announcement]);
  return announcement;
}

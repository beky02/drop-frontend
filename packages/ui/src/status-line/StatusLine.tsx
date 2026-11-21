"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import type { ReactNode } from "react";
import { cx } from "../cx";
import { ArrowUpIcon, CheckIcon, InfoIcon, WifiOffIcon } from "../icons";

export type StatusLineProps =
  | { status: "notYet" | "practice" | "leading" | "ended" | "offline" }
  /** Someone else leads now: their handle (`leaderHandle`). */
  | { status: "outbid"; by: string }
  /** C9a: the balance and the next bid's fee, both from `you`. */
  | { status: "topup"; balanceSantim: number; nextFeeSantim: number }
  /** C9b: `maxBids` is the drop's ladder length. */
  | { status: "allUsed"; maxBids: number }
  /** C9c: the user's daily limit (`you.dailyLimitSantim`). */
  | { status: "daily"; limitSantim: number };

const TONE = {
  outbid: "bg-outbid-bg text-outbid",
  leading: "bg-leading-bg text-leading",
  neutral: "text-text-2",
} as const;

/**
 * Where the user stands (design-spec §3, principle 4): amber with an up arrow when outbid, green with a check when
 * leading, neutral with an info icon otherwise, wifi-off when offline. Amounts arrive in santim. Only the outbid line
 * is announced (TDD §9: phase changes, outbid and result, assertively): an always-mounted assertive region holds it
 * while outbid, and the visible line is hidden from screen readers meanwhile, so it is read once.
 */
export function StatusLine(props: StatusLineProps) {
  const t = useT("live");
  const etb = useFormatEtb();

  let tone: keyof typeof TONE = "neutral";
  let icon: ReactNode = <InfoIcon />;
  let text: string;
  switch (props.status) {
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
    case "ended":
      text = t("endedStatus");
      break;
    case "offline":
      // The offline grey is for icons only (3.3:1): the text stays text-2.
      icon = <WifiOffIcon className="text-offline" />;
      text = t("offStatus");
      break;
  }
  const outbid = props.status === "outbid";

  return (
    <div data-status={props.status}>
      <p
        aria-hidden={outbid || undefined}
        className={cx(
          "flex items-center gap-2 rounded-chip px-3 py-2 text-body font-bold",
          TONE[tone],
        )}
      >
        {icon}
        <span>{text}</span>
      </p>
      <span className="sr-only" aria-live="assertive" aria-atomic="true">
        {outbid ? text : ""}
      </span>
    </div>
  );
}

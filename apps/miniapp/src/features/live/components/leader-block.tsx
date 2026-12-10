"use client";

// Who leads, and what it means for this user (boards.md §4): the leader's avatar, "Leading now", the handle, the mask
// the API gave (else "Verified · number hidden", the kit's MaskedPhone), the drop's bid count, and the tone line — just
// joined (info), outbid (amber), leading (green), low (amber), all used. Every word from the server's two answers
// (room-state's tone; rule 2).
import { useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import { ArrowUpIcon, CheckIcon, InfoIcon, noBreak } from "@drop/ui";
import { Avatar, MaskedPhone } from "@drop/ui/kit";
import type { RoomTone } from "../room-state";

export interface Leader {
  handle: string;
  phoneMask: string | null;
  /** The user's own handle leads (both answers agree). */
  you: boolean;
  /** Practice (F35): the name shown as it is, in place of the handle or "You · handle". */
  name?: string;
  /** Practice (F35): the line under the name in place of the phone mask ("Practice bot"); null for none. */
  note?: string | null;
}

type Look = "info" | "amber" | "green";

const LOOKS: Record<Look, { box: string; line: string }> = {
  info: { box: "bg-white inset-shadow-ring-1", line: "text-indigo-2" },
  amber: { box: "bg-amber-tint", line: "text-amber-text" },
  green: { box: "bg-green-tint", line: "text-green-text" },
};

/** The card's colour for the tone (the board's three tones). */
export function lookOf(tone: RoomTone | null): Look {
  switch (tone?.kind) {
    case "outbid":
    case "low":
    case "limit":
      return "amber";
    case "leading":
      return "green";
    default:
      return "info";
  }
}

/**
 * The tone's words; null for a line that has no approved copy (phase 2's top-up line: money-copy §3, hidden). Shared
 * with the desktop room's banner (F106).
 */
export function useToneText(tone: RoomTone): string | null {
  const t = useT("liveRoom");
  const live = useT("live");
  const etb = useFormatEtb();
  switch (tone.kind) {
    case "joined":
      return t("lJoined", { fee: noBreak(etb(tone.feeSantim)) });
    case "outbid":
      return t("lOut");
    case "leading":
      return t("lLead");
    case "low":
      return tone.demo ? t("demoLow") : null;
    case "allUsed":
      return live("allUsedStatus", { count: tone.maxBids });
    case "limit":
      return live(tone.daily ? "dailyStatus" : "monthlyStatus", {
        limit: noBreak(etb(tone.limitSantim)),
      });
  }
}

function ToneLine({ tone }: { tone: RoomTone }) {
  const text = useToneText(tone);
  if (text === null) return null;
  const look = lookOf(tone);
  // Phase 1's demo-low line offers no action (no top-up, O30): the info icon, not the "bid back" arrow (review D7).
  const offersAction = !(tone.kind === "low" && tone.demo);
  const Icon =
    look === "green" ? CheckIcon : look === "amber" && offersAction ? ArrowUpIcon : InfoIcon;
  return (
    <p
      data-tone={tone.kind}
      className={`flex items-center gap-s-3 text-body-s font-bold ${LOOKS[look].line}`}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span>{text}</span>
    </p>
  );
}

export function LeaderBlock({
  leader,
  bidCount,
  tone,
}: {
  leader: Leader | null;
  bidCount: number;
  tone: RoomTone | null;
}) {
  const live = useT("live");
  const room = useT("liveRoom");
  const num = useFormatNumber();
  const look = LOOKS[lookOf(tone)];
  if (!leader && !tone) return null;
  return (
    <section
      aria-label={live("leaderLabel")}
      className={`rounded-v2-btn px-s-6 py-s-5 ${look.box}`}
    >
      {leader ? (
        <div className="flex items-center gap-s-5">
          <Avatar nickname={leader.name ?? leader.handle} size="lg" decorative />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-micro text-text-3">{live("leaderLabel")}</span>
            <span className="truncate text-body-l font-bold text-text">
              {/* The user's own lead: "You · Selam_42" (the board's `meName`); the rows keep "(you)". */}
              {leader.name ??
                (leader.you ? room("meName", { handle: leader.handle }) : leader.handle)}
            </span>
            {leader.note === undefined ? (
              <MaskedPhone phoneMask={leader.phoneMask} className="text-micro text-text-3" />
            ) : leader.note ? (
              <span className="text-micro text-text-3">{leader.note}</span>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-col items-end">
            <span className="text-body-l font-bold text-text tabular-nums">{num(bidCount)}</span>
            <span className="text-micro text-text-3">{live("bidsLabel", { count: bidCount })}</span>
          </div>
        </div>
      ) : null}
      {tone ? (
        <div className={leader ? "mt-s-5 border-t border-line-soft pt-s-5" : undefined}>
          <ToneLine tone={tone} />
        </div>
      ) : null}
    </section>
  );
}

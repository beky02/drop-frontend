"use client";

// The smart button as drawn (V2Me §1.2, V2MeStates; boards.md §2): a two-line link with an icon circle and a chevron.
// Mint in every state (F104 AC4, the owner's row 11 and desktop row 5: Me's one strong button), whichever step it is:
// claim, back to the live drop, phase 1's demo low, find a drop. `data-smart` names the step. The outbid button follows its drop (F26's slots and clock: the time left comes
// from the socket with the server's offset, never a REST snapshot) and, once the socket says the user leads again or
// the drop has ended, reads My drops again so the button moves on by the server's word.
import { queryKeys } from "@drop/api";
import { formatCountdown } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { NO_TIME, noBreak } from "@drop/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { dropHref } from "../../../lib/links";
import { ShellLink } from "../../../shell/shell-link";
import { useCardClock, useFollowedDrop } from "../../drops/live-clock";
import type { SmartButton } from "../smart-button";
import { ArrowUpIcon, ChatIcon, ChevronIcon, DropIcon, TrophyIcon } from "./me-icons";

/** Which step the button is (the owner's phase-1 order: claim → back to the live drop → demo low → find a drop). */
type Step = SmartButton["kind"];

/**
 * A drop that is over, by its status as well as by an end event: a snapshot after a reconnect can already be ended
 * while the `closed` it missed never comes (review L1; the room's `leaveFor` checks both). POSTPONED is V1's final
 * status (B25 stops producing it).
 */
const ENDED_STATUSES: ReadonlySet<string> = new Set([
  "CLOSED",
  "AWARDED",
  "NO_WINNER",
  "CANCELLED",
  "POSTPONED",
]);

/** Where the button sits: under the stats on the phone card; the desktop strip places it on the right (its class). */
type Place = { className?: string | undefined };

function Shape({
  href,
  step,
  icon,
  title,
  sub,
  className = "mt-s-5 min-h-16",
}: {
  href: string;
  step: Step;
  icon: ReactNode;
  title: string;
  sub: string;
} & Place) {
  return (
    <ShellLink
      href={href}
      data-smart={step}
      className={`flex items-center gap-s-5 rounded-v2-card bg-mint px-s-5 py-s-4 text-text focus-ring active:bg-mint-pressed ${className}`}
    >
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-text/12"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body-l font-bold">{title}</span>
        <span className="block text-micro">{sub}</span>
      </span>
      <ChevronIcon size={20} />
    </ShellLink>
  );
}

function OutbidButton({
  dropId,
  code,
  productName,
  className,
}: {
  dropId: string;
  code: string;
  productName: string;
} & Place) {
  const t = useT("meSmartButton");
  const queryClient = useQueryClient();
  const { ref, live, followed } = useFollowedDrop(dropId);
  const { remainingMs, stale } = useCardClock(dropId, live, followed);
  // The socket says the user leads again, or the drop is over (an end event or an ended status): My drops is read
  // again (never patched).
  const ended = live.end !== null || (live.status !== null && ENDED_STATUSES.has(live.status));
  const moved = followed && (live.you?.isLeader === true || ended);
  useEffect(() => {
    if (moved) void queryClient.invalidateQueries({ queryKey: queryKeys.myDrops("active") });
  }, [moved, queryClient]);
  return (
    <div ref={ref}>
      <Shape
        href={dropHref("/drop/live", { id: dropId, code }) ?? "/drops/"}
        step="outbid"
        className={className}
        icon={<ArrowUpIcon size={20} />}
        title={t("outbid")}
        sub={t("outbidSub", {
          product: productName,
          // A frozen value (slot lost, page hidden) is never shown as a live clock (TDD §9; review L4).
          time: remainingMs === null || stale ? NO_TIME : formatCountdown(remainingMs),
        })}
      />
    </div>
  );
}

/**
 * The claim's line by its status, as the claim pages say it (F30e, 0.13.26): Claim your prize while the details wait
 * on the winner, G7's "We couldn't reach you" when the calls failed, then H6's own steps while it waits on DROP (the
 * call, the delivery). The link is the claim's: `/claim` sends each status to its page.
 */
function useClaimLine(button: Extract<SmartButton, { kind: "claim" }>) {
  const t = useT("meSmartButton");
  const all = useT();
  switch (button.status) {
    case "UNCLAIMED":
      return { title: t("claim"), sub: t("claimSub", { product: button.productName }) };
    case "UNREACHABLE":
      return { title: all("states.urTitle"), sub: button.productName };
    case "DETAILS_CONFIRMED":
    case "CALLING":
    case "CALLBACK_REQUESTED":
      return { title: all("claimStatus.c2"), sub: button.productName };
    case "DELIVERY_AGREED":
    case "OUT_FOR_DELIVERY":
      return { title: all("claimStatus.c3"), sub: button.productName };
    default:
      // A status this app wasn't synced to (the API ships first): the claim's own line; `/claim` routes it (review Q6).
      return { title: t("claim"), sub: button.productName };
  }
}

function ClaimButton({
  button,
  className,
}: { button: Extract<SmartButton, { kind: "claim" }> } & Place) {
  const { title, sub } = useClaimLine(button);
  return (
    <Shape
      href={
        dropHref("/claim", { id: button.dropId, code: button.code }) ?? "/me/drops/?tab=finished"
      }
      step="claim"
      className={className}
      icon={<TrophyIcon size={20} />}
      title={title}
      sub={sub}
    />
  );
}

export function SmartButtonLink({ button, className }: { button: SmartButton } & Place) {
  const t = useT("meSmartButton");
  const etb = useFormatEtb();
  switch (button.kind) {
    case "claim":
      return <ClaimButton button={button} className={className} />;
    case "outbid":
      return (
        <OutbidButton
          dropId={button.dropId}
          code={button.code}
          productName={button.productName}
          className={className}
        />
      );
    case "demoLow":
      return (
        <Shape
          href="/help/"
          step="demoLow"
          className={className}
          icon={<ChatIcon size={20} />}
          title={t("demoLow")}
          sub={t("demoLowSub")}
        />
      );
    case "find":
      return (
        <Shape
          href="/drops/"
          step="find"
          className={className}
          icon={<DropIcon size={20} />}
          title={t("find")}
          sub={t("findSub", { balance: noBreak(etb(button.balanceSantim)) })}
        />
      );
  }
}

"use client";

// The bid button in every state of 03-flows §6b (boards.md §7.4): the price on the button (rule 7), locked with a
// spinner while the server decides ("Placing bid…", then "Still checking your bid…": O26), "You're leading" in green,
// phase 1's disabled "Not enough demo balance", and the states that offer nothing. Only `ready` / `back` (and phase
// 2's top-up) can be tapped; the rest stay focusable with `aria-disabled`. A second tap within the latch does nothing.
import { useFormatEtb, useT } from "@drop/i18n";
import { CheckIcon, Spinner, TAP_LATCH_MS, noBreak } from "@drop/ui";
import { useRef, type ReactNode } from "react";
import type { RoomButton } from "../room-state";

type Biddable = Extract<RoomButton, { state: "ready" | "back" }>;

/** How the button looks in a state (each layout draws its own colours). */
export type Look = "go" | "busy" | "leading" | "off";

const LOOKS: Record<Look, string> = {
  go: "bg-mint text-text active:bg-mint-pressed",
  busy: "bg-mint text-text",
  leading: "border-2 border-green-text bg-green-tint text-green-text",
  off: "bg-disabled-bg text-disabled-text",
};

/** The button's words, look and icon in every state (shared with the desktop room's button, F106). */
export function useBidLabel(
  button: RoomButton,
  bidLabel: string | undefined,
): { label: string; look: Look; icon: ReactNode } {
  const t = useT("live");
  const room = useT("liveRoom");
  const etb = useFormatEtb();
  const fee = (santim: number) => noBreak(etb(santim));
  switch (button.state) {
    case "ready":
      return {
        label: bidLabel ?? t("bid", { fee: fee(button.feeSantim) }),
        look: "go",
        icon: null,
      };
    case "back":
      return {
        label: bidLabel ?? t("bidBack", { fee: fee(button.feeSantim) }),
        look: "go",
        icon: null,
      };
    case "sending":
      return { label: t("loading"), look: "busy", icon: <Spinner className="size-4" /> };
    case "checking":
      return { label: room("checking"), look: "busy", icon: <Spinner className="size-4" /> };
    case "leading":
      return { label: t("leading"), look: "leading", icon: <CheckIcon className="size-4.5" /> };
    case "demoLow":
      return { label: room("demoLowBtn"), look: "off", icon: null };
    case "allused":
      return { label: t("allUsedBtn", { count: button.maxBids }), look: "off", icon: null };
    case "daily":
      return { label: t("dailyBtn"), look: "off", icon: null };
    case "monthly":
      return { label: t("monthlyBtn"), look: "off", icon: null };
    case "off":
      return { label: t("offBtn"), look: "off", icon: null };
    case "paused":
      return { label: t("pausedBtn"), look: "off", icon: null };
    case "ended":
      return { label: t("ended"), look: "off", icon: null };
    case "syncing":
      return { label: t("syncing"), look: "off", icon: <Spinner className="size-4" /> };
    case "topup":
      // Phase 2 only (`flags.topup`): the amount the button names, else nothing to tap.
      return "amountSantim" in button
        ? {
            label: t("topupAmountBtn", { amount: fee(button.amountSantim) }),
            look: "go",
            icon: null,
          }
        : { label: t("topupBtn"), look: "off", icon: null };
  }
}

/**
 * What a tap does in the button's state (shared with the desktop room's button, F106): only `ready` / `back` bid, and
 * phase 2's top-up opens; a second tap within the latch does nothing.
 */
export function useBidTap(
  button: RoomButton,
  onBid: (button: Biddable) => void,
  onTopup: ((amountSantim: number) => void) | undefined,
) {
  const lastTap = useRef(0);
  const biddable = button.state === "ready" || button.state === "back";
  const topup = button.state === "topup" && "amountSantim" in button && onTopup !== undefined;
  const busy = button.state === "sending" || button.state === "checking";
  const tap = () => {
    const now = Date.now();
    if (now - lastTap.current < TAP_LATCH_MS) return;
    lastTap.current = now;
    if (biddable) onBid(button);
    else if (topup && "amountSantim" in button) onTopup?.(button.amountSantim);
  };
  return { tap, biddable, topup, busy };
}

export function BidButton({
  button,
  onBid,
  onTopup,
  bidLabel,
}: {
  button: RoomButton;
  onBid: (button: Biddable) => void;
  onTopup?: (amountSantim: number) => void;
  /** The label of a bid that costs nothing (practice: "Bid · practice"), in place of the fee's. */
  bidLabel?: string;
}) {
  const { label, look, icon } = useBidLabel(button, bidLabel);
  const { tap, biddable, topup, busy } = useBidTap(button, onBid, onTopup);
  return (
    <button
      type="button"
      data-state={button.state}
      aria-disabled={biddable || topup ? undefined : true}
      aria-busy={busy || undefined}
      onClick={tap}
      className={`flex min-h-btn-h w-full items-center justify-center gap-s-4 rounded-v2-card px-s-6 text-body-l font-bold focus-ring transition-colors duration-fast ease-standard ${LOOKS[look]}`}
    >
      {icon ? <span aria-hidden="true">{icon}</span> : null}
      <span>{label}</span>
    </button>
  );
}

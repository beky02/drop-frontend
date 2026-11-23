"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import type { ReactNode } from "react";
import { useTapLatch } from "../button/use-tap-latch";
import { cx } from "../cx";
import { CheckIcon, LockIcon, PauseIcon, PlusIcon, RefreshIcon, Spinner } from "../icons";

export type BidButtonProps =
  /**
   * "Bid · ETB 2" / outbid "Bid back · ETB 10": the next bid's fee (`you.nextFeeSantim`). `free`: a free bid token
   * pays it — "Bid · free bid", never "ETB 0" (the caller's hint names the fee the balance pays without one).
   */
  | { state: "ready" | "back"; feeSantim: number; free?: boolean; onBid: () => void }
  /** Waiting for the `201`/`409`: locked, spinner, "Placing bid…" (C2). */
  | { state: "sending" }
  /** The server says you lead (`you.isLeader`): locked — no outbidding yourself. */
  | { state: "leading" }
  /** The balance is short (C9a): "Top up ETB 100 to bid", the amount the user picked. */
  | { state: "topup"; amountSantim: number; onTopup: () => void; paused?: false }
  /** The final phase: no top-ups (design-spec §8.6), so the top-up button can't be tapped. */
  | { state: "topup"; paused: true }
  /** Every bid of the drop's ladder is used (C9b); `maxBids` is the ladder's length. */
  | { state: "allused"; maxBids: number }
  /** The daily limit is reached (C9c). */
  | { state: "daily" }
  /** The monthly limit is reached (C9c's look; F06a Q1). */
  | { state: "monthly" }
  /** The socket is stale (C10). */
  | { state: "off" }
  /**
   * A snapshot has come but not the user's own state yet (`you` or `GET /drops/{id}/me`): locked, spinner, "Checking
   * your bids…" — never "Placing bid…", since nothing is in flight (F06a Q2). Only until the first user state.
   */
  | { state: "syncing" }
  /** The drop is PAUSED by DROP: bids are refused (`NOT_LIVE`) until it resumes (F06a Q2). */
  | { state: "paused" }
  /** The clock hit zero or the drop closed (C8). */
  | { state: "ended" }
  /** The practice drop (A5b): nothing is charged, so no amount. */
  | { state: "practice"; onBid: () => void };

type Look = "mint" | "busy" | "leading" | "dark" | "grey";

const LOOK = {
  mint: "bg-mint text-indigo",
  busy: "bg-mint-busy text-indigo",
  leading: "border-2 border-leading bg-white text-leading",
  dark: "bg-indigo text-white",
  grey: "bg-line text-text-2",
} as const;

/**
 * The live room's one big button (design-spec §3, TDD §9): its price on every state that charges, locked from the
 * tap until the server answers. One `<button>` in every state, so it keeps focus and its tap latch as the state
 * changes: a second tap before the state changes does nothing (the {@link useTapLatch} window covers the moment
 * before the caller sets `sending`, and `sending` blocks until the answer). Not tappable = `aria-disabled`, never
 * `disabled`. The caller decides the state from the server (`useLiveDrop`, the bid response) — never from the tap.
 */
export function BidButton(props: BidButtonProps) {
  const t = useT("live");
  const etb = useFormatEtb();

  let look: Look = "grey";
  let label: ReactNode;
  let icon: ReactNode = null;
  let action: (() => void) | undefined;
  switch (props.state) {
    case "ready":
    case "back":
      look = "mint";
      {
        // Formatted either way: a fee that isn't integer santim throws, free or not.
        const fee = etb(props.feeSantim);
        if (props.free) label = t(props.state === "ready" ? "bidFree" : "bidBackFree");
        else label = t(props.state === "ready" ? "bid" : "bidBack", { fee });
      }
      action = props.onBid;
      break;
    case "practice":
      look = "mint";
      label = t("bidPractice");
      action = props.onBid;
      break;
    case "sending":
      look = "busy";
      label = t("loading");
      icon = <Spinner />;
      break;
    case "leading":
      look = "leading";
      label = t("leading");
      icon = <CheckIcon />;
      break;
    case "topup":
      if (props.paused) {
        icon = <LockIcon />; // locked like every other state the user can't act on (design-match D6)
        label = t("topupBtn");
      } else {
        icon = <PlusIcon />;
        look = "dark";
        label = t("topupAmountBtn", { amount: etb(props.amountSantim) });
        action = props.onTopup;
      }
      break;
    case "allused":
      label = t("allUsedBtn", { count: props.maxBids });
      icon = <LockIcon />;
      break;
    case "daily":
      label = t("dailyBtn");
      icon = <LockIcon />;
      break;
    case "monthly":
      label = t("monthlyBtn");
      icon = <LockIcon />;
      break;
    case "off":
      label = t("offBtn");
      icon = <RefreshIcon />;
      break;
    case "syncing":
      label = t("syncing");
      icon = <Spinner />;
      break;
    case "paused":
      label = t("pausedBtn");
      icon = <PauseIcon />;
      break;
    case "ended":
      label = t("ended");
      break;
    default: {
      // A state added to the union without a case here fails typecheck, never renders a nameless button.
      const unknown: never = props;
      throw new Error(`BidButton: no look for ${JSON.stringify(unknown)}`);
    }
  }

  const busy = props.state === "sending" || props.state === "syncing";
  const blocked = action === undefined;
  const tap = useTapLatch(action, blocked);

  return (
    <button
      type="button"
      onClick={tap}
      data-state={props.state}
      aria-busy={busy || undefined}
      aria-disabled={blocked || undefined}
      className={cx(
        "inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-btn px-5 text-body font-bold",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo",
        LOOK[look],
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

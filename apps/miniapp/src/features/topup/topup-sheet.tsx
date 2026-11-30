"use client";

import { walletQuery } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { AmountChips, Sheet, SheetRows, States, noBreak } from "@drop/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { api as appApi } from "../../lib/api";
import { wholeEtbToSantim } from "../limits/limit-input";
import {
  TOPUP_MAX_SANTIM,
  TOPUP_MIN_SANTIM,
  TOPUP_PRESETS_SANTIM,
  chipFor,
  chipsWithin,
  topupLimit,
} from "./amounts";
import { useTopupFlow, type TopupFlowDeps } from "./use-topup-flow";

/**
 * B2–B4 and G4 (F07b): the top-up sheet. B2 picks an amount — a chip within the server's room or a whole amount typed
 * in birr — says a top-up can't be returned to telebirr (contract), and pays exactly that amount through telebirr's own
 * sheet (B3). Only the server's PAID shows B4, with the order's amount and balance; FAILED or EXPIRED shows G4, whose
 * "Change amount" comes back here. The parent owns `open`; the flow lives as long as this component, so a top-up that
 * is still running when the sheet opens again shows as running.
 */
export function TopupSheet({
  open,
  onClose,
  neededSantim,
  signedIn,
  onPaid,
  returnFocus,
  finalPhase = false,
  deps = {},
}: {
  open: boolean;
  onClose: () => void;
  /** Where focus goes on close when what opened the sheet is gone (the card's button, removed by a new balance). */
  returnFocus?: () => HTMLElement | null | undefined;
  /** What the opening screen says is missing: the chip selected at first is the smallest that covers it. */
  neededSantim?: number;
  signedIn: boolean;
  /** The server said PAID: the opening screen reads what moved. */
  onPaid?: () => void;
  /**
   * The live room is in its final phase (design-spec §8.6, F06c D5): no top-up is offered, only the paused line, as
   * after the server's TOPUP_CLOSED_FINAL_PHASE. A running top-up finishes, and a kept order can still be checked.
   */
  finalPhase?: boolean;
  deps?: TopupFlowDeps;
}) {
  const t = useT();
  const etb = useFormatEtb();
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const wallet = useQuery({ ...walletQuery(deps.api ?? appApi), enabled: signedIn });
  const shownRef = useRef(open);
  const refetchWallet = wallet.refetch;
  useEffect(() => {
    shownRef.current = open;
    // Each opening reads the room again: the screen under it may have been open for minutes, and the room moves
    // with open orders and refunds (contract: "the room can change before the create").
    if (open && signedIn) void refetchWallet();
  }, [open, signedIn, refetchWallet]);
  const flow = useTopupFlow({ signedIn, shown: () => shownRef.current, onPaid, deps });
  /** The chip tapped on this opening; until then the one for `neededSantim`. */
  const [chip, setChip] = useState<number | null>(null);
  const [typed, setTyped] = useState("");

  // Each opening starts on B2 with the need's chip, unless a top-up is still running (its own amount shows).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && !flow.busy) {
      setChip(null);
      setTyped("");
      flow.pick();
    }
  }

  // Before `/wallet` answers the server's 409 still guards the room; the chips are the presets until then, and no room
  // is ever stated that the server didn't give (review M1).
  const roomKnown = wallet.data !== undefined && Number.isSafeInteger(wallet.data.topupRoomSantim);
  const limit = roomKnown ? topupLimit(wallet.data!.topupRoomSantim) : TOPUP_MAX_SANTIM;
  const full = roomKnown && limit === 0;
  const chips = chipsWithin(TOPUP_PRESETS_SANTIM, limit);
  const range = { min: noBreak(etb(TOPUP_MIN_SANTIM)), max: noBreak(etb(limit)) };

  const typedSantim = typed.trim() === "" ? null : wholeEtbToSantim(typed);
  const typedProblem =
    typed.trim() === ""
      ? null
      : typedSantim === null || typedSantim < TOPUP_MIN_SANTIM
        ? "invalid"
        : typedSantim > limit
          ? "over"
          : null;
  const picked = chip !== null && chips.includes(chip) ? chip : chipFor(neededSantim, chips);
  const amount = typed.trim() !== "" ? (typedProblem === null ? typedSantim : null) : picked;
  const { state, action, kept, busy } = flow;
  /** The amount can't change while a top-up runs or an order waits (F03a money M3): the button then only checks. */
  const locked = busy || kept !== null;
  /** The final phase, the room's or the server's refusal: no offer beside "paused" (design-spec §8.6; review D3). */
  const paused =
    !busy && !action && state.step === "pick" && (finalPhase || state.note === "final");
  const offer = !full && !paused;

  const label = action?.check
    ? t("join.topupCheck")
    : action
      ? t("topup.pay", { amount: etb(action.amountSantim) })
      : amount !== null
        ? t("topup.pay", { amount: etb(amount) })
        : t("topup.pick");
  const pay = () => {
    // What this render's label said: "Check again" only checks, a priced label orders that amount.
    if (action?.check && kept) void flow.check(kept);
    else if (!action && amount !== null) void flow.start(amount);
  };

  const capLine = (roomSantim: number) => {
    const most = topupLimit(roomSantim);
    return most > 0 ? t("topup.cap", { amount: noBreak(etb(most)) }) : t("topup.full");
  };
  const status = busy
    ? action?.check
      ? t("common.busy")
      : t("topup.waiting")
    : paused
      ? t("live.finalTopupPaused")
      : state.step !== "pick" || !state.note
        ? null
        : state.note === "pending"
          ? t("join.topupPending")
          : state.note === "cap"
            ? // The field's own alert says it while the typed amount is over: not twice (review A4).
              typedProblem === null
              ? capLine(state.roomSantim)
              : null
            : state.note === "final"
              ? t("live.finalTopupPaused")
              : state.note === "paidWaiting"
                ? t("topup.paidWaiting", { amount: noBreak(etb(state.amountSantim)) })
                : t("join.topupError");
  // The refusals read in the warning colour; the waits (busy, pending, paid but waiting) don't.
  const warning =
    paused ||
    (!busy &&
      state.step === "pick" &&
      (state.note === "error" || state.note === "cap" || state.note === "final"));

  const done = state.step === "done";
  return (
    <>
      <Sheet
        open={open && state.step !== "failed"}
        onClose={onClose}
        returnFocus={returnFocus}
        // "paused" is its own step: the offer it removes may have had focus, so the title takes it (review A1).
        step={paused ? "paused" : state.step}
        title={done ? t("topup.doneTitle") : t("topup.title")}
        primary={
          done
            ? { label: t("topup.done"), onClick: onClose }
            : !offer && !action
              ? undefined
              : {
                  label,
                  onClick: pay,
                  busy,
                  busyLabel: t("common.busy"),
                  // No amount to order yet: the button says so and does nothing (review Q4).
                  disabled: !action && amount === null,
                }
        }
        secondary={done ? undefined : { label: t("common.notNow"), onClick: onClose }}
      >
        {done ? (
          <p className="text-v2-para text-text-2">
            {t("topup.added", {
              amount: noBreak(etb(state.amountSantim)),
              balance: noBreak(etb(state.balanceSantim)),
            })}
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {wallet.data ? (
              <SheetRows
                rows={[
                  { label: t("topup.balance"), value: noBreak(etb(wallet.data.balanceSantim)) },
                ]}
              />
            ) : null}
            {offer ? (
              <>
                {chips.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {/* The chips' visible label; the group is named by the same words (review A2). */}
                    <p aria-hidden="true" className="text-caption font-bold text-indigo">
                      {t("topup.pick")}
                    </p>
                    <AmountChips
                      label={t("topup.pick")}
                      amountsSantim={chips}
                      value={typed.trim() === "" ? (action?.amountSantim ?? picked) : null}
                      onChange={(value) => {
                        setChip(value);
                        setTyped("");
                      }}
                      disabled={locked}
                    />
                  </div>
                ) : null}
                <div className="flex flex-col gap-1">
                  <label htmlFor={inputId} className="text-caption font-bold text-indigo">
                    {t("topup.custom")}
                  </label>
                  <input
                    id={inputId}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={typed}
                    disabled={locked}
                    onChange={(event) => setTyped(event.target.value)}
                    aria-invalid={typedProblem !== null || undefined}
                    aria-describedby={`${hintId} ${errorId}`}
                    className="min-h-12 rounded-v2-btn border-2 border-text-3 bg-white px-4 text-v2-title text-indigo tabular-nums focus-visible:border-indigo focus-visible:outline-none disabled:border-line disabled:text-text-3 aria-invalid:border-amber-text"
                  />
                  <p id={hintId} className="text-caption text-text-3">
                    {t("topup.range", range)}
                  </p>
                  {/* Always in the tree, so a refusal is read when its text arrives. */}
                  <p id={errorId} role="alert" className="text-caption text-amber-text">
                    {typedProblem === "over" && roomKnown
                      ? capLine(wallet.data!.topupRoomSantim)
                      : typedProblem !== null
                        ? t("topup.invalid", range)
                        : null}
                  </p>
                </div>
              </>
            ) : null}
            <p className="text-caption text-text-3">{full ? t("topup.full") : t("topup.note")}</p>
            {/* Always in the tree: the answer after the tap is read out. */}
            <p
              role="status"
              className={warning ? "text-caption text-amber-text" : "text-caption text-text-3"}
            >
              {status}
            </p>
          </div>
        )}
      </Sheet>
      {state.step === "failed" ? (
        <States
          state="paymentFailed"
          open={open}
          onClose={onClose}
          returnFocus={returnFocus}
          amountSantim={state.amountSantim}
          // The server's balance, as `/wallet` last said it (G4's Balance row; F39): never a figure worked out here.
          balanceSantim={wallet.data?.balanceSantim ?? null}
          retryBusy={busy}
          // No priced retry in the live room's final phase (design-spec §8.6, review M1): only Change amount, whose B2
          // says why. A retry already running keeps its button.
          onRetry={finalPhase && !busy ? undefined : () => void flow.start(state.amountSantim)}
          onChangeAmount={() => {
            // Back to B2 with that amount: its chip, else typed in whole birr — read off its formatted amount, so no
            // division on a money path (review Q3).
            if (chips.includes(state.amountSantim)) {
              setChip(state.amountSantim);
              setTyped("");
            } else {
              const birr = /^ETB ([\d,]+)$/.exec(etb(state.amountSantim))?.[1];
              if (birr) setTyped(birr.replaceAll(",", ""));
            }
            flow.pick();
          }}
        />
      ) : null}
    </>
  );
}

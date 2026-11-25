"use client";

import type { Schemas } from "@drop/api";
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { AmountChips, Sheet, SheetRows, Switch, noBreak } from "@drop/ui";
import { useState, type ReactNode } from "react";
import type { JoinView } from "./join-view";

type Drop = Schemas["DropDetail"];
type PayView = Extract<JoinView, { view: "pay" }>;
type LowView = Extract<JoinView, { view: "low" }>;

/**
 * A line under the rows that may change while the sheet is open. The status region is always in the tree (never
 * `display: none`, F04a review A1), so a new line is read out.
 */
function SheetNote({
  children,
  spoken,
  tone = "info",
}: {
  children: ReactNode;
  /** Read out where there is no line to show: the wait, or what the button changed into (F04d review A1, A3). */
  spoken?: ReactNode;
  tone?: "info" | "warning";
}) {
  return (
    // A refusal (a limit, a failed save) reads in the warning colour, so it isn't mistaken for small print (review D2).
    <p
      role="status"
      className={tone === "warning" ? "text-small text-outbid" : "text-small text-v1-secondary"}
    >
      {children ? (
        <span className="mt-3 block">{children}</span>
      ) : spoken ? (
        <span className="sr-only">{spoken}</span>
      ) : null}
    </p>
  );
}

export interface JoinSheetProps {
  drop: Drop;
  /** Which step shows: A4 (`pay`), A4b (`low`) or the Joined sheet. */
  view: PayView | LowView | { view: "joined" };
  wallet: Schemas["Wallet"] | undefined;
  me: Schemas["Me"] | undefined;
  /** The join is waiting for the server (A4's button). */
  payBusy: boolean;
  /** The top-up or the re-join after it is waiting (A4b's button and chips). */
  lowBusy: boolean;
  /** A4b's chips: the presets within the server's room. None → no top-up is offered (F07b, gate Q4 c). */
  lowChips: readonly number[];
  /** The most one top-up may be now (`topupLimit`), for BALANCE_CAP's line; 0 when not even ETB 1 fits. */
  roomSantim: number;
  /** An order telebirr may still pay: A4b's button only checks it, and its amount is `view.amountSantim`. */
  checkOnly: boolean;
  /** The button's top-up is this screen's, so the join follows it: only then does A4b promise that. */
  joinsAfter: boolean;
  sms: {
    set: (on: boolean) => void;
    isPending: boolean;
    saved: boolean | undefined;
    isError: boolean;
  };
  onPay: () => void;
  onLimits: () => void;
  onAmount: (amountSantim: number) => void;
  onTopUp: () => void;
  onWaiting: () => void;
  onOther: () => void;
  onClose: () => void;
  /** Where focus goes on close when what opened the sheet is gone (the bar's current button or link). */
  returnFocus: () => HTMLElement | null | undefined;
}

/**
 * The join flow's one sheet: A4, A4b and the Joined sheet are steps of the same dialog (`step`), so going from one to
 * the next keeps focus in it and moves it to the new title. Every amount arrives in santim from the API and is
 * formatted here; nothing is shown as done before the server says so.
 */
export function JoinSheet(props: JoinSheetProps) {
  const t = useT();
  const format = useFormatEtb();
  // Amounts in the rows and notes never split from their "ETB" (design-match D2); a button label is one line anyway,
  // and keeps plain spaces.
  const etb = (santim: number) => noBreak(format(santim));
  const formatDate = useFormatDate();
  const { drop, view } = props;
  // Whether A4b's button has been held by an order or a wait: what it then turns into is read out (review A1).
  const [wasHeld, setWasHeld] = useState(false);
  const held = view.view === "low" && (props.lowBusy || props.checkOnly);
  if (held && !wasHeld) setWasHeld(true);
  if (view.view !== "low" && wasHeld) setWasHeld(false);
  const fee = drop.entryFeeSantim;
  const ladder = drop.ladderSantim;
  const first = ladder[0]!;
  const last = ladder[ladder.length - 1]!;
  // "ETB 2 to ETB 40": two amounts in words, never a bare "–" (a11y A7).
  const range = first === last ? etb(first) : t("join.range", { from: etb(first), to: etb(last) });

  const content =
    view.view === "pay" ? payStep() : view.view === "low" ? lowStep(view) : joinedStep();

  return (
    <Sheet
      open
      step={view.view}
      onClose={props.onClose}
      returnFocus={props.returnFocus}
      {...content.sheet}
    >
      {content.body}
    </Sheet>
  );

  /**
   * A4 (design-spec §4): the entry fee, the balance before → after (the wallet's balance minus the fee — a preview of
   * the charge, shown only when the balance covers it), each bid's range and the worst case, then "Pay ETB 10 & join".
   * At 0 (§8.5) there is no entry or balance row and the button reads "Join drop · Free".
   */
  function payStep() {
    const { wallet, me } = props;
    const note = (view as PayView).note;
    const free = fee === 0;
    const balance = wallet?.balanceSantim;
    const balanceRow =
      balance === undefined
        ? []
        : [
            {
              label: t("join.from"),
              value:
                balance >= fee
                  ? t.rich("join.balanceAfter", {
                      before: etb(balance),
                      after: etb(balance - fee),
                      arrow: (chunks) => <span aria-hidden="true">{chunks}</span>,
                      sr: (chunks) => <span className="sr-only">{chunks}</span>,
                    })
                  : etb(balance),
            },
          ];
    const rows = free
      ? [{ label: t("join.later"), value: range }]
      : [
          { label: t("join.entry"), value: etb(fee) },
          ...balanceRow,
          { label: t("join.later"), value: range },
        ];
    const limitReached = note === "daily" || note === "monthly";
    const limits = me?.limits;
    const noteText =
      note === "daily" && limits
        ? t("live.dailyStatus", { limit: etb(limits.dailyLimitSantim) })
        : note === "monthly" && limits
          ? t("join.monthlyStatus", { limit: etb(limits.monthlyLimitSantim) })
          : limitReached
            ? t("join.limitFallback")
            : note === "failed"
              ? t("join.failed")
              : null;
    return {
      sheet: {
        title: free ? t("join.freeTitle") : t("join.payTitle"),
        primary: limitReached
          ? { label: t("live.dailyLink"), onClick: props.onLimits }
          : {
              label: free ? t("detail.ctaFree") : t("join.payBtn", { fee: format(fee) }),
              onClick: props.onPay,
              busy: props.payBusy,
              busyLabel: t("common.busy"),
            },
        secondary: { label: t("common.notNow"), onClick: props.onClose },
      },
      body: (
        <>
          <SheetRows rows={rows} />
          <p className="mt-3 text-small text-v1-secondary">
            {free
              ? t("join.noteFree", { max: etb(drop.maxSpendSantim) })
              : t("join.note", { fee: etb(fee), max: etb(drop.maxSpendSantim) })}
          </p>
          <SheetNote key="status" tone="warning">
            {noteText}
          </SheetNote>
        </>
      ),
    };
  }

  /**
   * A4b (design-spec §4): after the server's `INSUFFICIENT_FUNDS` — the entry fee, the balance, "You need ETB 4 more"
   * (the answer's `shortfallSantim`), the amount chips (preselected to the shortfall rounded up) and "Top up ETB 50 &
   * join", which tops up through telebirr and joins again with the same key. The chips lock while it runs.
   */
  function lowStep(low: LowView) {
    const pending = props.checkOnly;
    // The 409's shortfall, only while it still holds for the balance shown beside it. A newer balance never gets an
    // older "You need", and the app doesn't work out one of its own (money M2).
    const shortfall =
      low.shortfallSantim !== undefined &&
      (!props.wallet || props.wallet.balanceSantim + low.shortfallSantim === fee)
        ? low.shortfallSantim
        : undefined;
    const rows = [
      { label: t("join.entry"), value: etb(fee) },
      ...(props.wallet
        ? [{ label: t("join.balance"), value: etb(props.wallet.balanceSantim) }]
        : []),
      ...(shortfall === undefined
        ? []
        : [
            {
              label: t("join.need"),
              value: t("join.needVal", { amount: etb(shortfall) }),
              tone: "strong" as const,
            },
          ]),
    ];
    // No chip fits the room and nothing runs or waits: no new top-up (contract), and A4b says so.
    const full = props.lowChips.length === 0 && !pending && !props.lowBusy;
    const label = pending
      ? t("join.topupCheck")
      : t("join.lowBtn", { amount: format(low.amountSantim) });
    const capLine =
      props.roomSantim > 0 && !full
        ? t("topup.cap", { amount: noBreak(etb(props.roomSantim)) })
        : t("topup.full");
    // Empty of the last outcome while it waits, so an outcome that repeats is still a change (review A3).
    const noteText = props.lowBusy
      ? null
      : pending
        ? t("join.topupPending")
        : full || low.note === "topupCap"
          ? capLine
          : low.note === "topupError"
            ? t("join.topupError")
            : null;
    const spoken = props.lowBusy ? t("common.busy") : wasHeld ? label : null;
    return {
      sheet: {
        title: t("join.lowTitle"),
        // While an order telebirr may still pay is pending, the button only checks it (review M1): no price, no
        // second order.
        primary: full
          ? undefined
          : { label, onClick: props.onTopUp, busy: props.lowBusy, busyLabel: t("common.busy") },
        secondary: { label: t("common.notNow"), onClick: props.onClose },
      },
      body: (
        <>
          <SheetRows rows={rows} />
          {full ? null : (
            <>
              {/* The chips' visible label (design copy); the group is named by the same words. */}
              <p aria-hidden="true" className="mt-4 text-small font-bold text-indigo">
                {t("join.lowPick")}
              </p>
              <div className="mt-2">
                <AmountChips
                  label={t("join.lowPick")}
                  amountsSantim={props.lowChips}
                  value={low.amountSantim}
                  onChange={props.onAmount}
                  disabled={props.lowBusy || pending}
                />
              </div>
            </>
          )}
          {props.joinsAfter && !full ? (
            <p className="mt-3 text-small text-v1-secondary">
              {t("join.lowNote", { fee: etb(fee) })}
            </p>
          ) : null}
          <SheetNote
            key="status"
            spoken={spoken}
            tone={!pending && (full || low.note !== undefined) ? "warning" : "info"}
          >
            {noteText}
          </SheetNote>
        </>
      ),
    };
  }

  /**
   * The Joined sheet (design-spec §4 A4 "Then Joined sheet"): when it starts, the reminders `/me` says are on, and the
   * SMS switch, which shows the server's value and asks through `PATCH /me/preferences`.
   */
  function joinedStep() {
    const { me, sms } = props;
    const when = formatDate(drop.startAt, "startsAt");
    // Only what /me says: no promise to remind before it has answered (review Q6).
    const reminders = me?.preferences.remindersEnabled === true;
    const smsOn = sms.saved ?? me?.preferences.smsReminders;
    return {
      sheet: {
        title: t("join.inTitle"),
        primary: { label: t("join.toWaiting"), onClick: props.onWaiting },
        secondary: { label: t("join.other"), onClick: props.onOther },
      },
      body: (
        <>
          <p className="text-body text-v1-secondary">
            {reminders ? t("join.inBody", { when }) : t("join.inBodyNoReminders", { when })}
          </p>
          {reminders ? (
            <div className="mt-4">
              <SheetRows
                rows={[
                  { label: t("join.r15"), value: t("join.inApp") },
                  { label: t("join.r1"), value: t("join.inApp") },
                ]}
              />
            </div>
          ) : null}
          {smsOn === undefined ? null : (
            <Switch label={t("join.sms")} checked={smsOn} onChange={sms.set} busy={sms.isPending} />
          )}
          {/* The switch still shows the server's value; this says the tap didn't save (review C5). */}
          <SheetNote tone="warning">{sms.isError ? t("join.smsError") : null}</SheetNote>
        </>
      ),
    };
  }
}

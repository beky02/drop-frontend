"use client";

// C2 the join sheet (`?sheet=join`; the boards V2Join and V2JoinLive; F27b), over Detail. The screen owns the join
// (`useJoin`: its key and its Retry-After hold outlive the sheet); the sheet shows what joining costs and the server's
// answer, and nothing before it (rule 2).
// - pay: entry fee · from your balance before → after · bids during the drop min–max · max;
// - live: entry fee · from your balance · your first bid · the most this drop can cost (the only place a live joiner
//   sees the worst case: rule 7, O38), and the red-tinted live warning;
// - the one-time tick while `Me.entryFeeAcknowledged` is false (a free entry too), or when the server asks for it
//   (ENTRY_FEE_ACK_REQUIRED): Pay stays disabled until it is ticked; the server records it (0.13.18), so it is asked only
//   on the first join;
// - the limit meter only while `flags.saferPlay` is on (never in phase 1);
// - the refusal views from `joinRefusal` (F27a), with no "not charged" line (the owner, 27 Nov 2026).
// Every amount is the API's: the entry, the ladder, the max spend, the wallet's balance.
import type { Schemas } from "@drop/api";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { Checkbox, noBreak } from "@drop/ui";
import { Button, Photo, Sheet } from "@drop/ui/kit";
import { useId, useState } from "react";
import type { JoinRefusal } from "./join-view";
import { isFreeEntry } from "./entry-label";

export type JoinSheetProps = {
  open: boolean;
  onClose: () => void;
  drop: Schemas["DropDetail"];
  mode: "pay" | "live";
  /** The wallet's balance, or null while it isn't known. */
  balanceSantim: number | null;
  /** `Me.entryFeeAcknowledged`. */
  acknowledged: boolean;
  /** `/config`'s `flags.saferPlay`, and the user's limits (the meter shows only with both). */
  saferPlay: boolean;
  limits: Schemas["Limits"] | null;
  /** The last tap's answer, when it didn't join (`joinRefusal` with the join's `mayHaveCharged`). */
  refusal: (JoinRefusal & { nothingCharged: boolean }) | null;
  /** Waiting for the server, or for its Retry-After: the button is locked (rule 2, F27a). */
  busy: boolean;
  /** The server's now, for the date line. */
  nowMs: number;
  /** A tap on Pay: whether the tick is ticked on it. */
  onPay: (acknowledge: boolean) => void;
  /**
   * The desktop page's join pop-up (F95, the owner's DeskJoin boards): from 1024 px the same sheet as a centred 480 px
   * modal (the kit Sheet's `modal`); below it the bottom sheet. Its content, keys and rules don't change.
   */
  modal?: boolean;
};

const safeUrl = (url: string | undefined) => (url && url.startsWith("https://") ? url : null);

export function JoinSheet({
  open,
  onClose,
  drop,
  mode,
  balanceSantim,
  acknowledged,
  saferPlay,
  limits,
  refusal,
  busy,
  nowMs,
  onPay,
  modal = false,
}: JoinSheetProps) {
  const t = useT("join");
  const states = useT("states");
  const etb = useFormatEtb();
  const dateLine = useDateLine();
  const [ticked, setTicked] = useState(false);
  const alertId = useId();
  const fee = drop.entryFeeSantim;
  const free = isFreeEntry(fee);
  const ladder = drop.ladderSantim;
  const minBid = Math.min(...ladder);
  const maxBid = Math.max(...ladder);
  // The server asked for the tick (ENTRY_FEE_ACK_REQUIRED) even if `/me` said otherwise: it decides.
  const asksTick = !acknowledged || refusal?.view === "tick";
  const low = refusal?.view === "low" || (balanceSantim !== null && balanceSantim < fee);
  const live = mode === "live";
  // After a send with no answer (offline, unknown), Pay is Try again with the same key (rule 5): it only learns the
  // outcome, so a balance that now looks low (that send may have charged) doesn't lock it (review Q4).
  const retries = refusal?.view === "unknown" || refusal?.view === "offline";
  const photo = safeUrl(drop.product.imageSmall ?? drop.product.image);
  const rows: [label: string, value: string, big?: boolean][] = [
    [t("sheet.entry"), free ? t("sheet.free") : etb(fee), true],
    // Before → after only when the balance covers the fee: never a negative balance (the demo line says why instead);
    // never for a free entry, which changes nothing (F12c).
    ...(balanceSantim !== null && !low && !free
      ? ([
          [
            t("sheet.from"),
            t("sheet.fromValue", {
              balance: noBreak(etb(balanceSantim)),
              after: noBreak(etb(balanceSantim - fee)),
            }),
          ],
        ] as [string, string][])
      : []),
    live
      ? [t("sheet.firstBid"), etb(ladder[0]!)]
      : [
          t("sheet.during"),
          t("sheet.duringValue", {
            minBid: noBreak(etb(minBid)),
            maxBid: etb(maxBid).replace(/^ETB\s/, ""),
            maxSpend: noBreak(etb(drop.maxSpendSantim)),
          }),
        ],
    ...(live ? ([[t("sheet.maxL"), etb(drop.maxSpendSantim)]] as [string, string][]) : []),
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      modal={modal}
      title={live ? t("sheet.liveTitle") : t("sheet.payTitle")}
      thumbnail={
        photo ? (
          <Photo
            src={photo}
            alt=""
            referrerPolicy="no-referrer"
            className="size-full object-contain p-1"
          />
        ) : undefined
      }
      footer={
        low && !retries ? null : (
          <div className="flex flex-col gap-s-2">
            <Button
              onClick={() => onPay(asksTick && ticked)}
              loading={busy}
              disabled={(asksTick && !ticked) || (low && !retries)}
              describedBy={refusal ? alertId : undefined}
            >
              {free
                ? t(live ? "sheet.payLiveFree" : "sheet.payFree")
                : live
                  ? t("sheet.payLive", { entry: etb(fee) })
                  : t("sheet.pay", { entry: etb(fee) })}
            </Button>
            {free ? null : (
              <p className="text-center text-caption text-text-3">{t("sheet.footPay")}</p>
            )}
          </div>
        )
      }
    >
      {live ? null : (
        // A live drop has no start to show here (the board's "Live now · …" line has no approved copy).
        <p className="text-v2-body text-text-3">
          {dateLine(drop.startAt, nowMs, { ethiopian: true })}
        </p>
      )}
      {drop.postponedFromStartAt ? (
        <p className="mt-s-3 text-v2-body text-text-2">
          {t("sheet.moved", { from: dateLine(drop.postponedFromStartAt, nowMs) })}
        </p>
      ) : null}
      <dl className="mt-s-5 rounded-v2-card bg-paper px-s-6 text-v2-body tabular-nums">
        {rows.map(([label, value, big], i) => (
          <div
            key={label}
            // Its own vertical padding: a row that wraps to two lines never touches the card's edge (F12c's design note).
            className={`flex min-h-11 items-center justify-between gap-s-4 py-s-3 ${i ? "border-t border-line" : ""}`}
          >
            <dt className="text-text-3">{label}</dt>
            <dd className={big ? "text-v2-title font-bold" : "font-bold"}>{value}</dd>
          </div>
        ))}
      </dl>
      {saferPlay && limits?.dailyLimitSantim != null ? (
        <div className="mt-s-5 flex flex-col gap-s-2" data-testid="limit-meter">
          <div className="flex justify-between gap-s-4 text-v2-body">
            <span className="text-text-3">{t("sheet.limitL")}</span>
            <b className="tabular-nums">
              {t("sheet.limitV", {
                spent: etb(limits.todaySpentSantim),
                limit: etb(limits.dailyLimitSantim).replace(/^ETB\s/, ""),
              })}
            </b>
          </div>
          {limits.dailyLimitSantim - limits.todaySpentSantim >= drop.maxSpendSantim ? (
            // "Plenty left" only when what is left today covers the most this drop can cost.
            <p className="text-caption font-bold text-green-text">
              {t("sheet.limitOk", { maxSpend: etb(drop.maxSpendSantim) })}
            </p>
          ) : null}
        </div>
      ) : null}
      {asksTick ? (
        <div
          className={`mt-s-5 rounded-v2-btn bg-white px-s-5 py-s-5 shadow-[inset_0_0_0_1.5px_var(--color-indigo)] ${
            refusal?.view === "tick" ? "ring-2 ring-amber-text" : ""
          }`}
        >
          <Checkbox
            checked={ticked}
            onChange={setTicked}
            label={
              <span className="text-v2-body">
                {t("sheet.consent")} <span className="text-text-3">{t("sheet.consentOnce")}</span>
              </span>
            }
          />
        </div>
      ) : null}
      {live ? (
        <p className="mt-s-5 rounded-v2-btn bg-red-tint px-s-5 py-s-4 text-v2-body font-semibold text-red-text">
          {t("sheet.liveWarn")}
        </p>
      ) : null}
      {refusal ? (
        <RefusalLine id={alertId} refusal={refusal} lowNow={low} t={t} states={states} />
      ) : low ? (
        <p role="status" className="mt-s-5 text-v2-body font-semibold text-amber-text">
          {t("sheet.demoLow")}
        </p>
      ) : null}
    </Sheet>
  );
}

function RefusalLine({
  id,
  refusal,
  lowNow,
  t,
  states,
}: {
  id: string;
  refusal: JoinRefusal & { nothingCharged: boolean };
  lowNow: boolean;
  t: ReturnType<typeof useT>;
  states: ReturnType<typeof useT>;
}) {
  const line = (() => {
    switch (refusal.view) {
      case "tick":
        return null; // the tick card itself says it (ringed)
      case "low":
        return t("sheet.demoLow");
      case "refused":
        return refusal.code === "FLAG_OFF" ? t("sheet.flagOff") : t("failed");
      case "onBreak":
        return `${t("sheet.breakTitle")} ${t("sheet.breakBody")}`;
      case "limit":
        return t("limitFallback");
      case "offline":
        return `${states("offTitle")}. ${states("offBody")}`;
      case "unknown":
        return t("errorBody");
      case "failed":
        return t("failed");
      case "closed":
      case "none":
        return null; // the page shows these
    }
  })();
  if (line === null) return null;
  return (
    <p
      id={id}
      role="alert"
      data-refusal={refusal.view}
      className={`mt-s-5 text-v2-body font-semibold ${
        refusal.view === "low" || lowNow ? "text-amber-text" : "text-red-text"
      }`}
    >
      {line}
    </p>
  );
}

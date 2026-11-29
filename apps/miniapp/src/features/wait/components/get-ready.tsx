"use client";

// C5's Get ready list (boards.md §1.6, F29b D3): the entry paid, how many of the user's bids the balance covers (N of M,
// `readiness`), the first bid and the top fee, the clock rule, and the SMS reminder only while it is on (the owner,
// 28 Nov 2026). Drawn to the board, not the kit's ChecklistCard: its done rows are struck through ("Entry paid" would
// read cancelled) and it has no "info" state (boards.md §4.1). Under the amber row: "Top up ›" only while `flags.topup`
// is on; with it off and no bid covered, the approved `money.demoLow` line. Nothing here charges.
import { useFormatEtb, useT } from "@drop/i18n";
import { CheckIcon, noBreak } from "@drop/ui";
import { Button } from "@drop/ui/kit";
import type { ReactNode } from "react";
import type { Readiness } from "../readiness";
import { isFreeEntry } from "../../join/entry-label";

type Tone = "ok" | "warn" | "info";

/** The user's numbers: known, still being asked for, or failed (with Try again). */
export type CoverState =
  | { kind: "known"; ready: Readiness }
  | { kind: "checking" }
  | { kind: "failed"; onRetry: () => void; retrying: boolean };

export interface GetReadyProps {
  /** What the entry cost this user (MyDropState / `you`), or null while unknown. */
  entryPaidSantim: number | null;
  cover: CoverState | null;
  firstBidSantim: number;
  topBidSantim: number;
  /** The most the drop can cost (`maxSpendSantim`): rule 7, shown before the first bid (review M2, S1). */
  maxSpendSantim: number;
  smsOn: boolean;
  /** Opens the top-up sheet for what is missing; null while top-ups are off (phase 1, `flags.topup`). */
  onTopUp: ((neededSantim: number) => void) | null;
}

function Dot({ tone }: { tone: Tone }) {
  const look = {
    ok: "bg-green-tint text-green-text",
    warn: "bg-amber-tint text-amber-text",
    info: "bg-indigo-tint",
  }[tone];
  return (
    <span
      aria-hidden="true"
      className={`flex size-6 shrink-0 items-center justify-center rounded-pill text-caption font-bold ${look}`}
    >
      {tone === "ok" ? <CheckIcon className="size-3.25" /> : tone === "warn" ? "!" : null}
    </span>
  );
}

function Row({
  tone,
  id,
  children,
  extra,
}: {
  tone: Tone;
  id: string;
  children: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <li data-row={id} data-tone={tone} className="flex min-h-10 items-center gap-2.5 py-s-1">
      <Dot tone={tone} />
      <span className="min-w-0 flex-1 text-caption text-text">{children}</span>
      {extra}
    </li>
  );
}

export function GetReady({
  entryPaidSantim,
  cover,
  firstBidSantim,
  topBidSantim,
  maxSpendSantim,
  smsOn,
  onTopUp,
}: GetReadyProps) {
  const t = useT("waitingRoom");
  const join = useT("join");
  const wait = useT("wait");
  const common = useT("common");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));

  let coverRow: ReactNode = null;
  if (cover?.kind === "known") {
    const { ready } = cover;
    const short = ready.covered < ready.total;
    coverRow = (
      <>
        <Row
          id="cover"
          tone={short ? "warn" : "ok"}
          extra={
            short && onTopUp ? (
              <button
                type="button"
                onClick={() => onTopUp(ready.neededSantim)}
                className="-my-s-2 flex min-h-12 shrink-0 items-center text-caption font-bold text-link focus-ring"
              >
                {t("topup")}
                <span aria-hidden="true">&nbsp;›</span>
              </button>
            ) : null
          }
        >
          {t("c.1", {
            balance: etb(ready.balanceSantim),
            covered: ready.covered,
            maxBids: ready.total,
          })}
        </Row>
        {/* Phase 1 (no top-ups): when the balance covers no bid at all, say how to get more (the owner's answer 3). */}
        {ready.covered === 0 && !onTopUp ? (
          <li data-demo-low className="pb-s-2 pl-8.5 text-caption text-amber-text">
            {t("demoLow")}
          </li>
        ) : null}
      </>
    );
  } else if (cover?.kind === "checking") {
    coverRow = (
      <Row id="cover" tone="info">
        {wait("readyChecking")}
      </Row>
    );
  } else if (cover?.kind === "failed") {
    coverRow = (
      <Row
        id="cover"
        tone="warn"
        extra={
          <Button variant="link" onClick={cover.onRetry} loading={cover.retrying}>
            {common("tryAgain")}
          </Button>
        }
      >
        {wait("readyError")}
      </Row>
    );
  }

  return (
    <section
      data-get-ready
      aria-labelledby="get-ready"
      className="rounded-v2-card bg-white px-s-5 py-s-4"
    >
      {/* Focusable: the top-up sheet hands focus back here once the line it opened from is gone (F07b A1). */}
      <h2
        id="get-ready"
        tabIndex={-1}
        className="mb-s-1 text-body-l font-bold text-text outline-none"
      >
        {t("ready")}
      </h2>
      {/* The list is read out when a line changes (a new balance, the answer after "Checking…"). */}
      <div role="status">
        <ul className="flex flex-col">
          {entryPaidSantim !== null ? (
            <Row id="entry" tone="ok">
              {isFreeEntry(entryPaidSantim)
                ? t("entryFree")
                : t("c.0", { entry: etb(entryPaidSantim) })}
            </Row>
          ) : null}
          {coverRow}
          <Row id="ladder" tone="info">
            {t("c.2", { firstBid: etb(firstBidSantim), maxBid: etb(topBidSantim) })}
          </Row>
          {/* Rule 7 (the owner, O38): the worst case in the waiting room before the first bid, with the join sheet's own
              approved label (money-copy: "costs are shown in the join sheet and the waiting room"); the server's amount. */}
          <Row id="max" tone="info">
            {join("sheet.maxL")} · {etb(maxSpendSantim)}
          </Row>
          <Row id="rule" tone="info">
            {t("c.3")}
          </Row>
          {smsOn ? (
            <Row id="sms" tone="ok">
              {t("c.4")}
            </Row>
          ) : null}
        </ul>
      </div>
    </section>
  );
}

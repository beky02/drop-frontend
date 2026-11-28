"use client";

// G4's "How it was won" (boards.md §2.7, F29a D7): the bid before the winning one, the winning bid (green), then the
// clock at 0:00 — oldest first, from the bid log's newest rows (`order=desc&limit=3`) and the result's `winningBid` and
// `closedAt`. When the log can't say (failed, fewer rows), only the winning beat. Handles without masks (the board).
import type { Schemas } from "@drop/api";
import { useFormatDate, useT } from "@drop/i18n";
import { Avatar } from "@drop/ui/kit";
import type { ReactNode } from "react";

type PublicBid = Schemas["PublicBid"];

/**
 * The whole seconds between the winning bid and 0:00 (a duration of two server times, not a clock reading). A pause
 * after the winning bid counts here though the room's clock stood still (plan D7's caveat; `DropResult` has no pauses).
 */
export function quietSeconds(closedAt: string, winningAcceptedAt: string): number {
  return Math.max(0, Math.round((Date.parse(closedAt) - Date.parse(winningAcceptedAt)) / 1000));
}

/**
 * The bid just before the winning one (`seq` runs without gaps, so exactly `winningSeq − 1`), from the log's newest
 * rows; null when the log can't say, or a lagging read misses it (never an older bid in its place: review L3).
 */
export function bidBefore(
  latest: readonly PublicBid[] | null,
  winningSeq: number,
): PublicBid | null {
  return latest?.find((bid) => bid.seq === winningSeq - 1) ?? null;
}

function Beat({
  time,
  lead,
  name,
  label,
  winning = false,
}: {
  time: string;
  lead: ReactNode;
  name: string;
  label: string | null;
  winning?: boolean;
}) {
  return (
    <li
      data-beat={winning ? "winning" : undefined}
      className={`flex min-h-11 items-center gap-s-4 ${winning ? "-mx-s-3 rounded-box bg-green-tint px-s-3" : ""}`}
    >
      <span className="min-w-19 shrink-0 text-micro whitespace-nowrap text-text-3 tabular-nums">
        {time}
      </span>
      {lead}
      <span className="min-w-0 flex-1 truncate text-body-s font-semibold text-text">{name}</span>
      {label ? <span className="shrink-0 text-micro text-text-3 tabular-nums">{label}</span> : null}
    </li>
  );
}

export function HowItWasWon({
  winningBid,
  winnerBidsUsed,
  closedAt,
  latest,
  bidsHref,
  Link,
}: {
  winningBid: NonNullable<Schemas["DropResult"]["winningBid"]>;
  winnerBidsUsed: number | null;
  closedAt: string;
  /** The log's newest rows (newest first), or null while it loads or when it failed. */
  latest: readonly PublicBid[] | null;
  bidsHref: `/${string}`;
  Link: (props: { href: `/${string}`; className?: string; children: ReactNode }) => ReactNode;
}) {
  const t = useT("result");
  const formatDate = useFormatDate();
  const before = bidBefore(latest, winningBid.seq);
  // The winner's count from the result, as the card's foot says it (the board); the log's own number otherwise.
  const winningNumber =
    winnerBidsUsed ?? latest?.find((bid) => bid.seq === winningBid.seq)?.bidNumber ?? null;
  return (
    <section
      aria-labelledby="how-it-was-won"
      className="rounded-v2-card bg-white px-s-6 py-s-5 inset-shadow-ring-1"
    >
      <h2 id="how-it-was-won" className="mb-s-2 text-body-l font-bold text-text">
        {t("howWon")}
      </h2>
      <ol className="flex flex-col">
        {before ? (
          <Beat
            time={formatDate(before.acceptedAt, "time")}
            lead={<Avatar nickname={before.handle} size="sm" decorative />}
            name={before.handle}
            label={t("bidN", { n: before.bidNumber })}
          />
        ) : null}
        <Beat
          winning
          time={formatDate(winningBid.acceptedAt, "time")}
          lead={<Avatar nickname={winningBid.handle} size="sm" decorative />}
          name={winningBid.handle}
          label={winningNumber === null ? null : t("bidN", { n: winningNumber })}
        />
        {before ? (
          <Beat
            time={formatDate(closedAt, "time")}
            lead={
              <span className="flex h-6.5 shrink-0 items-center rounded-pill bg-red px-s-3 text-micro font-extrabold text-white tabular-nums">
                0:00
              </span>
            }
            name={t("clockOut")}
            label={null}
          />
        ) : null}
      </ol>
      <p data-how-text className="mt-s-3 text-caption text-text-2">
        {t("howText", {
          seconds: quietSeconds(closedAt, winningBid.acceptedAt),
          handle: winningBid.handle,
        })}
      </p>
      <Link
        href={bidsHref}
        className="mt-s-2 inline-flex min-h-12 items-center text-body-s font-bold text-link focus-ring"
      >
        {t("everyBid")}
        <span aria-hidden="true">&nbsp;›</span>
      </Link>
    </section>
  );
}

// Next up's one step (docs/drop-handoff-v3/BACKEND.md §5, V3-2's order; F80): picked on the phone from what Home already
// reads and follows, the first match of
//   1. outbid: a running drop the player is in, with bids made, not leading, and a next bid (bids and spend left);
//   2. claim: `Me.pendingClaim` while it waits on the winner (Me's rule);
//   3. leading: a running drop the player leads;
//   4. waiting: a joined drop starting within 15 minutes;
//   5. join: the next drop not joined, live first, then the soonest.
// Nothing matches → no card. No `starter` (the owner, 5 Dec 2026: the starter drop stays parked). Outbid and leading
// come from `rowState` (Your drops' and My drops' rule): the room's `you` while the drop is followed, else the row's.
// Pure: the section passes what it has; nothing here reads, ticks or guesses.
import type { Schemas } from "@drop/api";
import { remainingMs } from "@drop/core-ts";
import type { You } from "@drop/live";
import { cardAction } from "../../drops/drop-card-action";
import { merged } from "../../drops/drops-filter";
import { rowState } from "../your-drops";

type Row = Schemas["MyDropRow"];
type Drop = Schemas["DropSummary"];
export type PendingClaim = NonNullable<Schemas["Me"]["pendingClaim"]>;

/** "Starting within 15 min" (BACKEND §5 item 4). */
export const WAITING_WINDOW_MS = 15 * 60_000;

/** What the room says of a running drop the player is in, while Home follows it (null fields: not said yet). */
export interface Followed {
  /** The room's last `you` (kept through a resubscribe until the next); null before the first one. */
  you: Pick<You, "isLeader" | "bidsUsed" | "maxBids" | "spentSantim" | "nextFeeSantim"> | null;
  /** The room snapshot's leader and maximum spend; null without a snapshot. */
  leaderHandle: string | null;
  maxSpendSantim: number | null;
  /** Ended (the socket, the cache) or past its deadline: no bid is taken, the result is coming. */
  done: boolean;
}

export type NextUp =
  | { type: "outbid"; row: Row; followed: Followed | undefined; feeSantim: number }
  | { type: "leading"; row: Row; followed: Followed | undefined }
  | { type: "claim"; claim: PendingClaim }
  | { type: "waiting"; drop: Drop }
  | { type: "join"; drop: Drop; href: `/${string}`; feeSantim: number; live: boolean };

export interface NextUpInputs {
  /** `Me.pendingClaim`; undefined until `/me` answers. */
  claim: Schemas["Me"]["pendingClaim"] | undefined;
  /** The active rows still to play (`/me/drops?tab=active`). */
  rows: readonly Row[];
  /** Per running row's drop, what its room says while followed. */
  followed: Readonly<Record<string, Followed | undefined>>;
  /** The lists' drops still to play; "joined" is put back on them (F64). */
  live: readonly Drop[];
  upcoming: readonly Drop[];
  /** "Joined" is still unknown: no waiting and no join (never Join on a drop the player is in). */
  joinedPending: boolean;
  /** The joined drops starting within the window, by the server's clock (`startsWithin`). */
  startingSoon: ReadonlySet<string>;
}

const isRunning = (status: Row["status"]) => status === "LIVE" || status === "PAUSED";

/**
 * A claim waiting on the winner (confirm the details, ask for a call back): Me's rule (`waitsOnWinner` in
 * me/smart-button.ts), restated so this lazy chunk shares no module with `/me`'s first load (F77's chunking lesson).
 */
const waitsOnWinner = (status: PendingClaim["status"]) =>
  status === "UNCLAIMED" || status === "UNREACHABLE";

/** Whether `drop` starts within the window on the server's clock (at or past its start too, until it runs): core-ts. */
export const startsWithin = (
  drop: Pick<Drop, "startAt">,
  clientNowMs: number,
  serverOffsetMs: number,
) =>
  remainingMs({ deadlineMs: Date.parse(drop.startAt), clientNowMs, serverOffsetMs }) <=
  WAITING_WINDOW_MS;

/** The joined, scheduled drops of the upcoming list (the waiting candidates), soonest first as the list gives them. */
export const joinedUpcoming = (upcoming: readonly Drop[]) =>
  upcoming.filter((drop) => drop.isRegistered === true && drop.status === "SCHEDULED");

/** Outbid or leading on a running row, by the room's numbers when it has some (rowState's rule). */
function runningState(row: Row, followed: Followed | undefined) {
  if (!isRunning(row.status) || followed?.done) return null;
  return rowState(row, followed?.you ?? null, false);
}

export function pickNextUp(inputs: NextUpInputs): NextUp | null {
  const { claim, rows, followed, live, upcoming, joinedPending, startingSoon } = inputs;
  const states = rows.map((row) => ({ row, state: runningState(row, followed[row.dropId]) }));
  for (const { row, state } of states) {
    if (state?.key === "mOut") {
      return { type: "outbid", row, followed: followed[row.dropId], feeSantim: state.feeSantim };
    }
  }
  if (claim && waitsOnWinner(claim.status)) return { type: "claim", claim };
  for (const { row, state } of states) {
    if (state?.key === "mLead") return { type: "leading", row, followed: followed[row.dropId] };
  }
  if (joinedPending) return null;
  const waiting = joinedUpcoming(upcoming).find((drop) => startingSoon.has(drop.id));
  if (waiting) return { type: "waiting", drop: waiting };
  for (const drop of merged(live, upcoming)) {
    const action = cardAction(drop);
    if (action?.kind === "join" || action?.kind === "joinLive") {
      return {
        type: "join",
        drop,
        href: action.href as `/${string}`,
        feeSantim: action.feeSantim,
        live: action.kind === "joinLive",
      };
    }
  }
  return null;
}

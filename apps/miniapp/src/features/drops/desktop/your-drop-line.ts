// The desktop sidebar's Your drops (F94 plan D11, AC4): which rows of `GET /me/drops?tab=active` show, and each one's
// state line. From the server's numbers only (CLAUDE.md rule 2): the room's `you` while the row's drop is followed, else
// the row's `mine` (Home's `rowState`, the rule My drops and Next up read), never a guess.
import type { Schemas } from "@drop/api";
import type { You } from "@drop/live";
import { rowState } from "../../home/your-drops";
import { stillToPlay } from "../ended-statuses";

type Row = Schemas["MyDropRow"];

/** The rows shown at most (the board's card). */
export const YOUR_ROWS = 3;

/** The line under a row's name: "Live now · you were outbid / you're leading / you're in", or "<day>, <time> · you're in". */
export type YourDropLine = "outbid" | "lead" | "in" | "soon";

/** A row whose drop is running (LIVE or PAUSED): it opens the live room, and follows the drop. */
export const isRunningRow = (row: Pick<Row, "status">): boolean =>
  row.status === "LIVE" || row.status === "PAUSED";

export function yourDropLine(
  row: Row,
  you: Pick<You, "isLeader" | "bidsUsed" | "nextFeeSantim"> | null = null,
): YourDropLine {
  if (!isRunningRow(row)) return "soon";
  const { key } = rowState(row, you);
  return key === "mLead" ? "lead" : key === "mOut" || key === "mOutbid" ? "outbid" : "in";
}

/** The drops still to play (an end the cache heard isn't one, F75b), the running ones first, then by start; 3 at most. */
export function yourDropRows(rows: readonly Row[]): Row[] {
  const running = (row: Row) => (isRunningRow(row) ? 1 : 0);
  return rows
    .filter(stillToPlay)
    .sort((a, b) => running(b) - running(a) || Date.parse(a.startAt) - Date.parse(b.startAt))
    .slice(0, YOUR_ROWS);
}

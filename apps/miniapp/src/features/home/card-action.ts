import type { Schemas } from "@drop/api";

export type CardAction = {
  action: "join" | "enter" | "joined" | "result" | "details";
  /** An internal path with the drop's id in the query (static export: no dynamic segments, CLAUDE.md rule 1). */
  href: `/${string}`;
};

/**
 * Where a Home card's one action goes, from the server's status and `isRegistered` (never guessed from a tap):
 * live or paused → the live room (anyone may watch); scheduled → the waiting room once joined, else the drop's detail,
 * where the A4 sheet confirms the fee (nothing is charged from Home); postponed (listed with the results since 0.5.0) → its
 * detail, with no price (joining is closed for good, F04b plan gate G2); ended → its result. `null` for a status Home never lists (DRAFT, 0.3.0).
 */
export function cardAction(drop: Schemas["DropSummary"]): CardAction | null {
  const id = encodeURIComponent(drop.id);
  switch (drop.status) {
    case "LIVE":
    case "PAUSED":
      return { action: "enter", href: `/drop/live/?id=${id}` };
    case "POSTPONED":
      return { action: "details", href: `/drop/?id=${id}` };
    case "SCHEDULED":
      return drop.isRegistered
        ? { action: "joined", href: `/drop/wait/?id=${id}` }
        : { action: "join", href: `/drop/?id=${id}` };
    case "CLOSED":
    case "AWARDED":
    case "NO_WINNER":
    case "FULFILLED":
    case "FORFEITED":
    case "CANCELLED":
      return { action: "result", href: `/drop/result/?id=${id}` };
    case "DRAFT":
      return null;
  }
}

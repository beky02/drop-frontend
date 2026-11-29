// A DropCard's action and links on Home and Drops (F26a AC3; the boards' `card()`): from the server's
// `isRegistered`, `joinOpen` and status only. Prices from the drop's own `entryFeeSantim` (rule 7: price on the
// button). The links carry the drop's code (`?code=`, routes.md) when the API sends one, else its id.
import type { Schemas } from "@drop/api";
import { dropHref, type DropPath } from "../../lib/links";

type Drop = Pick<
  Schemas["DropSummary"],
  "id" | "code" | "status" | "isRegistered" | "joinOpen" | "entryFeeSantim"
>;

export type CardAction =
  | { kind: "enterLive"; href: string }
  | { kind: "joinLive"; href: string; feeSantim: number }
  | { kind: "inSoon"; href: string }
  | { kind: "join"; href: string; feeSantim: number };

/** `path?code=…`, with extra query params after it; `null` without a code (F41: never by id). */
export function cardHref(
  path: DropPath,
  drop: Pick<Drop, "id" | "code">,
  query: Record<string, string> = {},
) {
  if (drop.code) {
    const params = new URLSearchParams({ code: drop.code, ...query });
    return `${path}/?${params.toString()}`;
  }
  return dropHref(path, drop, query);
}

const isRunning = (drop: Drop) => drop.status === "LIVE" || drop.status === "PAUSED";

/**
 * Whether the user can join now: the server's `joinOpen` (B20); without it (drop-backend before B20 never sends it)
 * today's rule: an upcoming drop is open, a running one closed at its start (review C5: no Join the server refuses).
 */
export const joinable = (drop: Pick<Drop, "status" | "joinOpen">) =>
  drop.joinOpen ?? drop.status === "SCHEDULED";

/**
 * The card's one action: live and joined → Enter live drop (the room); live, not joined, joining open → Join live ·
 * fee (Detail with the join sheet); upcoming and joined → You're in · waiting room; upcoming, not joined, joining
 * open → Join · fee; not joined and joining closed (`joinOpen` false: a paused drop) → none, the card still opens the
 * Detail. Joining stays open while live (ADR-F10): only an explicit `joinOpen: false` closes it.
 */
export function cardAction(drop: Drop): CardAction | null {
  const joined = drop.isRegistered === true;
  if (joined) {
    const href = cardHref(isRunning(drop) ? "/drop/live" : "/drop/wait", drop);
    if (href === null) return null;
    return isRunning(drop) ? { kind: "enterLive", href } : { kind: "inSoon", href };
  }
  if (!joinable(drop)) return null;
  const href = cardHref("/drop", drop, { sheet: "join" });
  if (href === null) return null;
  return isRunning(drop)
    ? { kind: "joinLive", href, feeSantim: drop.entryFeeSantim }
    : { kind: "join", href, feeSantim: drop.entryFeeSantim };
}

/** The card's own link: the drop's Detail. */
export const detailHref = (drop: Pick<Drop, "id" | "code">) => cardHref("/drop", drop);

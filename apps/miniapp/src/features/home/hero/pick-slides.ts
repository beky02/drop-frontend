// Which hero slides a guest sees, and in what order (docs/drop-handoff-v3/BACKEND.md §4 on the client; F78 plan D1–D4),
// from what Home already reads: the two public lists (products and kits, split on the client: F83) and `/winners`. A
// slide whose data isn't there is skipped, never faked.
import type { Schemas } from "@drop/api";
import { isRunning, merged } from "../../drops/drops-filter";
import { stillToPlay } from "../../drops/ended-statuses";

type Drop = Schemas["DropSummary"];
type Winner = Schemas["Winner"];

export type HeroSlide =
  /** The live drop's card, with the latest eligible winner's strip and the next kit's strip when there are ones. */
  | { kind: "mix"; drop: Drop; winner: Winner | null; kit: Drop | null }
  | { kind: "winner"; winner: Winner }
  /** The brand slide; its pill names a drop when one is live or next. */
  | { kind: "poster"; drop: Drop | null }
  /** The next business kit (F83). */
  | { kind: "kit"; kit: Drop }
  | { kind: "live"; drop: Drop };

/** At most this many slides (BACKEND §4). */
export const MAX_SLIDES = 5;
/** V3-3 (the owner, 5 Dec 2026): a hero winner closed in the last 7 days… */
export const WINNER_WINDOW_MS = 7 * 86_400_000;
/** …with a prize worth at least ETB 5,000. */
export const WINNER_MIN_PRIZE_SANTIM = 500_000;

/** The latest winner that passes V3-3: `/winners` is newest `closedAt` first (the contract). */
export function heroWinner(winners: readonly Winner[], nowMs: number): Winner | null {
  return (
    winners.find(
      (winner) =>
        nowMs - Date.parse(winner.closedAt) <= WINNER_WINDOW_MS &&
        (winner.referencePriceSantim ?? 0) >= WINNER_MIN_PRIZE_SANTIM,
    ) ?? null
  );
}

/** The next kit by start time, a running one first (BACKEND §4: "the next kit"). */
export function nextKit(kits: readonly Drop[]): Drop | null {
  const toPlay = kits.filter(stillToPlay);
  return (
    toPlay.find(isRunning) ??
    toPlay.slice().sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))[0] ??
    null
  );
}

export function pickSlides({
  live = [],
  upcoming = [],
  kits = [],
  winners = [],
  nowMs,
}: {
  /** Products only (kinds.ts). */
  live?: readonly Drop[];
  upcoming?: readonly Drop[];
  /** The kits, live and upcoming (kinds.ts). */
  kits?: readonly Drop[];
  winners?: readonly Winner[];
  /** The server minute (Home's offset, F83 plan D7; the phone's before one). */
  nowMs: number;
}): HeroSlide[] {
  const all = merged(live.filter(stillToPlay), upcoming.filter(stillToPlay));
  // The running drops by players, most first; ties keep the list's order (a stable sort).
  const running = all.filter(isRunning).sort((a, b) => b.registeredCount - a.registeredCount);
  const next = all
    .filter((drop) => !isRunning(drop))
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))[0];
  const top = running[0] ?? null;
  const winner = heroWinner(winners, nowMs);
  // The poster sits beside the live slide: another drop when there is one (the next live, else the next to start).
  const posterDrop = top === null ? (next ?? null) : (running[1] ?? next ?? top);
  const kit = nextKit(kits);
  // FRONTEND §3.1's order: mix, winner, poster, kit, live; nothing live: winner, poster, kit (BACKEND §4).
  const slides: HeroSlide[] = [];
  if (top) slides.push({ kind: "mix", drop: top, winner, kit });
  if (winner) slides.push({ kind: "winner", winner });
  slides.push({ kind: "poster", drop: posterDrop });
  if (kit) slides.push({ kind: "kit", kit });
  if (top) slides.push({ kind: "live", drop: top });
  return slides.slice(0, MAX_SLIDES);
}

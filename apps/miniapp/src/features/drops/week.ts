// The Drops tab's week (F92, the owner's Version B): pure rules over the two loaded lists (`GET /drops?status=live` and
// `?status=upcoming`, shared with Home), with the server's now passed in (core-ts `serverNowMs` with the pong's or the
// shared lists' offset; never the phone's clock alone, never Date.now() here).
// - Live now: LIVE or PAUSED, most bidders (the row's `registeredCount`) first.
// - Today: SCHEDULED on today's Addis calendar day (or a start already passed, not live yet: "Starting…"), by start.
// - Later this week: days 1 to 6, by start; past 8, one section per day. Day 6 ends at Addis midnight; later drops wait.
// - A drop's status is its row's (the live store writes a socket event's status into the cached rows, F71/F75), or the
//   word a followed card heard (plan D4) when strictly further on: a drop never goes back to upcoming or live.
// - Chips: All · Kits · each product category present · Joined (with a session), counted over the week; 0 left out.
import type { Schemas } from "@drop/api";
import { TIME_ZONE } from "@drop/i18n";
import { isRunning, merged } from "./drops-filter";
import { isEndedStatus } from "./ended-statuses";

type Drop = Schemas["DropSummary"];
type Status = Schemas["DropStatus"];

/** The last day shown, counted from today (day 0). */
export const LAST_DAY = 6;
/** Every Today drop starting at this Addis hour or later: the heading says "Tonight". */
export const TONIGHT_FROM_HOUR = 17;
/** More later drops than this: one section per day. */
export const ONE_SECTION_UP_TO = 8;

const DAY_MS = 86_400_000;
const addisDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const addisHour = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  hourCycle: "h23",
});
/** Whole days since the epoch of an instant's Addis calendar date. */
const dayNumber = (ms: number) => Date.parse(`${addisDate.format(ms)}T00:00:00Z`) / DAY_MS;

/** The start (00:00, UTC+3 all year) of the Addis calendar day an instant falls on: all the page needs of now. */
export const addisDayStart = (ms: number) => Date.parse(`${addisDate.format(ms)}T00:00:00+03:00`);

/** Addis calendar days from the server's now to `iso` (0 today, 1 tomorrow, -1 yesterday). */
export function addisDayIndex(iso: string, nowMs: number): number {
  return dayNumber(Date.parse(iso)) - dayNumber(nowMs);
}

export const isRunningStatus = (status: Status) => isRunning({ status });

/**
 * A followed card's word that its drop ended, however it heard it (an ended status, `closed`, `cancelled`, the cache's
 * end): this page's own marker, never a `DropStatus` (the contract's CLOSED is reserved, not produced: review C1).
 */
export const ENDED = "ended";
/** What a followed card heard: the socket's status, or that the drop ended. */
export type HeardWord = Status | typeof ENDED;

/** How far on a word is: upcoming, running, ended. */
const rank = (word: HeardWord) =>
  word === ENDED || isEndedStatus(word) ? 2 : isRunningStatus(word) ? 1 : 0;

/**
 * Whether a heard word moves a drop on from its row's status: only strictly further on (upcoming → running → ended).
 * Within a step the row stands (LIVE vs PAUSED): the card shows the socket's phase itself, and an old word never
 * outlives a newer row (review Q5).
 */
export const movesOn = (word: HeardWord, status: Status) => rank(word) > rank(status);

/** The drop as the page sections it: the heard word when it moves the row on; null when it heard the drop end. */
function effective(drop: Drop, heard: ReadonlyMap<string, HeardWord>): Drop | null {
  const word = heard.get(drop.id);
  if (word === undefined || !movesOn(word, drop.status)) return drop;
  return word === ENDED ? null : { ...drop, status: word };
}

export interface Week {
  live: Drop[];
  today: Drop[];
  later: Drop[];
}

/** The week's sections from the two lists (a drop in both: the live list's copy). */
export function weekOf(
  live: readonly Drop[],
  upcoming: readonly Drop[],
  { nowMs, heard }: { nowMs: number; heard: ReadonlyMap<string, HeardWord> },
): Week {
  const week: Week = { live: [], today: [], later: [] };
  for (const row of merged(live, upcoming)) {
    const drop = effective(row, heard);
    if (drop === null) continue;
    if (isRunningStatus(drop.status)) week.live.push(drop);
    else if (drop.status === "SCHEDULED") {
      const day = addisDayIndex(drop.startAt, nowMs);
      if (day <= 0) week.today.push(drop);
      else if (day <= LAST_DAY) week.later.push(drop);
    }
  }
  const byStart = (a: Drop, b: Drop) => Date.parse(a.startAt) - Date.parse(b.startAt);
  week.live.sort((a, b) => b.registeredCount - a.registeredCount || byStart(a, b));
  week.today.sort(byStart);
  week.later.sort(byStart);
  return week;
}

/** Every drop the sections show, in page order. */
export const inView = (week: Week): Drop[] => [...week.live, ...week.today, ...week.later];

/** "Tonight" when every Today drop starts at 17:00 Addis or later (else "Today"). */
export function tonight(today: readonly Drop[]): boolean {
  return (
    today.length > 0 &&
    today.every((drop) => Number(addisHour.format(Date.parse(drop.startAt))) >= TONIGHT_FROM_HOUR)
  );
}

/** Past 8 later drops, one section per Addis day (day order); else null: one section. */
export function laterDays(
  later: readonly Drop[],
  nowMs: number,
): { day: number; drops: Drop[] }[] | null {
  if (later.length <= ONE_SECTION_UP_TO) return null;
  const days = new Map<number, Drop[]>();
  for (const drop of later) {
    const day = addisDayIndex(drop.startAt, nowMs);
    days.set(day, [...(days.get(day) ?? []), drop]);
  }
  return [...days.entries()].sort(([a], [b]) => a - b).map(([day, drops]) => ({ day, drops }));
}

/** The chips' types and the URL's `?type=` values. */
export const CATEGORY_TYPES = { PHONE: "phone", TV: "tv", APPLIANCE: "appliance" } as const;
type CategoryType = (typeof CATEGORY_TYPES)[keyof typeof CATEGORY_TYPES];
export type DropType = "all" | "kit" | "joined" | CategoryType;
const TYPES: readonly DropType[] = ["all", "kit", "joined", ...Object.values(CATEGORY_TYPES)];

/** The URL's `?type=`: a known one, else All. */
export function typeFrom(param: string | null): DropType {
  return TYPES.find((type) => type === param) ?? "all";
}

/** The `?type=` to write: none for All. */
export const typeParam = (type: DropType): string | null => (type === "all" ? null : type);

const isKit = (drop: Drop) => drop.product.kind === "KIT";

function matches(drop: Drop, type: DropType): boolean {
  switch (type) {
    case "all":
      return true;
    case "kit":
      return isKit(drop);
    case "joined":
      return drop.isRegistered === true;
    default:
      // A category chip lists products: kits have their own chip (the board).
      return (
        !isKit(drop) &&
        CATEGORY_TYPES[drop.product.category as keyof typeof CATEGORY_TYPES] === type
      );
  }
}

/** The week under a chip, every section alike. */
export function filterWeek(week: Week, type: DropType): Week {
  const keep = (drops: Drop[]) => drops.filter((drop) => matches(drop, type));
  return { live: keep(week.live), today: keep(week.today), later: keep(week.later) };
}

/**
 * The chips with their counts over the week: All always; Kits and each product category with copy (by count, then the
 * board's order) only above 0; Joined only with a session (its "joined" comes with one) and above 0.
 */
export function chipsOf(
  week: Week,
  { signedIn }: { signedIn: boolean },
): { type: DropType; count: number }[] {
  const drops = inView(week);
  const count = (type: DropType) => drops.filter((drop) => matches(drop, type)).length;
  const categories = Object.values(CATEGORY_TYPES)
    .map((type) => ({ type, count: count(type) }))
    .sort((a, b) => b.count - a.count);
  const chips: { type: DropType; count: number }[] = [
    { type: "all", count: drops.length },
    { type: "kit", count: count("kit") },
    ...categories,
    ...(signedIn ? [{ type: "joined" as const, count: count("joined") }] : []),
  ];
  return chips.filter((chip) => chip.type === "all" || chip.count > 0);
}

/**
 * The trust line (the owner, 7 Dec 2026: "Hide it then"): only when the drops in view are at least one and every one is on
 * `/config` `defaultDrop`'s entry fee and max spend, a fee above 0. No answer from `/config`: hidden.
 */
export function trustShown(
  drops: readonly Drop[],
  terms: { entryFeeSantim: number; maxSpendSantim: number } | undefined,
): boolean {
  if (terms === undefined || terms.entryFeeSantim <= 0 || drops.length === 0) return false;
  return drops.every(
    (drop) =>
      drop.entryFeeSantim === terms.entryFeeSantim && drop.maxSpendSantim === terms.maxSpendSantim,
  );
}

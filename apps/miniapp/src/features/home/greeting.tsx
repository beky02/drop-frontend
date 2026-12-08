"use client";

// The signed-in Home's greeting (docs/drop-handoff-v3/FRONTEND.md §4 item 2; F80): "Good evening, Selam_42" by the
// device's time of day (morning 05:00–11:59, afternoon 12:00–16:59, else evening), and under it what's live and what the
// player is in besides — "1 drop is live · you're in 2 more", from the live list and `/me/drops?tab=active` (each part alone
// when the other is 0, no line when both are) — or, on a first visit (no drop joined yet), "Welcome to DROP. Here's a
// good first step." Waits for `/me` (the handle); the counts wait for their reads, so the line doesn't change twice.
import { useT } from "@drop/i18n";
import { useNowSelect } from "@drop/ui";
import { stillToPlay } from "../drops/ended-statuses";
import type { DropList } from "./drop-list";
import { useMe, useMyDrops, type HomeDeps } from "./home-data";

/** The greeting's key for the device's hour (0–23). */
export function greetingKey(hour: number): "greetMorning" | "greetAfternoon" | "greetEvening" {
  if (hour >= 5 && hour < 12) return "greetMorning";
  if (hour >= 12 && hour < 17) return "greetAfternoon";
  return "greetEvening";
}

/**
 * The greeting's two lines by the rules above, or null while `/me` or the hour isn't known: the phone's (`Greeting`)
 * and the desktop page's (F97 plan D3) from one place.
 */
export function useGreeting(
  live: DropList,
  deps: HomeDeps,
): { title: string; sub: string | null; subPending: boolean } | null {
  const t = useT("home");
  const me = useMe(deps);
  const mine = useMyDrops(deps);
  // The device's hour, re-read each minute (only a change of hour re-renders).
  const hour = useNowSelect(60_000, (now) => (now === null ? null : new Date(now).getHours()));
  if (me.data === undefined || hour === null) return null;
  const first = !me.data.onboarding.dropJoined;
  const liveCount = live.data?.items.filter(stillToPlay).length;
  // "More": the joined drops still to play besides the running ones (the board: in the live drop and two others →
  // "you're in 2 more"; review S1).
  const mineCount = mine.isError
    ? 0
    : mine.data?.items.filter(
        (row) => stillToPlay(row) && row.status !== "LIVE" && row.status !== "PAUSED",
      ).length;
  let sub: string | null = null;
  if (first) sub = t("greetFirst");
  else if (liveCount !== undefined && mineCount !== undefined) {
    if (liveCount > 0 && mineCount > 0) sub = t("greetSub", { live: liveCount, mine: mineCount });
    else if (liveCount > 0) sub = t("greetLive", { live: liveCount });
    else if (mineCount > 0) sub = t("greetMine", { mine: mineCount });
  }
  // A count still on its way (a failed read counts as answered): the desktop greeting holds the line's place (F98).
  const subPending =
    sub === null && ((liveCount === undefined && !live.isError) || mineCount === undefined);
  return { title: t(greetingKey(hour), { handle: me.data.handle }), sub, subPending };
}

export function Greeting({ live, deps }: { live: DropList; deps: HomeDeps }) {
  const greeting = useGreeting(live, deps);
  if (greeting === null) return null;
  return (
    <div className="mt-s-2">
      <p className="text-h1 text-text">{greeting.title}</p>
      {greeting.sub ? <p className="mt-s-1 text-body-s text-text-2">{greeting.sub}</p> : null}
    </div>
  );
}

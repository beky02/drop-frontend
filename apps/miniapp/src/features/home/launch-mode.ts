"use client";

// Launch mode on Home (F83 plan D4; FRONTEND §7, BACKEND §6; contract 0.13.41 `/config` `display`): while DROP is new,
// small numbers hurt trust. A player count shows when it is above 0 and at least `minPlayersToShow`. Below that it hides
// while `launchMode` is on, and, with it off, on a drop that hasn't started yet (BACKEND §6's "brand-new drops"). Never
// "0 players". Until `/config` answers, or when it has no `display` (a 0.13.40 server), counts are judged as in launch
// mode with 50: a flash of "3 players" is what launch mode is for. Every answer still carries every count; only Home's
// cards, hero and final card hide them.
import { queryKeys, type Schemas } from "@drop/api";
import { useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

export type Display = Schemas["Config"]["display"];

/** Until `/config` says otherwise: hide counts under 50 (the contract's default threshold). */
export const UNTIL_CONFIG: Display = { launchMode: true, minPlayersToShow: 50 };

/** Whether Home shows `count` players for a drop in `status` (a winner's drop: no status, it has ended). */
export function showsCount(
  count: number,
  status: Schemas["DropStatus"] | null,
  display: Display,
): boolean {
  if (count <= 0) return false;
  if (count >= display.minPlayersToShow) return true;
  return !display.launchMode && status !== "SCHEDULED";
}

/**
 * `showsCount` with the app's `/config` display: the copy the boot read (ConfigGate) as the query cache holds it. No
 * observer of its own, so a card neither reads `/config` (a card mounts at the moments every player shares) nor gives the
 * query another client's read.
 */
export function useShowsCount(): (count: number, status: Schemas["DropStatus"] | null) => boolean {
  const client = useQueryClient();
  const cached = useSyncExternalStore(
    (onChange) => client.getQueryCache().subscribe(onChange),
    // A 0.13.40 server's `/config` has no `display`.
    () => client.getQueryData<Schemas["Config"]>(queryKeys.config)?.display,
    () => undefined,
  );
  const display = cached ?? UNTIL_CONFIG;
  return (count, status) => showsCount(count, status, display);
}

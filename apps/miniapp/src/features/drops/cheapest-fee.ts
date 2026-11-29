"use client";

// The cheapest way in (the owner, 27 Nov 2026): the lowest entry fee among the open drops the app has loaded. It
// drives the WalletChip's amber `low` (the balance can't cover it) and F26b's `drops.sub` "Pay ETB {entry}…". It never
// reads `/config`'s `defaultDrop` (a drop's own terms win; only I1 How it works explains with it, F34b). No open drop
// loaded: no fee, so no `low` and no `{entry}` line (never a guess).
import { dropsQuery, type ApiClient, type Schemas } from "@drop/api";
import { useQuery } from "@tanstack/react-query";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { joinable } from "./drop-card-action";

type Drop = Pick<Schemas["DropSummary"], "status" | "joinOpen" | "isRegistered" | "entryFeeSantim">;

/**
 * Open = the user can join it now: scheduled or live, joining not closed (`joinOpen` false: a paused drop), and not
 * joined already (its fee is behind them).
 */
export const isOpenToJoin = (drop: Drop) =>
  (drop.status === "SCHEDULED" || drop.status === "LIVE") &&
  joinable(drop) &&
  drop.isRegistered !== true;

/** The lowest entry fee among `drops` the user can join now, in santim; `null` when there is none. */
export function cheapestOpenFeeSantim(drops: readonly Drop[]): number | null {
  let cheapest: number | null = null;
  for (const drop of drops) {
    if (isOpenToJoin(drop) && (cheapest === null || drop.entryFeeSantim < cheapest)) {
      cheapest = drop.entryFeeSantim;
    }
  }
  return cheapest;
}

/** Low: the balance can't cover the cheapest open drop (equal covers it). Unknown either way: not low. */
export function isBalanceLow(balanceSantim: number | null | undefined, cheapest: number | null) {
  return typeof balanceSantim === "number" && cheapest !== null && balanceSantim < cheapest;
}

/**
 * The cheapest open fee over the live and upcoming lists the app has already loaded (read from the cache, never
 * fetched here: the shell on Winners or Me sends no list request for it).
 */
export function useCheapestOpenFee({
  api = appApi,
  session = appSession,
}: { api?: ApiClient; session?: Session } = {}) {
  const { signedIn } = useSettledSession(session);
  const live = useQuery({ ...dropsQuery(api, "live", signedIn), enabled: false });
  const upcoming = useQuery({ ...dropsQuery(api, "upcoming", signedIn), enabled: false });
  return cheapestOpenFeeSantim([...(live.data?.items ?? []), ...(upcoming.data?.items ?? [])]);
}

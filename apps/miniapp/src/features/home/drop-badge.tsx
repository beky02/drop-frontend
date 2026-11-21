"use client";

import type { Schemas } from "@drop/api";
import { useFormatDate, useT } from "@drop/i18n";

/**
 * A Home card's time badge, from the server's status and times only. No countdown: Home has no server clock (no
 * live socket; F04 plan Q1), so an upcoming drop shows its start as a date and time in Addis, a live one "Live"
 * (the card adds the red dot). It never ticks, so it reads no ticker.
 */
export function DropBadge({ drop }: { drop: Schemas["DropSummary"] }) {
  const t = useT("home");
  const formatDate = useFormatDate();
  switch (drop.status) {
    case "LIVE":
      return t("live");
    case "PAUSED":
      return t("paused");
    case "SCHEDULED":
    case "POSTPONED":
      return t("startsAt", { time: formatDate(drop.startAt, "startsAt") });
    case "CANCELLED":
      return t("cancelled");
    case "NO_WINNER":
      return t("noWinner");
    case "CLOSED":
    case "AWARDED":
    case "FULFILLED":
    case "FORFEITED":
      // The last deadline is when it ended; the start for a drop that never ran one.
      return t("endedOn", { date: formatDate(drop.deadlineAt ?? drop.startAt, "day") });
    case "DRAFT":
      return null;
  }
}

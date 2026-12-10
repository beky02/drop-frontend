"use client";

// The room's announcements and notices, for both layouts (F106: moved out of room-screen, unchanged): the two sr-only
// lines (outbid read at once, "You're leading" read politely) and the banners (Reconnecting…, paused, Drop ended, the
// `phase.soon` banner), each in an always-mounted region so it is read once when it appears (F03a A3).
import type { Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import type { LiveDrop } from "@drop/live";
import { Banner } from "@drop/ui/kit";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { PhaseBanner, phaseKindOf } from "./components/phase-line";
import { RoomBoundary } from "./room-boundary";
import type { RoomModel } from "./use-room";

/**
 * Becoming outbid, read at once (A3), and becoming the leader, read politely once (06-acceptance §8; F36): only when
 * both server answers agree. Always mounted, so each is read whatever came first.
 */
export function RoomAnnouncements({
  player,
  snapshot,
  leadingSaid,
}: Pick<RoomModel, "player" | "snapshot" | "leadingSaid">) {
  const t = useT("live");
  return (
    <>
      <p className="sr-only" aria-live="assertive">
        {player?.tone?.kind === "outbid"
          ? t("outbid", { handle: snapshot.leaderHandle ?? "" })
          : ""}
      </p>
      <p className="sr-only" aria-live="polite" data-leading-announcement>
        {leadingSaid ? t("leading") : ""}
      </p>
    </>
  );
}

/**
 * The banners under the app bar, in a region that is always mounted so each is read once when it appears (F03a A3):
 * "Reconnecting… your bids are safe", the drop paused, "Drop ended · result coming", and the `phase.soon` banner
 * before FINAL and LAST (keyed per announcement).
 */
export function RoomNotices({
  dropId,
  live,
  over,
  dropPhases,
}: {
  dropId: string;
  live: LiveDrop;
  over: boolean;
  dropPhases: Schemas["DropDetail"]["phases"] | null;
}) {
  const t = useT("live");
  const snapshot = live.snapshot!;
  const reconnecting =
    live.stopped === null && (live.connection === "stale" || live.connection === "offline");
  const soon = live.phaseSoon;
  const serverOffsetMs = live.serverOffsetMs;
  /** The `phase.soon` banner: in the live region the first time this app shows it, else just after it (seen, not read). */
  const phaseBanner = (where: "live" | "quiet") =>
    soon && !over && serverOffsetMs !== null ? (
      <RoomBoundary key={`${soon.index}@${soon.at}`} fallback={null}>
        <ReadOnce announcement={`${dropId}:${soon.index}@${soon.at}`} where={where}>
          <PhaseBanner
            soon={soon}
            nextKind={phaseKindOf(snapshot, soon.index, dropPhases)}
            serverOffsetMs={serverOffsetMs}
          />
        </ReadOnce>
      </RoomBoundary>
    ) : null;
  return (
    <>
      <div role="status" aria-live="polite" className="shrink-0">
        {reconnecting ? <Banner tone="offline" text={t("offBanner")} /> : null}
        {!reconnecting && snapshot.status === "PAUSED" ? (
          <Banner tone="info" text={t("pausedStatus")} />
        ) : null}
        {!reconnecting && over ? <Banner tone="info" text={t("endedStatus")} /> : null}
        {phaseBanner("live")}
      </div>
      <div className="shrink-0">{phaseBanner("quiet")}</div>
    </>
  );
}

/**
 * The `phase.soon` announcements already shown, per app (its QueryClient: one per page, a new one per test). The
 * announcement stays in the live view until its phase, so a room that mounts again within the minute would read it
 * again (backlog F28a L4).
 */
const readAnnouncements = new WeakMap<QueryClient, Set<string>>();

/**
 * Its children where `announcement` goes on this mount: `live` (the room's live region) the first time this app shows
 * it, `quiet` (outside it: seen, not read again) on a later mount (review S1). Both decide in the same render, before
 * either marks it read.
 */
function ReadOnce({
  announcement,
  where,
  children,
}: {
  announcement: string;
  where: "live" | "quiet";
  children: ReactNode;
}) {
  const client = useQueryClient();
  const [first] = useState(() => !readAnnouncements.get(client)?.has(announcement));
  useEffect(() => {
    const read = readAnnouncements.get(client) ?? new Set<string>();
    read.add(announcement);
    readAnnouncements.set(client, read);
  }, [client, announcement]);
  return (where === "live") === first ? children : null;
}

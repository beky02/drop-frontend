"use client";

// Detail's stage and the facts under it (C1; the boards V2Detail and A3cLive; F27b): the status pill and the clock panel
// — a running drop's lobby clock and phase, keyed on its kind (design-spec §2.5, §2.7: never the room), an upcoming
// drop's countdown to its start — then the name, what the prize is worth, the drop's code, the players, the date line
// with the Ethiopian date and, for a moved drop the player hasn't joined, where it moved (a joined player reads it on the
// bar). Every time on the server's now: the shared ticker at 250 ms (a second never lags, use-now.ts) plus the socket's
// offset, through core-ts (rule 4).
import type { Schemas } from "@drop/api";
import { remainingMs, serverNowMs } from "@drop/core-ts";
import type { LiveDrop } from "@drop/live";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { useNow } from "@drop/ui";
import { ClockPanel, CountdownBoxes, Photo, StatusPill, type StatusKind } from "@drop/ui/kit";
import { useState } from "react";
import { cardPhase, type CardPhase } from "../drops/live-clock";

const RUNNING = new Set<Schemas["DropStatus"]>(["LIVE", "PAUSED"]);
const SOON = new Set<Schemas["DropStatus"]>(["SCHEDULED", "DRAFT"]);

export const statusKind = (status: Schemas["DropStatus"]): StatusKind =>
  RUNNING.has(status) ? "live" : SOON.has(status) ? "upcoming" : "ended";

const safeUrl = (url: string | undefined) => (url && url.startsWith("https://") ? url : null);

export function DetailStage({ drop, live }: { drop: Schemas["DropDetail"]; live: LiveDrop }) {
  const t = useT("dropDetail");
  const etb = useFormatEtb();
  const dateLine = useDateLine();
  const kind = statusKind(drop.status);
  const photo = safeUrl(drop.product.imageMedium ?? drop.product.image);
  const phase = cardPhase(live);
  const clientNowMs = useNow();
  const offset = live.serverOffsetMs ?? 0;
  const nowForDates =
    clientNowMs === null
      ? Date.parse(drop.startAt)
      : serverNowMs({ clientNowMs, serverOffsetMs: offset });
  const prize = drop.product.referencePriceSantim ?? null;
  // The lobby clock ticks only while the socket speaks (F43b, TDD §9): cut off or silent, it holds the value and the
  // phase it showed when the socket stopped, dimmed, until the server's fresh answer (a held deadline isn't the drop's:
  // bids move it), as the cards do.
  const speaking = live.connection === "live";
  const [wasSpeaking, setWasSpeaking] = useState(speaking);
  const [held, setHeld] = useState<{ ms: number; phase: CardPhase | null } | null>(null);
  // State adjusted while rendering (React's pattern for state that follows a value): set only when the connection
  // changes, from the server's last state, which nothing has replaced yet.
  if (speaking !== wasSpeaking) {
    setWasSpeaking(speaking);
    const ms = speaking || clientNowMs === null ? null : live.remainingMs(clientNowMs);
    setHeld(ms === null ? null : { ms, phase });
  }
  const clockMs = speaking
    ? clientNowMs === null
      ? null
      : live.remainingMs(clientNowMs)
    : (held?.ms ?? null);
  const shownPhase = held === null ? phase : held.phase;

  return (
    <>
      <div className="relative h-62 overflow-hidden rounded-v2-card bg-stage" data-testid="stage">
        {photo ? (
          <Photo
            src={photo}
            alt=""
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
            className="absolute inset-x-0 top-0 h-40 w-full object-contain p-s-3"
          />
        ) : null}
        {drop.status === "PAUSED" ? null : (
          // A paused drop says so on the bar; the pill has no paused word, and LIVE would be wrong (review D2).
          <span className="absolute top-s-5 left-s-5">
            <StatusPill kind={kind} />
          </span>
        )}
        {kind === "live" ? (
          <div className="absolute inset-x-s-4 bottom-s-4">
            <ClockPanel
              size="card"
              remainingMs={clockMs}
              stale={held !== null || live.connection === "stale" || live.connection === "offline"}
              {...(shownPhase ?? {})}
            />
          </div>
        ) : kind === "upcoming" ? (
          <div className="absolute inset-x-s-4 bottom-s-4 rounded-v2-card bg-white px-s-5 py-s-4 shadow-float">
            <div className="mb-s-2 flex items-center justify-between gap-s-4 text-caption font-semibold">
              <span className="text-text-3">{t("startsIn")}</span>
              <span className="whitespace-nowrap text-text">
                {dateLine(drop.startAt, nowForDates)}
              </span>
            </div>
            <CountdownBoxes
              remainingMs={
                clientNowMs === null
                  ? null
                  : remainingMs({
                      deadlineMs: Date.parse(drop.startAt),
                      clientNowMs,
                      serverOffsetMs: offset,
                    })
              }
            />
          </div>
        ) : null}
      </div>
      <h1 className="mt-s-6 text-v2-title text-text">{drop.product.name}</h1>
      <div className="mt-s-4 flex items-end justify-between gap-s-5">
        {prize !== null ? (
          <div>
            <p className="text-caption text-text-3">{t("prizeWorth")}</p>
            <p className="text-h3 font-extrabold text-text tabular-nums">{etb(prize)}</p>
          </div>
        ) : (
          <span />
        )}
        <div className="flex flex-col items-end gap-s-2">
          {drop.code ? (
            <span className="rounded-xs bg-paper px-s-3 py-s-1 text-caption font-bold text-text-2 tabular-nums shadow-[inset_0_0_0_1px_var(--color-line)]">
              {drop.code}
            </span>
          ) : null}
          <span className="text-v2-body text-text-3">
            {/* The raw count: the message's plural picks "1 player" and formats it with `#` (the card's line). */}
            {t("players", { count: live.lobby?.registeredCount ?? drop.registeredCount })}
          </span>
        </div>
      </div>
      <p className="mt-s-4 text-v2-body text-text-2">
        {dateLine(drop.startAt, nowForDates, { ethiopian: true })}
      </p>
      {drop.postponedFromStartAt && !drop.isRegistered ? (
        <p className="mt-s-2 text-v2-body font-semibold text-amber-text" data-testid="moved">
          {t("movedOpen", { when: dateLine(drop.startAt, nowForDates) })}
        </p>
      ) : null}
    </>
  );
}

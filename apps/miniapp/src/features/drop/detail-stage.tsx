"use client";

// Detail's stage and the facts under it (C1; the boards V2Detail and A3cLive; F27b): the status pill and the clock panel
// — a running drop's lobby clock and phase, keyed on its kind (design-spec §2.5, §2.7: never the room), an upcoming
// drop's countdown to its start — then the name, what the prize is worth, the drop's code, the players, the date line
// with the Ethiopian date and, for a moved drop, where it moved. Every time on the server's now.
import type { Schemas } from "@drop/api";
import type { LiveDrop } from "@drop/live";
import { useDateLine, useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import { ClockPanel, CountdownBoxes, StatusPill, type StatusKind } from "@drop/ui/kit";
import { cardPhase } from "../drops/live-clock";

const RUNNING = new Set<Schemas["DropStatus"]>(["LIVE", "PAUSED"]);
const SOON = new Set<Schemas["DropStatus"]>(["SCHEDULED", "DRAFT"]);

export const statusKind = (status: Schemas["DropStatus"]): StatusKind =>
  RUNNING.has(status) ? "live" : SOON.has(status) ? "upcoming" : "ended";

const safeUrl = (url: string | undefined) => (url && url.startsWith("https://") ? url : null);

export function DetailStage({
  drop,
  live,
  clientNowMs,
  serverNowMs,
}: {
  drop: Schemas["DropDetail"];
  live: LiveDrop;
  /** The shared ticker's `Date.now()` (null before the first tick): the live clock applies the server offset itself. */
  clientNowMs: number | null;
  /** The server's now (the ticker plus the socket's offset), for the countdown and the dates. */
  serverNowMs: number | null;
}) {
  const t = useT("dropDetail");
  const etb = useFormatEtb();
  const number = useFormatNumber();
  const dateLine = useDateLine();
  const kind = statusKind(drop.status);
  const photo = safeUrl(drop.product.imageMedium ?? drop.product.image);
  const phase = cardPhase(live);
  const nowForDates = serverNowMs ?? Date.parse(drop.startAt);
  const prize = drop.product.referencePriceSantim ?? null;

  return (
    <>
      <div className="relative h-62 overflow-hidden rounded-v2-card bg-stage" data-testid="stage">
        {photo ? (
          <img
            src={photo}
            alt=""
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
            className="absolute inset-x-0 top-0 h-40 w-full object-contain p-s-3"
          />
        ) : null}
        <span className="absolute top-s-5 left-s-5">
          <StatusPill kind={kind} />
        </span>
        {kind === "live" ? (
          <div className="absolute inset-x-s-4 bottom-s-4">
            <ClockPanel
              size="card"
              remainingMs={clientNowMs === null ? null : live.remainingMs(clientNowMs)}
              {...(phase ?? {})}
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
                serverNowMs === null ? null : Math.max(0, Date.parse(drop.startAt) - serverNowMs)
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
            {t("players", { count: number(drop.registeredCount) })}
          </span>
        </div>
      </div>
      <p className="mt-s-4 text-v2-body text-text-2">
        {dateLine(drop.startAt, nowForDates, { ethiopian: true })}
      </p>
      {drop.postponedFromStartAt ? (
        <p className="mt-s-2 text-v2-body font-semibold text-amber-text" data-testid="moved">
          {drop.isRegistered
            ? t("noteMoved", { when: dateLine(drop.startAt, nowForDates) })
            : t("movedOpen", { when: dateLine(drop.startAt, nowForDates) })}
        </p>
      ) : null}
    </>
  );
}

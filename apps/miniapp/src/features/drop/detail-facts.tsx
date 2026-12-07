"use client";

// The MIX page's first screen under the photos (F90; the board's lines 41–89): the name block (the kit tag, the name,
// what the prize is worth, the drop's code to copy), the "when" card, and what the drop can cost. Every number is the
// server's: the drop's terms, the wallet's balance, the lobby's count. Every time is on the server's clock: the shared
// ticker plus the socket's offset, through core-ts (rule 4). The blocks contract 0.13.44 has no data for (who joined in
// the last hour) are left out until F90b (request 027).
import type { Schemas } from "@drop/api";
import { remainingMs, serverNowMs } from "@drop/core-ts";
import { useDateLine, useFormatEtb, useLocale, useT } from "@drop/i18n";
import type { LiveDrop } from "@drop/live";
import { useNow } from "@drop/ui";
import { ClockPanel } from "@drop/ui/kit";
import { memo, useState, type ReactNode } from "react";
import { useToasts } from "../../state/toasts";
import { cardPhase, type CardPhase } from "../drops/live-clock";
import { split } from "./countdown-words";
import { BriefcaseIcon, CalendarIcon, CopyIcon, PeopleIcon, TickIcon } from "./detail-icons";
import { isFreeEntry } from "../join/entry-label";

/** The board's 12 px captions; Amharic gets 13 (CLAUDE.md rule 8). */
export function useSmall(): string {
  return useLocale() === "am" ? "text-caption" : "text-micro";
}

/** The amount without its currency ("85,000" of "ETB 85,000"): the board sets ETB apart, smaller. */
export const digitsOf = (formatted: string) => formatted.replace(/^ETB\s/, "");

/** The page's white cards (the V3 card corner, the 1 px line). */
export const CARD = "rounded-v3-card bg-white inset-shadow-ring-1";

export function DetailHead({ drop }: { drop: Schemas["DropDetail"] }) {
  const t = useT("dropDetail");
  const etb = useFormatEtb();
  const small = useSmall();
  const push = useToasts((state) => state.push);
  const prize = drop.product.referencePriceSantim ?? null;
  const copy = () => {
    if (!drop.code) return;
    void navigator.clipboard
      ?.writeText(drop.code)
      .then(() => push({ title: t("codeCopied"), tone: "success" }))
      .catch(() => {});
  };
  return (
    <>
      {drop.product.kind === "KIT" ? (
        <span
          className={`mt-s-7 inline-flex h-6.5 items-center gap-s-2 self-start rounded-pill bg-mint-soft px-s-4 font-bold text-link ${small}`}
        >
          <BriefcaseIcon className="size-3.5" />
          {t("kitTag")}
        </span>
      ) : null}
      <h1
        className="mt-s-5 font-extrabold text-text"
        style={{ fontSize: 24, lineHeight: "30px", letterSpacing: -0.3 }}
      >
        {drop.product.name}
      </h1>
      <div className="mt-s-4 flex items-end justify-between gap-s-4">
        {prize !== null ? (
          <div>
            <p className={`font-semibold text-text-3 ${small}`}>{t("prizeWorth")}</p>
            <p className="mt-0.5 flex items-baseline gap-s-1 font-extrabold text-green-text tabular-nums">
              <span style={{ fontSize: 15 }}>ETB</span>
              <span style={{ fontSize: 32, lineHeight: "36px", letterSpacing: -0.8 }}>
                {digitsOf(etb(prize))}
              </span>
            </p>
          </div>
        ) : (
          <span />
        )}
        {drop.code ? (
          <button
            type="button"
            onClick={copy}
            aria-label={`${t("copyCode")} ${drop.code}`}
            className="flex min-h-12 shrink-0 items-center focus-ring"
          >
            <span
              className={`flex h-8 items-center gap-s-2 rounded-md bg-white px-s-4 font-bold text-text-2 inset-shadow-ring-1 ${small}`}
            >
              {t("code")}
              <b className="text-text" style={{ letterSpacing: 0.4 }}>
                {drop.code}
              </b>
              <CopyIcon className="size-3.5" />
            </span>
          </button>
        ) : null}
      </div>
    </>
  );
}

/** Four boxes, days to seconds (the board's 54 px boxes; "00 days" stays): a `timer` named in words, never announced. */
const StartBoxes = memo(function StartBoxes({ ms }: { ms: number | null }) {
  const common = useT("common");
  const parts = ms === null ? null : split(ms);
  const cells = [
    { unit: "unitDays", value: parts?.days ?? null },
    { unit: "unitHrs", value: parts?.hours ?? null },
    { unit: "unitMin", value: parts?.minutes ?? null },
    { unit: "unitSec", value: parts?.seconds ?? null },
  ] as const;
  const label =
    parts === null
      ? undefined
      : cells
          .filter(({ unit, value }) => unit !== "unitDays" || value !== 0) // the box shows "00", the words skip it
          .map(({ unit, value }) => `${value} ${common(unit)}`)
          .join(" ");
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={label}
      data-countdown={parts === null ? "placeholder" : undefined}
      className="mt-s-3 grid grid-cols-4 gap-s-3"
    >
      {cells.map(({ unit, value }) => (
        <span
          key={unit}
          aria-hidden="true"
          data-unit={unit}
          className="flex flex-col items-center justify-center rounded-box bg-paper"
          style={{ height: 54 }}
        >
          <b
            data-digits
            className="font-extrabold tabular-nums"
            style={{ fontSize: 22, lineHeight: "26px" }}
          >
            {value === null ? "––" : String(value).padStart(2, "0")}
          </b>
          <span className="text-caption text-text-3">{common(unit)}</span>
        </span>
      ))}
    </div>
  );
});

/**
 * A running drop's lobby clock (design-spec §2.5, §2.7: never the room), today's: it ticks only while the socket speaks
 * (F43b, TDD §9); cut off or silent, it holds the value and the phase it showed, dimmed, until the server's fresh answer.
 */
function LobbyClock({ live }: { live: LiveDrop }) {
  const clientNowMs = useNow();
  const phase = cardPhase(live);
  const speaking = live.connection === "live";
  const [wasSpeaking, setWasSpeaking] = useState(speaking);
  const [held, setHeld] = useState<{ ms: number; phase: CardPhase | null } | null>(null);
  // State adjusted while rendering, set only when the connection changes, from the server's last state.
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
    <div className="mt-s-3">
      <ClockPanel
        size="card"
        remainingMs={clockMs}
        stale={held !== null || live.connection === "stale" || live.connection === "offline"}
        {...(shownPhase ?? {})}
      />
    </div>
  );
}

export function WhenCard({ drop, live }: { drop: Schemas["DropDetail"]; live: LiveDrop }) {
  const t = useT("dropDetail");
  const dateLine = useDateLine();
  const small = useSmall();
  const clientNowMs = useNow();
  const offset = live.serverOffsetMs ?? 0;
  const nowForDates =
    clientNowMs === null
      ? Date.parse(drop.startAt)
      : serverNowMs({ clientNowMs, serverOffsetMs: offset });
  const running = drop.status === "LIVE" || drop.status === "PAUSED";
  const upcoming = drop.status === "SCHEDULED" || drop.status === "DRAFT";
  const players = (
    <span className="inline-flex items-center gap-s-1 text-caption font-extrabold">
      <PeopleIcon className="size-4" />
      {/* The raw count: the message's plural picks "1 player" and formats it with `#`. */}
      {t("players", { count: live.lobby?.registeredCount ?? drop.registeredCount })}
    </span>
  );
  return (
    <section className={`mt-s-6 p-s-6 ${CARD}`} data-testid="when">
      <div className="flex items-center justify-between gap-s-3">
        <span className={`font-semibold text-text-3 ${small}`}>
          {upcoming ? t("startsIn") : null}
        </span>
        {players}
      </div>
      {upcoming ? (
        <StartBoxes
          ms={
            clientNowMs === null
              ? null
              : remainingMs({
                  deadlineMs: Date.parse(drop.startAt),
                  clientNowMs,
                  serverOffsetMs: offset,
                })
          }
        />
      ) : running ? (
        <LobbyClock live={live} />
      ) : null}
      <p className="mt-s-4 flex items-center gap-s-2 text-caption text-text-2">
        <CalendarIcon className="size-4" />
        {dateLine(drop.startAt, nowForDates, { ethiopian: true })}
      </p>
      {drop.postponedFromStartAt && !drop.isRegistered ? (
        <p className="mt-s-2 text-caption font-semibold text-amber-text" data-testid="moved">
          {t("movedOpen", { when: dateLine(drop.startAt, nowForDates) })}
        </p>
      ) : null}
    </section>
  );
}

function Tile({ label, value, max = false }: { label: string; value: string; max?: boolean }) {
  const small = useSmall();
  return (
    <div className={`rounded-box px-s-3 py-s-4 ${max ? "bg-green-tint" : "bg-paper"}`}>
      <p className={`font-semibold ${max ? "text-green-text" : "text-text-3"} ${small}`}>{label}</p>
      <b
        className={`mt-0.5 block font-extrabold whitespace-nowrap tabular-nums ${max ? "text-green-text" : ""}`}
        style={{ fontSize: 16 }}
      >
        {value}
      </b>
    </div>
  );
}

export function CostCard({
  drop,
  balance,
  onPrices,
}: {
  drop: Schemas["DropDetail"];
  /** The balance line: the wallet's balance and the bids it covers after the entry (plan D1), or null for no line. */
  balance: { santim: number; bids: number } | null;
  onPrices: () => void;
}) {
  const t = useT("dropDetail");
  const etb = useFormatEtb();
  const small = useSmall();
  const ladder = drop.ladderSantim;
  const min = Math.min(...ladder);
  const max = Math.max(...ladder);
  return (
    <section
      className={`mt-s-5 p-s-6 ${CARD}`}
     
      aria-labelledby="cost-title"
      data-testid="cost"
    >
      <h2 id="cost-title" className={`font-semibold text-text-3 ${small}`}>
        {t("costTitle")}
      </h2>
      <div className="mt-s-3 grid grid-cols-3 gap-s-3">
        <Tile
          label={t("entry")}
          value={isFreeEntry(drop.entryFeeSantim) ? t("free") : etb(drop.entryFeeSantim)}
        />
        <Tile
          label={t("eachBid")}
          value={min === max ? etb(min) : `${etb(min)}–${digitsOf(etb(max))}`}
        />
        <Tile label={t("maxSpend")} value={etb(drop.maxSpendSantim)} max />
      </div>
      {balance ? (
        <p
          data-testid="covers"
          className="mt-s-4 flex items-center gap-s-3 rounded-box bg-green-tint px-s-5 py-s-4 text-caption font-bold text-green-text"
        >
          <TickIcon className="size-3.5" />
          {t("covers", { balance: etb(balance.santim), bids: balance.bids })}
        </p>
      ) : null}
      <button
        type="button"
        onClick={onPrices}
        className="mt-s-2 min-h-12 text-caption font-bold text-link focus-ring"
      >
        {t("seePrices")} ›
      </button>
    </section>
  );
}

/** A heading for the page's lower blocks (18 px, 800). */
export function BlockTitle({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-v2-title font-extrabold text-text">
      {children}
    </h2>
  );
}

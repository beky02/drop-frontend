"use client";

// A business kit's big card on Home (F83 plan D3; FRONTEND §5.3, the board's kits row): the picture stage with its
// pill (or "✓ You're in"), the Business kit tag, the name, the item chips, the prize box (worth | players and when),
// the card's own "Max spend ETB …" (`DropSummary.maxSpendSantim`, never the detail's or `/config`'s), "Starts in" with 4
// boxes (days · hrs · min · sec) on the server's clock, and the card's one button. No bell (the owner). A live kit shows
// LIVE, its bidding count and its button, with no clock and no socket (plan D3: the live big card isn't drawn); an
// upcoming kit at 0 shows 00 until its row says LIVE. Amounts from the drop (rule 7), formatted at render.
import type { Schemas } from "@drop/api";
import { countdownParts, remainingMs } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { NO_TIME, useNow } from "@drop/ui";
import { StatusPill } from "@drop/ui/kit";
import { memo, useId, type CSSProperties } from "react";
import { ShellLink } from "../../shell/shell-link";
import { detailHref } from "../drops/drop-card-action";
import { useEndedInCache } from "../drops/ended-drop";
import { isRunning } from "../drops/drops-filter";
import { CardAction, CardBox, JoinedTag, Prize, Stage } from "./card-parts";
import { useAction, useWhen } from "./home-card";
import { UsersIcon } from "./icons";
import { CalendarIcon, ItemChips, KitTag, ShieldIcon } from "./kit-parts";
import { useShowsCount } from "./launch-mode";
import { useHomeOffset } from "./server-offset";

type Drop = Schemas["DropSummary"];

/** The board's one-off sizes, inline (the shared stylesheet every route loads gets no utility for them). */
const AT = {
  // 300 px from a 372 px screen up; at 360 px 288, so the next card peeks 32 px and its button is never a sliver
  // narrower than a 24 px target (axe's target-size).
  card: { width: "min(300px, calc(100vw - 72px))" },
  fluid: { width: "100%", height: "100%" },
  stage: { height: 196 },
  boxes: { display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6 },
  box: { height: 50 },
  // The prize as wide as it needs; players and the date take the rest and wrap (Amharic, a long date line).
  prize: { display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", gap: 12 },
  // The desktop board's prize (F93 D3, taken by F97): a 13 px "ETB" before a 22/28 figure.
  unit: { fontSize: 13, lineHeight: "28px", marginRight: 4 },
  figure: { fontSize: 22, lineHeight: "28px" },
} satisfies Record<string, CSSProperties>;

type Unit = "unitDays" | "unitHrs" | "unitMin" | "unitSec";
const UNITS: Unit[] = ["unitDays", "unitHrs", "unitMin", "unitSec"];
const NO_DIGITS = NO_TIME.split(":")[1]!;

/** The 4 boxes, days · hrs · min · sec (FRONTEND §5.4), two digits each; a `timer` named in words, never announced. */
export const FourBoxes = memo(function FourBoxes({ remaining }: { remaining: number | null }) {
  const t = useT("common");
  const parts = remaining === null ? null : countdownParts(remaining);
  // countdownParts's clock is `h:mm:ss` with days, `m:ss` under an hour: cut at its colons.
  const [sec, min, hrs = "0"] = parts?.clock.split(":").reverse() ?? [];
  const values = parts ? [String(parts.days), hrs, min!, sec!] : [null, null, null, null];
  const label = parts
    ? UNITS.map((unit, i) => `${Number(values[i])} ${t(unit)}`).join(" ")
    : undefined;
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={label}
      data-countdown={parts ? undefined : "placeholder"}
      className="mt-s-2"
      style={AT.boxes}
    >
      {UNITS.map((unit, i) => (
        <span
          key={unit}
          aria-hidden="true"
          data-unit={unit}
          className="flex flex-col items-center justify-center rounded-box bg-paper"
          style={AT.box}
        >
          <span data-digits className="text-v2-title font-extrabold text-text tabular-nums">
            {values[i] === null ? NO_DIGITS : values[i]!.padStart(2, "0")}
          </span>
          <span className="text-micro whitespace-nowrap text-text-3">{t(unit)}</span>
        </span>
      ))}
    </div>
  );
});

/** The boxes on the one ticker and Home's server offset: only they re-render each tick. */
function KitCounter({ startAt }: { startAt: string }) {
  const offset = useHomeOffset();
  const now = useNow();
  const left =
    now === null
      ? null
      : remainingMs({
          deadlineMs: Date.parse(startAt),
          clientNowMs: now,
          serverOffsetMs: offset ?? 0,
        });
  return <FourBoxes remaining={left} />;
}

/**
 * The desktop grid's prize (F93 D3): the formatted amount split at its first space, "ETB" small before the figure; the
 * whole amount as one when the format has no space. The figure is `formatEtb`'s, never re-derived (rule 3).
 */
function DesktopPrize({ santim }: { santim: number }) {
  const etb = useFormatEtb();
  const text = etb(santim);
  const cut = text.search(/\s/);
  return (
    <span className="font-extrabold whitespace-nowrap text-text tabular-nums">
      {cut > 0 ? (
        <>
          <span style={AT.unit}>{text.slice(0, cut)}</span>
          <span style={AT.figure}>{text.slice(cut + 1)}</span>
        </>
      ) : (
        <span style={AT.figure}>{text}</span>
      )}
    </span>
  );
}

/** "Max spend ETB 168": the drop's own cap, entry + its ladder (left out when a 0.13.40 answer lacks it). */
export function MaxChip({ drop }: { drop: Drop }) {
  const t = useT("home");
  const etb = useFormatEtb();
  if (typeof drop.maxSpendSantim !== "number") return null;
  return (
    <span className="mt-s-3 inline-flex h-6.5 items-center gap-s-2 rounded-pill bg-green-tint px-s-4 text-micro font-bold text-green-text">
      <ShieldIcon className="size-3.5" />
      {t("kits.maxSpend", { max: etb(drop.maxSpendSantim) })}
    </span>
  );
}

export function KitCard({
  drop,
  guest,
  priority = false,
  fluid = false,
}: {
  drop: Drop;
  guest: boolean;
  priority?: boolean;
  /** The desktop Home's grid (F93): the column's width, not the sideways row's 300 px. */
  fluid?: boolean;
}) {
  const t = useT("home");
  const card = useT("dropCard");
  const nameId = useId();
  // In the desktop grid every card button is soft: the page's one strong button is Next up's (F97 plan D6).
  const action = useAction(drop, guest, fluid);
  const when = useWhen(drop);
  const shows = useShowsCount();
  // A drop its own cache says ended (a close's facts, the result read) is no card, as Home's live card (F75b; review L5).
  const ended = useEndedInCache(drop.id);
  const running = isRunning(drop);
  const joined = drop.isRegistered === true;
  const count = drop.registeredCount;
  const players = shows(count, drop.status)
    ? running
      ? t("bidding", { count })
      : card("players", { count })
    : null;
  const prize = drop.product.referencePriceSantim ?? null;
  const state = running
    ? joined
      ? "live-joined"
      : "live"
    : joined
      ? "upcoming-joined"
      : "upcoming";
  if (ended) return null;
  return (
    <div className="shrink-0" style={fluid ? AT.fluid : AT.card}>
      <CardBox labelledBy={nameId} state={state} className="flex h-full flex-col">
        <div style={AT.stage}>
          <Stage
            imageUrl={drop.product.imageMedium ?? drop.product.image}
            priority={priority}
            className="h-full rounded-lg"
          >
            {joined && !running ? null : (
              <span className="absolute top-s-5 left-s-5">
                <StatusPill kind={running ? "live" : "upcoming"} />
              </span>
            )}
            {joined ? (
              <span className="absolute top-s-5 right-s-4">
                <JoinedTag />
              </span>
            ) : null}
          </Stage>
        </div>
        <div className="mt-s-5 px-s-1">
          <KitTag />
          <h3 id={nameId} className="mt-s-2 truncate text-v2-title text-text">
            {/* The stretched link: a tap anywhere on the card opens the drop's Detail (FRONTEND §2). */}
            <ShellLink
              href={detailHref(drop) ?? "/drops/"}
              className="rounded-xs py-3.5 focus-ring after:absolute after:inset-0"
            >
              {drop.product.name}
            </ShellLink>
          </h3>
          <ItemChips drop={drop} />
          <div
            className="mt-s-4 rounded-box bg-paper px-s-6 py-s-4"
            style={prize === null ? undefined : AT.prize}
          >
            {/* "Prize worth" only with its figure: a null worth (the contract allows it) leaves the column out. */}
            {prize !== null ? (
              <div>
                <p className="text-micro text-text-3">{t("kits.prize")}</p>
                {fluid ? (
                  <DesktopPrize santim={prize} />
                ) : (
                  <Prize santim={prize} className="text-v2-title" />
                )}
              </div>
            ) : null}
            <div
              className={`flex min-w-0 flex-col justify-center gap-s-1 text-caption text-text-2 ${
                prize === null ? "" : "border-l border-line pl-s-5"
              }`}
            >
              {players ? (
                <span className="flex items-center gap-s-2 font-bold text-text">
                  <UsersIcon className="size-3.5 shrink-0" />
                  {/* The desktop grid's cells keep one line each (F93 D3): the column is wide enough at 1024. */}
                  <span className={`min-w-0 ${fluid ? "whitespace-nowrap" : ""}`}>{players}</span>
                </span>
              ) : null}
              <span className="flex items-center gap-s-2">
                <CalendarIcon className="size-3.5 shrink-0" />
                <span className={`min-w-0 ${fluid ? "whitespace-nowrap" : ""}`}>
                  {running ? t("liveNow") : when}
                </span>
              </span>
            </div>
          </div>
          <MaxChip drop={drop} />
        </div>
        {running ? null : (
          <div className="mt-s-5 px-s-1">
            <p className="text-micro font-semibold text-text-3">{card("startsIn")}</p>
            <KitCounter startAt={drop.startAt} />
          </div>
        )}
        <div className="mt-auto">
          {action ? <CardAction action={action} describedBy={nameId} /> : null}
        </div>
      </CardBox>
    </div>
  );
}

"use client";

// A Later this week tile (F92, the owner's Version B board): two per row, no button, the whole tile opens the Detail.
// The photo (116 px) with the dark day chip ("Tomorrow · 7:30 PM", "Sat · 8:00 PM": Addis time by the server's clock),
// the Business kit tag on a kit, the name (2 lines), the prize, then the players (Home's launch-mode rule) or what the
// kit holds; "Moved to …" for a postponed drop (D15). The green ✓ on a drop the user is in; no bell (the owner, 7 Dec).
// Tiles never follow their drop: a day ahead has nothing live to show.
import type { Schemas } from "@drop/api";
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { CheckIcon } from "@drop/ui";
import type { CSSProperties } from "react";
import { ShellLink } from "../../shell/shell-link";
import { Prize, Stage, useServerMinute } from "../home/card-parts";
import { useDayWord } from "../home/day-word";
import { useWhen } from "../home/home-card";
import { KitTag, useItemLabel } from "../home/kit-parts";
import { kitItems } from "../home/kinds";
import { useShowsCount } from "../home/launch-mode";
import { detailHref } from "./drop-card-action";

type Drop = Schemas["DropSummary"];

/**
 * Past the first rows, a tile off screen skips its layout and paint until it nears the screen (plan D14). Set on the
 * client only (the list is fetched there): never an inline style in the exported HTML (CSP).
 */
const OFF_SCREEN: CSSProperties = { contentVisibility: "auto", containIntrinsicSize: "auto 250px" };

export function WeekTile({ drop, lazy }: { drop: Drop; lazy: boolean }) {
  const t = useT("drops");
  const card = useT("dropCard");
  const home = useT("home");
  const etb = useFormatEtb();
  const formatDate = useFormatDate();
  const dayWord = useDayWord();
  const shows = useShowsCount();
  const label = useItemLabel();
  const when = useWhen(drop);
  const now = useServerMinute(Date.parse(drop.startAt));
  const chip = t("dayChip", {
    day: dayWord(drop.startAt, now),
    time: formatDate(drop.startAt, "clock"),
  });
  const isKit = drop.product.kind === "KIT";
  const prize = drop.product.referencePriceSantim ?? null;
  const meta = isKit
    ? kitItems(drop).map(label).join(" · ") || null
    : shows(drop.registeredCount, drop.status)
      ? card("players", { count: drop.registeredCount })
      : null;
  const joined = drop.isRegistered === true;
  return (
    <article
      data-card={joined ? "tile-joined" : "tile"}
      style={lazy ? OFF_SCREEN : undefined}
      className="relative w-full min-w-0 rounded-lg bg-white shadow-card"
    >
      <ShellLink
        href={detailHref(drop) ?? "/drops/"}
        aria-label={t("tileL", {
          name: drop.product.name,
          prize: prize === null ? "" : etb(prize),
          when: drop.postponedFromStartAt ? when : chip,
        })}
        className="flex h-full flex-col rounded-lg px-s-3 pt-s-3 pb-s-5 text-text focus-ring"
      >
        <Stage
          imageUrl={drop.product.imageSmall ?? drop.product.imageMedium ?? drop.product.image}
          priority={false}
          className="h-29 rounded-box"
        >
          <span className="absolute bottom-1.75 left-1.75 inline-flex h-5.5 max-w-[calc(100%-14px)] items-center overflow-hidden rounded-pill bg-indigo px-s-3 text-micro font-bold whitespace-nowrap text-white">
            {chip}
          </span>
        </Stage>
        {isKit ? (
          <span className="mt-s-3 flex">
            <KitTag />
          </span>
        ) : null}
        <span className="mt-s-2 line-clamp-2 min-h-10 text-body-s font-bold">
          {drop.product.name}
        </span>
        {prize !== null ? <Prize santim={prize} className="mt-0.5 text-body-l" /> : null}
        {meta ? <span className="mt-0.5 line-clamp-2 text-micro text-text-3">{meta}</span> : null}
        {drop.postponedFromStartAt ? (
          <span className="mt-0.5 text-micro font-semibold text-text-2">{when}</span>
        ) : null}
      </ShellLink>
      {joined ? (
        <span
          role="img"
          aria-label={home("youreIn")}
          className="absolute top-s-6 right-s-6 flex size-7 items-center justify-center rounded-pill bg-green-tint text-green-text"
        >
          <CheckIcon className="size-4" />
        </span>
      ) : null}
    </article>
  );
}

"use client";

// V3's small "Your drops" card (docs/drop-handoff-v3/FRONTEND.md §4 item 5; F77): the picture tile, the date line, the
// name and "✓ You're in", for a drop the player joined; F80 places it in the signed-in Home's sideways row. A running
// drop's date line is "Live now" (red: LIVE only): its live state is Next up's.
import { useDateLine, useT } from "@drop/i18n";
import { CheckIcon } from "@drop/ui";
import { useId } from "react";
import { ShellLink } from "../../shell/shell-link";
import { CardBox, Stage, useServerMinute } from "./card-parts";

export function SmallCard({
  href,
  name,
  imageUrl,
  startAt,
  live = false,
}: {
  /** The joined drop's next page (the waiting room, or the room once live). */
  href: `/${string}`;
  name: string;
  imageUrl: string | null | undefined;
  startAt: string;
  /** The drop runs (LIVE or PAUSED): "Live now" instead of its start. */
  live?: boolean;
}) {
  const home = useT("home");
  const dateLine = useDateLine();
  const nameId = useId();
  const when = dateLine(startAt, useServerMinute(Date.parse(startAt)));
  return (
    <CardBox labelledBy={nameId} state="small" className="flex w-64 shrink-0 items-center gap-s-5">
      <Stage imageUrl={imageUrl} priority={false} className="size-16 shrink-0 rounded-md" />
      <div className="flex min-w-0 flex-col">
        {live ? (
          <span className="text-caption font-bold text-red-text">{home("liveNow")}</span>
        ) : (
          <span className="text-caption font-semibold text-text-3">{when}</span>
        )}
        <h3 id={nameId} className="truncate text-v2-body font-bold text-text">
          <ShellLink
            href={href}
            className="rounded-xs py-3.5 focus-ring after:absolute after:inset-0"
          >
            {name}
          </ShellLink>
        </h3>
        <span className="inline-flex items-center gap-s-1 text-body-s font-bold text-green-text">
          <CheckIcon className="size-4" />
          {home("mIn")}
        </span>
      </div>
    </CardBox>
  );
}

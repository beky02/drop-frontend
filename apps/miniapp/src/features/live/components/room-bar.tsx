"use client";

// The room's app bar (boards.md §2): back where the user came from (My drops when opened first, F40), the LIVE pill, "1,284 in this drop" (`registeredCount`), and the
// WalletChip (amber when the balance can't pay the next fee; no "+" while top-ups are off: rule 12, the kit's default).
// No title on the board: the page's h1 is visually hidden.
import { useFormatNumber, useT } from "@drop/i18n";
import { ChevronLeftIcon } from "@drop/ui";
import { StatusPill, WalletChip } from "@drop/ui/kit";
import { useLayoutEffect, useRef } from "react";
import { ShellLink } from "../../../shell/shell-link";
import { BackLink } from "../../../lib/back";
import { RoomBoundary } from "../room-boundary";

export function RoomBar({
  registeredCount,
  balanceSantim,
  low,
  topup,
  focusTitle = false,
  backHref = "/me/drops/",
  sub,
  heading,
}: {
  registeredCount: number;
  /** The user's balance (their `you`, else `GET /wallet`); null until either answers. */
  balanceSantim: number | null;
  low: boolean;
  topup: boolean;
  /** Back from G6 (the break's screen replaced the room and the button that had focus): the title takes it (A5). */
  focusTitle?: boolean;
  /** Back's fallback when the room was opened first (practice: its Done step); else back where the user came from. */
  backHref?: `/${string}`;
  /** The line beside the pill in place of the count (practice: "Practice · bots are bidding"). */
  sub?: string;
  /** The page's (hidden) heading in place of "Live drop" (practice: "Practice drop"). */
  heading?: string;
}) {
  const common = useT("common");
  const live = useT("live");
  const t = useT("liveRoom");
  const num = useFormatNumber();
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (focusTitle) title.current?.focus({ preventScroll: true });
  }, [focusTitle]);
  return (
    <header className="relative z-10 flex h-14 shrink-0 items-center gap-s-2 bg-white pr-s-5 pl-s-1">
      <h1 ref={title} tabIndex={focusTitle ? -1 : undefined} className="sr-only">
        {heading ?? live("roomTitle")}
      </h1>
      <BackLink
        href={backHref}
        aria-label={common("back")}
        className="flex size-12 shrink-0 items-center justify-center rounded-pill text-text focus-ring"
      >
        <ChevronLeftIcon className="size-6" />
      </BackLink>
      <StatusPill kind="live" />
      <span data-count className="min-w-0 flex-1 truncate text-caption text-text-3">
        {sub ?? t("inDrop", { count: num(registeredCount) })}
      </span>
      {balanceSantim !== null ? (
        // The chip goes through the kit, which throws on a balance it refuses: the chip alone, never Back (F12d).
        <RoomBoundary fallback={null}>
          <WalletChip
            balanceSantim={balanceSantim}
            low={low}
            topup={topup}
            href="/me/wallet/"
            Link={ShellLink}
          />
        </RoomBoundary>
      ) : null}
    </header>
  );
}

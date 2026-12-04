"use client";

// The kit's DropCard wired to a drop from `GET /drops` (F26a; Home now, Drops in F26b). The lobby view only
// (design-spec §2.7): a live drop's clock, phase and counts through the cards' slots, an upcoming drop's countdown to
// its start; one action priced from the drop (drop-card-action.ts); "Moved to …" for a postponed drop (the owner,
// 27 Nov: `dropCard.moved` / `movedOpen`).
import { queryKeys, type Schemas } from "@drop/api";
import { remainingMs, serverNowMs } from "@drop/core-ts";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { useNow } from "@drop/ui";
import { CountdownBoxes, DropCard } from "@drop/ui/kit";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { ShellLink } from "../../shell/shell-link";
import { cardAction, detailHref } from "./drop-card-action";
import { useEndedInCache } from "./ended-drop";
import { isEndedStatus } from "./ended-statuses";
import { isRunning } from "./drops-filter";
import { LiveCardClock, useFollowedDrop } from "./live-clock";
import { useLiveSlots, useServerOffset } from "./live-slots";

type Drop = Schemas["DropSummary"];

/**
 * The countdown to an upcoming drop's start, on the shared ticker, with the server's offset a followed drop last saw
 * (plan D9); phone time only before any (REST has no server clock).
 */
function StartCountdown({ startAt }: { startAt: string }) {
  const slots = useLiveSlots();
  const now = useNow();
  return (
    <CountdownBoxes
      remainingMs={
        now === null
          ? null
          : remainingMs({
              deadlineMs: Date.parse(startAt),
              clientNowMs: now,
              serverOffsetMs: slots.offsetMs() ?? 0,
            })
      }
    />
  );
}

/**
 * "Starts in · Today, 8:00 PM", or "Moved to …" for a postponed drop (`postponedFromStartAt`). "Today" by the server's
 * clock (the offset a followed drop saw), as the Drops tab's Today chip (review L4).
 */
function StartLine({ drop }: { drop: Drop }) {
  const t = useT("dropCard");
  const dateLine = useDateLine();
  const now = useNow(60_000);
  const offset = useServerOffset();
  const when = dateLine(
    drop.startAt,
    now === null
      ? Date.parse(drop.startAt)
      : serverNowMs({ clientNowMs: now, serverOffsetMs: offset ?? 0 }),
  );
  if (drop.postponedFromStartAt) {
    return <span>{t(drop.isRegistered ? "moved" : "movedOpen", { when })}</span>;
  }
  return (
    <span className="flex items-center justify-between gap-s-3">
      <span>{t("startsIn")}</span>
      <span className="text-indigo">{when}</span>
    </span>
  );
}

function Meta({ players, bids }: { players: number; bids?: number }) {
  const t = useT("dropCard");
  return (
    <>
      <span>{t("players", { count: players })}</span>
      {bids !== undefined ? <span>{t("bids", { count: bids })}</span> : null}
    </>
  );
}

function useCta(drop: Drop): { label: string; href: string } | undefined {
  const t = useT("dropCard");
  const home = useT("home");
  const etb = useFormatEtb();
  const action = cardAction(drop);
  if (action === null) return undefined;
  switch (action.kind) {
    case "enterLive":
      return { label: t("enterLive"), href: action.href };
    case "inSoon":
      return { label: t("inSoon"), href: action.href };
    // A free drop's price is "Free", never "ETB 0" (review M1; the app's existing "Join · Free", as Detail's).
    case "joinLive":
      return action.feeSantim === 0
        ? { label: home("joinFree"), href: action.href }
        : { label: t("joinLive", { entry: etb(action.feeSantim) }), href: action.href };
    case "join":
      return action.feeSantim === 0
        ? { label: home("joinFree"), href: action.href }
        : { label: t("join", { entry: etb(action.feeSantim) }), href: action.href };
  }
}

function Frame({
  children,
  refFor,
}: {
  children: ReactNode;
  refFor?: (node: Element | null) => void;
}) {
  return <div ref={refFor}>{children}</div>;
}

function LiveDropCard({
  drop,
  priority,
  listSettled,
}: {
  drop: Drop;
  priority: boolean;
  listSettled: boolean;
}) {
  const endedInCache = useEndedInCache(drop.id);
  // An end seen once (the socket's event or ended status, or the drop's own cache) is kept: a drop never un-ends, and
  // the card stays gone once it lets the drop go, or once the cache forgets the drop (review L2/L3).
  const [endSeen, setEndSeen] = useState(false);
  const ended = endedInCache || endSeen;
  const { ref, live, followed } = useFollowedDrop(drop.id, { listSettled, ended });
  const endNow =
    endedInCache || live.end !== null || (live.status !== null && isEndedStatus(live.status));
  if (endNow && !endSeen) setEndSeen(true);
  const queryClient = useQueryClient();
  // The lists are out of date: marked for their next reader (a mount, a return), never read now (R5).
  useEffect(() => {
    if (endSeen)
      void queryClient.invalidateQueries({ queryKey: queryKeys.allDrops, refetchType: "none" });
  }, [endSeen, queryClient]);
  const cta = useCta(drop);
  // An end reads no list (F75b, the review's R5: never a REST read to confirm an end, the close's second for every
  // player): the card leaves Live at once, from the event or the drop's own cache, with its Join (review S1/Q2/M1); the
  // list's next read (or the live store's writer, F75) takes the row out.
  if (ended) return null;
  // The lobby's counts once it has them (B21), else the list's.
  const players = live.lobby?.registeredCount ?? drop.registeredCount;
  // No count from either: no bids line (never a made-up "0 bids", review C6).
  const bids = live.lobby?.bidCount ?? drop.bidCount;
  return (
    <Frame refFor={ref}>
      <DropCard
        variant="live"
        clock={<LiveCardClock dropId={drop.id} live={live} followed={followed} />}
        name={drop.product.name}
        imageUrl={drop.product.imageMedium ?? drop.product.image}
        prizeSantim={drop.product.referencePriceSantim ?? null}
        href={detailHref(drop) ?? "/drops/"}
        cta={cta}
        meta={<Meta players={players} bids={bids} />}
        priority={priority}
        Link={ShellLink}
      />
    </Frame>
  );
}

function UpcomingDropCard({ drop, priority }: { drop: Drop; priority: boolean }) {
  const cta = useCta(drop);
  return (
    <DropCard
      variant={drop.isRegistered ? "joined" : "upcoming"}
      clock={<StartCountdown startAt={drop.startAt} />}
      startLine={<StartLine drop={drop} />}
      name={drop.product.name}
      imageUrl={drop.product.imageMedium ?? drop.product.image}
      prizeSantim={drop.product.referencePriceSantim ?? null}
      href={detailHref(drop) ?? "/drops/"}
      cta={cta}
      meta={<Meta players={drop.registeredCount} />}
      priority={priority}
      Link={ShellLink}
    />
  );
}

/**
 * A drop's card on Home or Drops: live (followed through a slot) or upcoming. `listSettled`: false while the list it came
 * from is read again because it was out of date: a live card waits for its answer before following (F75b).
 */
export function DropListCard({
  drop,
  priority = false,
  listSettled = true,
}: {
  drop: Drop;
  priority?: boolean;
  listSettled?: boolean;
}) {
  return isRunning(drop) ? (
    <LiveDropCard drop={drop} priority={priority} listSettled={listSettled} />
  ) : (
    <UpcomingDropCard drop={drop} priority={priority} />
  );
}

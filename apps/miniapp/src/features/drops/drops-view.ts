"use client";

// The Drops tab's page rules (F92), one view for its two layouts (F94 plan D7): the phone page and, from 1024 px, the
// desktop board read the same week, chip, chips, trust line and states from here, so the two can't drift. Moved out of
// drops-screen.tsx unchanged: the server's today on the shared minute ticker, the chip in the URL (replaced, never
// pushed), the empty chip kept in its place, the trust line only when it is true of every drop in view, Just ended's
// `/winners` on All only, and the ● N LIVE pill's scroll to Live now (back to All first when filtered).
import { toProblem, winnersQuery, type ApiClient, type Schemas } from "@drop/api";
import { serverNowMs, toEthiopian } from "@drop/core-ts";
import { useFormatDate, useLocale, useT } from "@drop/i18n";
import { useNowSelect } from "@drop/ui";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef } from "react";
import { useDefaultDrop, type DefaultDrop } from "../../config/use-default-drop";
import { addisDay } from "../../lib/addis-date";
import { useHomeOffset } from "../home/server-offset";
import { useSlow } from "../home/use-slow";
import { useHeardMap, type Heard } from "./heard-status";
import { listSettled } from "./live-clock";
import {
  addisDayStart,
  chipsOf,
  filterWeek,
  inView,
  trustShown,
  typeFrom,
  typeParam,
  weekOf,
  type DropType,
  type Week,
} from "./week";

export type DropsList = UseQueryResult<{ items: Schemas["DropSummary"][] }>;

/** A list whose first load failed (a failed refetch keeps the loaded list; the banner says why). */
export const firstLoadFailed = (list: DropsList) => list.isError && list.data === undefined;

/** The chips' copy keys (the phone's chips, the desktop's filter rows). */
export const CHIP_KEY = {
  all: "chip.all",
  kit: "chip.kit",
  phone: "chip.phone",
  tv: "chip.tv",
  appliance: "chip.appliance",
  joined: "chip.joined",
} as const satisfies Record<DropType, string>;

/** An empty chip's line. */
const EMPTY_KEY = { kit: "emptyKit", joined: "emptyJoined" } as const;

export type Chip = { type: DropType; count: number };

/** The week as the page shows it, once the lists and the server's today are in. */
export interface ReadyView {
  /** The server's today (Addis midnight), checked on the shared minute ticker. */
  nowMs: number;
  /** The week under the chosen chip. */
  shown: Week;
  /** The chips (zero ones left out, Joined only signed in), with an empty chosen one kept in its place. */
  chips: Chip[];
  /** `/config`'s `defaultDrop` when the trust line is true of every drop in view; otherwise null (the line hides). */
  trust: DefaultDrop | null;
  /** Nothing in the week at all. */
  nothing: boolean;
  /** Something in the week, nothing under the chosen chip: its line. */
  empty: "emptyKit" | "emptyJoined" | "emptyType" | null;
  /** Both lists answered on this visit (the cards follow their drops only then). */
  listSettled: boolean;
}

export interface DropsView {
  settled: boolean;
  signedIn: boolean;
  guest: boolean;
  type: DropType;
  setType: (type: DropType) => void;
  /** The Live now section's id (the pill scrolls to it). */
  liveId: string;
  scrollToLive: () => void;
  /** Every live drop, whatever the chip (the pill); null before the week is in. */
  liveCount: number | null;
  /** The first load is taking long (the slow note). */
  slow: boolean;
  /** A list's first load failed: the G-state and its retry. */
  failed: { network: boolean; retry: () => void; busy: boolean } | null;
  /** The week, or null while it loads (or on failure). */
  ready: ReadyView | null;
  /** Just ended's rows (`/winners` on All only; none while it loads or when it fails). */
  winners: readonly Schemas["Winner"][];
}

/** The chip in the URL (`?type=`), and a way to choose one (replaced: a chip is no history entry). */
function useType(signedIn: boolean): [DropType, (type: DropType) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const asked = typeFrom(params.get("type"));
  // Joined comes with a session: a guest's link to it shows All.
  const type = asked === "joined" && !signedIn ? "all" : asked;
  const choose = (next: DropType) => {
    const param = typeParam(next);
    router.replace(param === null ? pathname : `${pathname}?type=${param}`, { scroll: false });
  };
  return [type, choose];
}

/** The chips, with a chosen chip that has nothing this week kept in its own place (F92 review D8). */
function chipsWith(week: Week, type: DropType, signedIn: boolean): Chip[] {
  const chips = chipsOf(week, { signedIn });
  // Kits after All, a category before Joined, Joined last: never off screen at the row's end.
  if (!chips.some((chip) => chip.type === type)) {
    const joinedAt = chips.findIndex((chip) => chip.type === "joined");
    const at = type === "kit" ? 1 : type === "joined" || joinedAt < 0 ? chips.length : joinedAt;
    chips.splice(at, 0, { type, count: 0 });
  }
  return chips;
}

export function useDropsView({
  api,
  live,
  upcoming,
  joinedPending,
  settled,
  signedIn,
  heard,
}: {
  api: ApiClient;
  live: DropsList;
  upcoming: DropsList;
  /** "Joined" is still unknown for a signed-in user: the cards and chips wait. */
  joinedPending: boolean;
  settled: boolean;
  signedIn: boolean;
  heard: Heard;
}): DropsView {
  const offset = useHomeOffset();
  // The server's today (core-ts: the pong's offset, else the shared lists' X-Server-Time, else the phone's: F92 plan
  // D5), checked on the shared minute ticker: the sections, the caption and the day words change only at Addis
  // midnight, so the page re-renders then, not every minute (F92 review Q3).
  const nowMs = useNowSelect(60_000, (now) =>
    now === null
      ? null
      : addisDayStart(serverNowMs({ clientNowMs: now, serverOffsetMs: offset ?? 0 })),
  );
  const heardMap = useHeardMap(heard);
  const [type, setType] = useType(signedIn);
  const terms = useDefaultDrop(api).data;
  const winners = useQuery({ ...winnersQuery(api), enabled: settled && type === "all" });
  const liveId = useId();
  const scrollPending = useRef(false);

  const pending = live.isPending || upcoming.isPending || joinedPending || nowMs === null;
  const slow = useSlow(pending && !live.isError && !upcoming.isError);
  const failedList = firstLoadFailed(live) ? live : firstLoadFailed(upcoming) ? upcoming : null;
  const week: Week | null =
    pending || failedList || nowMs === null
      ? null
      : weekOf(live.data?.items ?? [], upcoming.data?.items ?? [], { nowMs, heard: heardMap });

  const scrollToLive = () => {
    const section = document.getElementById(liveId);
    if (section) {
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
      section.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    } else if (type !== "all") {
      // Live now is under another chip: back to All, then there.
      scrollPending.current = true;
      setType("all");
    }
  };
  useEffect(() => {
    if (scrollPending.current && type === "all" && document.getElementById(liveId)) {
      scrollPending.current = false;
      document.getElementById(liveId)?.scrollIntoView({ block: "start" });
    }
  });

  let ready: ReadyView | null = null;
  if (week !== null && nowMs !== null) {
    const shown = filterWeek(week, type);
    const drops = inView(shown);
    const nothing = inView(week).length === 0;
    ready = {
      nowMs,
      shown,
      chips: chipsWith(week, type, signedIn),
      trust: terms && trustShown(drops, terms) ? terms : null,
      nothing,
      empty:
        nothing || drops.length > 0
          ? null
          : type in EMPTY_KEY
            ? EMPTY_KEY[type as keyof typeof EMPTY_KEY]
            : "emptyType",
      listSettled: listSettled(live) && listSettled(upcoming),
    };
  }

  return {
    settled,
    signedIn,
    guest: settled && !signedIn,
    type,
    setType,
    liveId,
    scrollToLive,
    liveCount: week ? week.live.length : null,
    slow,
    failed: failedList
      ? {
          network: toProblem(failedList.error).code === "NETWORK",
          retry: () => {
            void live.refetch();
            void upcoming.refetch();
          },
          busy: live.isFetching || upcoming.isFetching,
        }
      : null,
    ready,
    winners: type === "all" ? (winners.data?.items ?? []) : [],
  };
}

/**
 * The Today heading's caption, today by the server's clock: "Wed, Dec 9 · Hidar 30" in en, "ረቡዕ፣ ኅዳር 30" in am (the
 * board: the Ethiopian date alone, as `useAddisDate`'s days).
 */
export function useTodayCaption(nowMs: number): string {
  const t = useT("drops");
  const common = useT("common");
  const locale = useLocale();
  const formatDate = useFormatDate();
  const iso = new Date(nowMs).toISOString();
  const [year, month, day] = addisDay(iso).split("-").map(Number) as [number, number, number];
  const eth = toEthiopian({ year, month, day });
  const ethiopian = t("ethDay", {
    month: common(`ethMonth.${eth.month}` as "ethMonth.1"),
    day: String(eth.day),
  });
  return t("dateSub", {
    weekday: formatDate(iso, "weekday"),
    date: locale === "am" ? ethiopian : t("dateBoth", { date: formatDate(iso, "day"), ethiopian }),
  });
}

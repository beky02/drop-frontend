"use client";

// My drops' reads and states (F104; the owner's row 11, one scroll with no tabs): both tabs' first pages of
// `GET /me/drops` (two reads, as the two tabs were), each paged by its own Show more, and the open live drops for the
// empty state's join row. Held above the phone/desktop switch, so both layouts draw the same answers and a width change
// reads nothing again.
import {
  dropsQuery,
  myDropsPagesQuery,
  toProblem,
  type ApiClient,
  type MyDropsTab,
  type Schemas,
} from "@drop/api";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { stillToPlay } from "../drops/ended-statuses";
import { useJoined, useSelectJoined } from "../drops/use-joined";
import type { ReadAt } from "./use-overdue";

type Row = Schemas["MyDropRow"];

const RUNNING = new Set<Schemas["DropStatus"]>(["LIVE", "PAUSED"]);

/** A LIVE or PAUSED row: a Live now card. */
export const isRunningRow = (row: Pick<Row, "status">) => RUNNING.has(row.status);

/** The `active` tab's rows as the page's two sections: Live now (LIVE, PAUSED) first, then Upcoming, each in read order. */
export function splitActive<R extends Pick<Row, "status">>(
  rows: readonly R[],
): { live: R[]; upcoming: R[] } {
  return {
    live: rows.filter(isRunningRow),
    upcoming: rows.filter((row) => !isRunningRow(row)),
  };
}

/** A section's next page: Show more (`nextCursor`), its spinner, and a failed attempt's line. */
export interface More {
  has: boolean;
  loading: boolean;
  failed: boolean;
  load: () => void;
}

export type MyDropsState =
  | { kind: "loading" }
  | { kind: "failed"; offline: boolean; retry: () => void; busy: boolean }
  /** Nothing joined: the open live drops (each with the user's own "joined" put back), for the join row. */
  | { kind: "empty"; live: Schemas["DropSummary"][] }
  | {
      kind: "ready";
      live: Row[];
      upcoming: Row[];
      finished: Row[];
      /** Each active row with the server's time of the read that brought it (its page's `X-Server-Time`). */
      readAt: ReadonlyMap<string, ReadAt>;
      activeMore: More;
      finishedMore: More;
    };

export interface MyDropsDeps {
  api: ApiClient;
  session: Session;
}

function useTab(api: ApiClient, tab: MyDropsTab, enabled: boolean) {
  return useInfiniteQuery({ ...myDropsPagesQuery(api, tab), enabled });
}

type Tab = ReturnType<typeof useTab>;

const moreOf = (query: Tab): More => ({
  has: query.hasNextPage,
  loading: query.isFetchingNextPage,
  failed: query.isFetchNextPageError && !query.isFetchingNextPage,
  load: () => void query.fetchNextPage(),
});

/** A tab whose first page failed, with nothing to show. */
const failedFirst = (query: Tab) => query.isError && query.data === undefined;

export function useMyDropsPage({ api, session }: MyDropsDeps): MyDropsState {
  const { settled, signedIn } = useSettledSession(session);
  const active = useTab(api, "active", signedIn);
  const finished = useTab(api, "finished", signedIn);
  // The empty state's live row: the open live drops the drops list has (F26's query; rule 7 prices it from there). The
  // list is token-less (B31): "joined" from the user's own active drops (F64), the first page above writes that read's
  // cache, so nothing more is read for it.
  const joined = useJoined({ api, session }, { read: false });
  const select = useSelectJoined(joined);
  const liveList = useQuery({ ...dropsQuery(api, "live"), enabled: settled, select });

  if (!settled || (signedIn && (active.isPending || finished.isPending)))
    return { kind: "loading" };
  const failed = [active, finished].filter(failedFirst);
  if (signedIn && failed.length > 0) {
    return {
      kind: "failed",
      offline: toProblem(failed[0]!.error).code === "NETWORK",
      retry: () => failed.forEach((query) => void query.refetch()),
      busy: failed.some((query) => query.isFetching),
    };
  }
  // An ended drop's row (an event's status in the cache) isn't shown with the active ones (F75b): its finished row comes
  // with that tab's next read.
  const activeRows = (active.data?.pages.flatMap((page) => page.items) ?? []).filter(stillToPlay);
  const finishedRows = finished.data?.pages.flatMap((page) => page.items) ?? [];
  if (activeRows.length === 0 && finishedRows.length === 0) {
    return { kind: "empty", live: liveList.data?.items ?? [] };
  }
  const readAt = new Map<string, ReadAt>(
    (active.data?.pages ?? []).flatMap((page) =>
      page.items.map((row) => [
        row.dropId,
        { serverMs: page.readAtServerMs, clientMs: active.dataUpdatedAt },
      ]),
    ),
  );
  return {
    kind: "ready",
    ...splitActive(activeRows),
    finished: finishedRows,
    readAt,
    activeMore: moreOf(active),
    finishedMore: moreOf(finished),
  };
}

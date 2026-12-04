// F75 R1: the one writer of the user's own numbers (the architecture review for 10,000 players, §4.1). The server's
// numbers (a `you`, a bid's 201) go into the cached `/wallet` and `/drops/{id}/me` instead of marking them stale, so no
// screen reads them again for an event. Its own module: the live store loads it when it starts (lib/live.tsx); the
// room imports it for the bid's 201. F75b calls it too.
import { queryKeys } from "@drop/api";
import type { QueryClient, QueryKey } from "@tanstack/react-query";

/**
 * The server's numbers for the user in a drop: a `you`'s, or a bid's 201 (`balanceAfterSantim` as `balanceSantim`).
 * Whole server values only: never a balance minus a fee, never a spend added up here.
 */
export interface UserNumbers {
  /** The bid sequence these numbers follow (a `you`'s seq, a 201's `seq`): an older one never writes over a newer one. */
  readonly seq?: number;
  readonly balanceSantim?: number;
  readonly todaySpentSantim?: number;
  readonly dailyLimitSantim?: number;
  readonly isRegistered?: boolean;
  readonly entryPaidSantim?: number;
  readonly bidsUsed?: number;
  readonly spentSantim?: number;
  readonly nextBidNumber?: number | null;
  readonly nextFeeSantim?: number | null;
  readonly isLeader?: boolean;
  readonly maxBids?: number;
}

/** `GET /wallet`'s fields a `you` carries (the cap, waiting top-ups and room are read where they show). */
const WALLET_FIELDS = ["balanceSantim", "todaySpentSantim", "dailyLimitSantim"] as const;
/** `GET /drops/{id}/me`'s fields a `you` carries: all but the receipts (`bids`). */
const DROP_ME_FIELDS = [
  "isRegistered",
  "entryPaidSantim",
  "bidsUsed",
  "spentSantim",
  "nextBidNumber",
  "nextFeeSantim",
  "isLeader",
  "maxBids",
] as const;

type Patch = Record<string, unknown>;

/** Per query client, each drop's newest seq written (the contract: never apply a `you` older than the last one). */
const newestFor = new WeakMap<QueryClient, Map<string, number>>();

/**
 * Writes the numbers into what the cache holds (nothing is made up), never marked stale; a write counts as an answer
 * since the page opened (F57's read here). Newest wins: numbers older than the drop's newest seq written are dropped;
 * a read of the same key already on its way was requested before this write, so it is cancelled (it can't answer over
 * it), the write lands once it has stopped, and a screen holding that read gets a new one, made after the write, for
 * the fields a `you` doesn't carry (the wallet's top-up room, the receipts; review M1). The receipts a `you`
 * doesn't carry (`MyDropState.bids`: the bid log's "(you)", Help's receipts): when the written `bidsUsed` runs past them,
 * drop/me is also marked for the next screen that shows them (the live flow's reads are gated: they don't react).
 */
export const writeUserNumbers =
  (queryClient: QueryClient) =>
  (dropId: string, numbers: UserNumbers): void => {
    let newest = newestFor.get(queryClient);
    if (!newest) newestFor.set(queryClient, (newest = new Map()));
    if (numbers.seq !== undefined) {
      if (numbers.seq < (newest.get(dropId) ?? -Infinity)) return;
      newest.set(dropId, numbers.seq);
    }
    const write = (
      queryKey: QueryKey,
      fields: readonly (keyof UserNumbers)[],
      after?: () => void,
    ) => {
      const patch: Patch = {};
      for (const field of fields) if (numbers[field] !== undefined) patch[field] = numbers[field];
      const query = queryClient.getQueryCache().find<Patch>({ queryKey, exact: true });
      if (!query?.state.data || Object.keys(patch).length === 0) return;
      const land = () => {
        const data = queryClient.getQueryData<Patch>(queryKey);
        if (data) queryClient.setQueryData<Patch>(queryKey, { ...data, ...patch });
        after?.();
      };
      if (query.state.fetchStatus === "fetching") {
        void queryClient
          .cancelQueries({ queryKey, exact: true })
          .then(land)
          .then(() => queryClient.refetchQueries({ queryKey, exact: true, type: "active" }));
      } else land();
    };
    write(queryKeys.wallet, WALLET_FIELDS);
    write(queryKeys.dropMe(dropId), DROP_ME_FIELDS, () => {
      const bids = queryClient.getQueryData<{ bids?: unknown }>(queryKeys.dropMe(dropId))?.bids;
      if (
        typeof numbers.bidsUsed === "number" &&
        Array.isArray(bids) &&
        bids.length < numbers.bidsUsed
      ) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.dropMe(dropId),
          exact: true,
          refetchType: "none",
        });
      }
    });
  };

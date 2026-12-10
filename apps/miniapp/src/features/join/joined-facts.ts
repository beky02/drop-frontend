"use client";

// You're in's money rules, one hook for its two places (F107b): the phone page (`/drop/joined`, C4, F27c) and the desktop
// pop-up's done step over the drop page (F107b, the boards' "You're in!"). It says only what the server has said: after
// this page load's join, its answer (in, the entry, the balance after it; F57c D2), and after an answer that may be the
// server's stored one, the balance read again (review M1); without one (a reload, a link), "joined" and the entry wait
// for `GET /drops/{id}/me` answered after the page opened, and the balance for `GET /wallet` answered after it opened
// (plan D2): the cache may still hold the reads from before the 201.
import {
  DROP_ME_STALE_MS,
  WALLET_STALE_MS,
  dropMeQuery,
  queryKeys,
  walletQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import {
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useState } from "react";
import type { Acting } from "../../lib/acting-as";
import { useStaleUntilReadHere } from "../../lib/use-read-here";
import { joinMutationKey, type JoinAnswer, type JoinVariables } from "./use-join";

/**
 * A read's answer once one landed after this page opened (plan D2): the cache's `dataUpdateCount` grew since the
 * first render (the waiting room's rule). What the cache held before doesn't count. A fetch in flight at mount counts
 * once it lands: the join's invalidation cancels and restarts every fetch in flight after the 201, so it is the join's
 * own read. Latched: a later refetch that fails (focus, the socket's re-read) keeps the answer on screen (TanStack keeps
 * the data), review Q1/L3. The observer's fields are read on every render, so each landing re-renders (TanStack tracks
 * the fields a render reads).
 */
function useAnsweredHere<T>(
  result: { data: T | undefined; isFetching: boolean; isFetchedAfterMount: boolean },
  queryKey: QueryKey,
): T | null {
  const cache = useQueryClient().getQueryCache();
  const find = () => cache.find({ queryKey, exact: true });
  const [atMount] = useState(() => {
    const query = find();
    return { query, count: query?.state.dataUpdateCount ?? 0 };
  });
  const { data, isFetching, isFetchedAfterMount } = result;
  void isFetching;
  void isFetchedAfterMount;
  const query = find();
  // A query the cache built after this page opened (a hand-over removes the user's queries) holds only later reads.
  const since = query === atMount.query ? atMount.count : 0;
  return (query?.state.dataUpdateCount ?? 0) > since ? (data ?? null) : null;
}

/**
 * This page load's join of the drop (F57c D2): the newest 200/201 in the mutation cache, latched at the first render (a
 * later join elsewhere, or the mutation's removal after its 5 min, doesn't change what the page quotes), and only while
 * the identity that tapped is still the one on screen. Null opened any other way (a reload, a link): the page reads as
 * before (D2).
 */
function useJoinAnswer(id: string): JoinAnswer | null {
  const queryClient = useQueryClient();
  const [latched] = useState<{ answer: JoinAnswer; as: Acting } | null>(() => {
    const done = queryClient
      .getMutationCache()
      .findAll({ mutationKey: joinMutationKey(id), status: "success" })
      .sort((a, b) => b.state.submittedAt - a.state.submittedAt);
    for (const mutation of done) {
      const answer = mutation.state.data as JoinAnswer | undefined;
      const as = (mutation.state.variables as JoinVariables | undefined)?.as;
      if (answer && as?.current()) return { answer, as };
    }
    return null;
  });
  return latched && latched.as.current() ? latched.answer : null;
}

export interface JoinedFacts {
  /** This page load's join answer, or null (a reload, a link, another identity's tap). */
  answer: JoinAnswer | null;
  /** In or not, with the entry paid: the answer's, else `GET /drops/{id}/me` answered here; null until one says. */
  joined: { isRegistered: boolean; entryPaidSantim: number } | null;
  /** The balance after the join, or a newer one; null while it is being read (or once that read failed). */
  balanceSantim: number | null;
  /** The balance's read failed: Try again, never the cached balance (review M1, Q2). */
  balanceFailed: boolean;
  retryBalance: () => void;
  /** `GET /drops/{id}/me` (read only without an answer): its error and refetch for the page's read states. */
  mine: UseQueryResult<Schemas["MyDropState"]>;
}

/**
 * You're in's facts for drop `id`, mounted when the step opens (the answer is latched then). `signedIn`: the session has
 * settled signed in (nothing is read before).
 */
export function useJoinedFacts(
  id: string,
  { api, signedIn }: { api: ApiClient; signedIn: boolean },
): JoinedFacts {
  // The join this page load made, whose answer stands in for the reads below (F57c D2).
  const answer = useJoinAnswer(id);
  // Without this page load's join, read again on every open (plan D2): the cache's copy may be from before the join.
  // Their lifetimes count only from an answer read here (F57), so a session that settles after the page opened still
  // reads them.
  const mineStale = useStaleUntilReadHere(DROP_ME_STALE_MS);
  const walletStale = useStaleUntilReadHere(WALLET_STALE_MS);
  const mine = useQuery({
    ...dropMeQuery(api, id),
    enabled: signedIn && answer === null,
    staleTime: mineStale,
  });
  // The balance is read too after an answer that may be the server's stored one (a resend's, a kept key's): its
  // balance is from then (review M1).
  const balanceFromAnswer = answer !== null && !answer.mayBeReplay;
  const wallet = useQuery({
    ...walletQuery(api),
    enabled: signedIn && !balanceFromAnswer,
    staleTime: walletStale,
  });
  const joinedHere = useAnsweredHere(mine, queryKeys.dropMe(id));
  // The balance waits for its own read; a failed one offers Try again, never the cached balance (review M1, Q2).
  const balanceHere = useAnsweredHere(wallet, queryKeys.wallet);
  // After this page load's join: in, with its entry (for ALREADY_JOINED, the existing registration's; the same in a
  // stored answer), and the balance after it, or a newer one (the join's own write into the wallet, a later read or
  // write: F57c D2); after a possible replay, the balance read here (review M1).
  const joined = answer
    ? { isRegistered: true, entryPaidSantim: answer.entryFeeSantim }
    : joinedHere;
  const balanceSantim =
    answer !== null && balanceFromAnswer
      ? wallet.data && wallet.dataUpdatedAt >= answer.answeredAt
        ? wallet.data.balanceSantim
        : answer.balanceAfterSantim
      : (balanceHere?.balanceSantim ?? null);
  const balanceFailed =
    !balanceFromAnswer && balanceHere === null && wallet.isError && !wallet.isFetching;
  return {
    answer,
    joined,
    balanceSantim,
    balanceFailed,
    retryBalance: () => void wallet.refetch(),
    mine,
  };
}

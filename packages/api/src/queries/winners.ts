// The `winners` area's reads (`/winners`, from contract 0.13.x, F22a's path rule): the public winners list (F26a's
// Home strip; F31 adds the search and paging).
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { asSpectator, type ApiClient } from "../client";
import { unwrap } from "../problem";
import { sharedServerTime } from "../server-time";
import type { QueryPart } from "./keys";

const keys = {
  /** `GET /winners?q=`: public, read without a token, so `false` like a spectator's. `""` is no search. */
  winners: (q = "") => ["winners", q, false] as const,
  /** G3's paged list (F31a): its own root, so Home's plain first page and these pages never share a key. */
  winnersPages: (q: string) => ["winnersPages", q, false] as const,
};

/** The winners' lifetime (F57b: 10 min): a new winner comes when a drop is won; nothing the app writes changes it. */
export const WINNERS_STALE_MS = 10 * 60_000;

/** `winners`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). The list is public. */
export const winnersPart = {
  keys,
  spectatorRoots: ["winners", "winnersPages"],
} satisfies QueryPart;

/**
 * The latest winners, newest first (`GET /winners`, B23): the first page (20). Public: never sends a token, so a
 * hand-over keeps it; the phone mask is there only if the winner opted in.
 */
export function winnersQuery(api: ApiClient) {
  return queryOptions({
    queryKey: keys.winners(),
    staleTime: WINNERS_STALE_MS,
    queryFn: ({ signal }) =>
      // Token-less, so a shared answer: its X-Server-Time is the server's clock for a guest (0.13.41; F83).
      unwrap(
        api.GET("/winners", {
          params: { query: {} },
          middleware: [asSpectator, sharedServerTime],
          signal,
        }),
      ),
  });
}

/** `q`'s bounds (the contract: 1 to 60 characters); an empty search is no `q`. */
export const WINNERS_Q_MAX = 60;

/**
 * A search as `GET /winners` takes it: control characters out (a pasted tab is a 422), trimmed, at most 60 characters
 * counted as the contract counts them (code points: an emoji is never cut in half; review C3).
 */
export function winnersSearchText(q: string): string {
  return Array.from(q.replace(/\p{Cc}/gu, " ").trim())
    .slice(0, WINNERS_Q_MAX)
    .join("")
    .trim();
}

/**
 * A search that reads as a phone number: only a phone's characters (digits, `+`, spaces, dashes, brackets, dots) with a
 * `+` or 6 digits or more (a drop's code has 5 characters at most after `DR-`). The contract: `q` never searches a phone
 * ("don't send one: it finds nothing"), so G3 answers it with no results itself and the number never reaches a URL or
 * a log (F31a review SEC1, C4).
 */
export function isPhoneLikeSearch(q: string): boolean {
  const text = winnersSearchText(q);
  if (!/^[+\d\s\-().]+$/u.test(text)) return false;
  return text.includes("+") || (text.match(/\d/gu) ?? []).length >= 6;
}

/**
 * G3's winners (F31a): `GET /winners`, pages of 20 newest first, the next by `nextCursor` (null: the last) with the same
 * `q` (`winnersSearchText`). `q` matches a product or a code, never a phone (the server's rule; G3 doesn't send one:
 * `isPhoneLikeSearch`). Public: no token.
 */
export function winnersPagesQuery(api: ApiClient, q: string) {
  const query = winnersSearchText(q);
  return infiniteQueryOptions({
    queryKey: keys.winnersPages(query),
    staleTime: WINNERS_STALE_MS,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET("/winners", {
          params: {
            query: {
              ...(query === "" ? {} : { q: query }),
              ...(pageParam === undefined ? {} : { cursor: pageParam }),
            },
          },
          middleware: [asSpectator],
          signal,
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

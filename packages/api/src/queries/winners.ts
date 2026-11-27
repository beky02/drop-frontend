// The `winners` area's reads (`/winners`, from contract 0.13.x, F22a's path rule): the public winners list (F26a's
// Home strip; F31 adds the search and paging).
import { queryOptions } from "@tanstack/react-query";
import { asSpectator, type ApiClient } from "../client";
import { unwrap } from "../problem";
import type { QueryPart } from "./keys";

const keys = {
  /** `GET /winners?q=`: public, read without a token, so `false` like a spectator's. `""` is no search. */
  winners: (q = "") => ["winners", q, false] as const,
};

/** `winners`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). The list is public. */
export const winnersPart = { keys, spectatorRoots: ["winners"] } satisfies QueryPart;

/**
 * The latest winners, newest first (`GET /winners`, B23): the first page (20). Public: never sends a token, so a
 * hand-over keeps it; the phone mask is there only if the winner opted in.
 */
export function winnersQuery(api: ApiClient) {
  return queryOptions({
    queryKey: keys.winners(),
    queryFn: ({ signal }) =>
      unwrap(api.GET("/winners", { params: { query: {} }, middleware: [asSpectator], signal })),
  });
}

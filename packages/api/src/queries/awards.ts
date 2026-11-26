// The `awards` area's reads (`/awards…`, F22a's path rule): the winner's claim.
import { queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "../client";
import { unwrap } from "../problem";
import type { QueryPart } from "./keys";

const keys = {
  /** `GET /awards/{dropId}` (E1–E3, G7, F09): the winner's claim, with their KYC name and contact phone. */
  award: (id: string) => ["award", id] as const,
};

/** `awards`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const awardsPart = { keys, spectatorRoots: [] } satisfies QueryPart;

/**
 * E1–E3 and G7's claim (`GET /awards/{dropId}`, a session only): its status, the KYC name, the contact phone, the calls,
 * the agreed slot and the deadline. Only the winner gets an answer; everyone else 403 FORBIDDEN (contract 0.11.0), also
 * for a drop without an award or an unknown id. After a claim or callback write, invalidate it: never patch it.
 */
export function awardQuery(api: ApiClient, id: string) {
  return queryOptions({
    queryKey: keys.award(id),
    queryFn: ({ signal }) =>
      unwrap(api.GET("/awards/{dropId}", { params: { path: { dropId: id } }, signal })),
  });
}

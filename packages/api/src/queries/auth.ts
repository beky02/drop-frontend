// The `auth` area's reads (`/auth…`, `/handles…`, F22a's path rule): the handle check (F30c's rename; F33's sign-up).
import { queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "../client";
import { unwrap } from "../problem";
import type { QueryPart } from "./keys";

const keys = {
  /**
   * `GET /handles/check` with the session (F30c): the user's own exact handle answers TAKEN, so the answer is the
   * user's (cleared on a hand-over). F33's sign-up adds the Signup-Token's mode as its own second item.
   */
  handleCheck: (handle: string) => ["handleCheck", "session", handle] as const,
};

/** `auth`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const authPart = { keys, spectatorRoots: [] } satisfies QueryPart;

/**
 * Is `handle` free and does it follow the rule (`GET /handles/check`, a session)? `{available, reason}`: reason is the
 * rule's (HANDLE_INVALID's), else TAKEN. A free handle isn't held: the rename can still answer HANDLE_TAKEN. An answer
 * stays fresh for 30 s (typing back to a name already checked asks again only after that).
 */
export function checkHandleQuery(api: ApiClient, handle: string) {
  return queryOptions({
    queryKey: keys.handleCheck(handle),
    queryFn: ({ signal }) =>
      unwrap(api.GET("/handles/check", { params: { query: { handle } }, signal })),
    staleTime: 30_000,
  });
}

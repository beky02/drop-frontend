// The `support` area (`/support…`, F22a's path rule): no reads, so no keys; the report's write (I5, F34c).
import type { Middleware } from "openapi-fetch";
import type { ApiClient } from "../client";
import { idempotencyHeader, type IdempotencyKey } from "../idempotency";
import { unwrap } from "../problem";
import type { paths } from "../schema";
import type { QueryPart } from "./keys";

/** `support`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const supportPart = { keys: {}, spectatorRoots: [] } satisfies QueryPart;

/** `POST /support/cases`'s body: the category, the message, and optionally the drop and the caller's bid receipts. */
export type SupportCaseBody = NonNullable<
  paths["/support/cases"]["post"]["requestBody"]
>["content"]["application/json"];

/**
 * I5's Report a problem (`POST /support/cases`, F34c): one `Idempotency-Key` per report, reused on a resend of the same
 * report (the stored 201 comes back; the same key with another body is 422). Nothing to invalidate: no read lists
 * cases.
 */
export function postSupportCase(
  api: ApiClient,
  {
    key,
    body,
    middleware,
  }: { key: IdempotencyKey; body: SupportCaseBody; middleware?: Middleware[] },
) {
  return unwrap(
    api.POST("/support/cases", {
      params: { header: idempotencyHeader(key) },
      body,
      ...(middleware ? { middleware } : {}),
    }),
  );
}

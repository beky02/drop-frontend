// The `awards` area's reads (`/awards…`, F22a's path rule): the winner's claim.
import { queryOptions } from "@tanstack/react-query";
import type { Middleware } from "openapi-fetch";
import type { ApiClient } from "../client";
import { idempotencyHeader, type IdempotencyKey } from "../idempotency";
import { unwrap } from "../problem";
import type { paths } from "../schema";
import type { QueryPart } from "./keys";

const keys = {
  /** `GET /awards/{dropId}` (E1–E3, G7, F09): the winner's claim, with their KYC name and contact phone. */
  award: (id: string) => ["award", id] as const,
};

/** `awards`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const awardsPart = { keys, spectatorRoots: [] } satisfies QueryPart;

/**
 * A claim's lifetime (F57b; the owner, 3 Dec 2026: "On open only"): read when a claim page opens past it, and on a
 * return after 30 s away; never polled. Claim statuses change over hours, by phone calls; the claim writes invalidate it.
 */
export const AWARD_STALE_MS = 2 * 60_000;

/**
 * H4–H6 and G7's claim (`GET /awards/{dropId}`, a session only): its status, the recipient's name, the contact phone, the calls,
 * the agreed slot and the deadline. Only the winner gets an answer; everyone else 403 FORBIDDEN (contract 0.11.0), also
 * for a drop without an award or an unknown id. After a claim or callback write, invalidate it: never patch it.
 */
export function awardQuery(api: ApiClient, id: string) {
  return queryOptions({
    queryKey: keys.award(id),
    staleTime: AWARD_STALE_MS,
    queryFn: ({ signal }) =>
      unwrap(api.GET("/awards/{dropId}", { params: { path: { dropId: id } }, signal })),
  });
}

/** `POST /awards/{dropId}/claim`'s body (0.13.16): the number to call, and a phone account's typed name. */
export type ClaimBody = NonNullable<
  paths["/awards/{dropId}/claim"]["post"]["requestBody"]
>["content"]["application/json"];

/**
 * H4's write (`POST /awards/{dropId}/claim`, F32b): the contact phone and, for an account without a KYC name, the
 * recipient's name. One `Idempotency-Key` per tap, reused on a resend of the same details. The caller invalidates the
 * claim after it (never patches it).
 */
export function postClaim(
  api: ApiClient,
  {
    dropId,
    key,
    body,
    middleware,
  }: { dropId: string; key: IdempotencyKey; body: ClaimBody; middleware?: Middleware[] },
) {
  return unwrap(
    api.POST("/awards/{dropId}/claim", {
      params: { path: { dropId }, header: idempotencyHeader(key) },
      body,
      ...(middleware ? { middleware } : {}),
    }),
  );
}

/**
 * H6's switch (`PUT /awards/{dropId}/photo-consent`, B23c; O24): whether Recent winners may show the delivery photo. One
 * `Idempotency-Key` per tap. The caller reads the claim again and shows the server's value.
 */
export function putPhotoConsent(
  api: ApiClient,
  {
    dropId,
    key,
    show,
    middleware,
  }: { dropId: string; key: IdempotencyKey; show: boolean; middleware?: Middleware[] },
) {
  return unwrap(
    api.PUT("/awards/{dropId}/photo-consent", {
      params: { path: { dropId }, header: idempotencyHeader(key) },
      body: { show },
      ...(middleware ? { middleware } : {}),
    }),
  );
}

/**
 * G7's "Call me again" (`POST /awards/{dropId}/callback`, F09): no body, one `Idempotency-Key` per tap, reused after no
 * answer. The caller invalidates the claim after it.
 */
export function postCallback(
  api: ApiClient,
  { dropId, key, middleware }: { dropId: string; key: IdempotencyKey; middleware?: Middleware[] },
) {
  return unwrap(
    api.POST("/awards/{dropId}/callback", {
      params: { path: { dropId }, header: idempotencyHeader(key) },
      ...(middleware ? { middleware } : {}),
    }),
  );
}

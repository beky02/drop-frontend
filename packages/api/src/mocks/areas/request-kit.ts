// What the areas' test requests share (requests.ts, read by contract.test.ts only).
import type { ApiClient } from "../../client";
import { idempotencyHeader, newIdempotencyKey } from "../../idempotency";

/** The request an operation's default answer is checked with (sample data, a happy path). */
export type Send = (client: ApiClient) => Promise<unknown>;

/** A fresh Idempotency-Key header: one per action. */
export const key = () => idempotencyHeader(newIdempotencyKey());

export const drop = (dropId: string) => ({ params: { path: { dropId } } });

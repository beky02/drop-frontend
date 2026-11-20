// One Idempotency-Key per user action (CLAUDE.md rule 5): create it when the user taps, keep it with the
// action (mutation variables, or sessionStorage across a telebirr hand-off), send the same key on every retry.
// The generated types make the header required on every state-changing operation.

declare const brand: unique symbol;
/** A UUID v4 made by newIdempotencyKey() or checked by isIdempotencyKey(): no other string fits. */
export type IdempotencyKey = string & { readonly [brand]: "IdempotencyKey" };

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** A fresh key for a new action. */
export function newIdempotencyKey(): IdempotencyKey {
  // randomUUID exists only in secure contexts; a phone testing over plain http on the LAN still needs keys.
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID() as IdempotencyKey;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8]! & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}` as IdempotencyKey;
}

/** For a key restored from storage: true only for a UUID v4. */
export function isIdempotencyKey(value: unknown): value is IdempotencyKey {
  return typeof value === "string" && UUID_V4.test(value);
}

/** The header param for `params.header`: `{ header: idempotencyHeader(key) }`. */
export function idempotencyHeader(key: IdempotencyKey): { "Idempotency-Key": string } {
  return { "Idempotency-Key": key };
}

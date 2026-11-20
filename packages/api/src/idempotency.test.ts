import { webcrypto } from "node:crypto";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import {
  idempotencyHeader,
  isIdempotencyKey,
  newIdempotencyKey,
  type IdempotencyKey,
} from "./idempotency";
import type { paths } from "./schema";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("idempotency keys (CLAUDE.md rule 5)", () => {
  it("a new UUID v4 per call", () => {
    const keys = Array.from({ length: 200 }, () => newIdempotencyKey());
    for (const key of keys) expect(key).toMatch(UUID_V4);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("falls back to getRandomValues where randomUUID is missing (plain-http LAN testing)", () => {
    vi.stubGlobal("crypto", { getRandomValues: webcrypto.getRandomValues.bind(webcrypto) });
    try {
      const keys = [newIdempotencyKey(), newIdempotencyKey()];
      for (const key of keys) expect(key).toMatch(UUID_V4);
      expect(keys[0]).not.toBe(keys[1]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("isIdempotencyKey accepts a UUID v4 and rejects anything else", () => {
    expect(isIdempotencyKey(newIdempotencyKey())).toBe(true);
    expect(isIdempotencyKey("3F2504E0-4F89-41D3-9A0C-0305E82C3301")).toBe(true);
    for (const bad of ["", "abc", "3f2504e0-4f89-11d3-9a0c-0305e82c3301", 42, null, undefined]) {
      expect(isIdempotencyKey(bad), String(bad)).toBe(false);
    }
  });

  it("idempotencyHeader builds the header param the contract requires", () => {
    const key = newIdempotencyKey();
    expect(idempotencyHeader(key)).toEqual({ "Idempotency-Key": key });
  });

  it("only a made or checked key fits, and the contract makes the header required on writes", () => {
    expectTypeOf<string>().not.toExtend<IdempotencyKey>(); // a drop id can't be passed by mistake
    type BidHeader = paths["/drops/{dropId}/bids"]["post"]["parameters"]["header"];
    expectTypeOf<BidHeader>().toEqualTypeOf<{ "Idempotency-Key": string }>();
  });
});

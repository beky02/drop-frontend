import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { detailCta } from "./cta";

const HOUR = 3_600_000;
const NOW = Date.parse("2026-11-21T12:00:00.000Z");
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();

/** The upcoming drop as the API sends it: open since yesterday, starting in 5 hours. */
const drop = (patch: Partial<Schemas["DropDetail"]> = {}): Schemas["DropDetail"] =>
  ({
    id: "d0000000-0000-4000-8000-000000055000",
    status: "SCHEDULED",
    startAt: iso(5 * HOUR),
    registrationOpensAt: iso(-24 * HOUR),
    registrationClosesAt: iso(5 * HOUR),
    entryFeeSantim: 1000,
    isRegistered: false,
    ...patch,
  }) as Schemas["DropDetail"];

const signedIn = { signedIn: true, nowMs: NOW, joinClosed: false };

describe("detailCta: what Detail's pinned bar offers, from the server's drop", () => {
  it("an open, scheduled drop: join at its fee (0 too: the bar reads Free)", () => {
    expect(detailCta(drop(), signedIn)).toEqual({ kind: "join", feeSantim: 1000 });
    expect(detailCta(drop({ entryFeeSantim: 0 }), signedIn)).toEqual({
      kind: "join",
      feeSantim: 0,
    });
  });

  it("before registrationOpensAt: when joining opens, nothing to tap (phone's clock, contract request 010)", () => {
    const later = drop({ registrationOpensAt: iso(HOUR) });
    expect(detailCta(later, signedIn)).toEqual({ kind: "opensAt", at: iso(HOUR) });
    expect(detailCta(later, { ...signedIn, nowMs: NOW + HOUR })).toEqual({
      kind: "join",
      feeSantim: 1000,
    });
    // The server said JOIN_CLOSED and joining hasn't opened on this phone's clock: it isn't open yet, not over.
    expect(detailCta(later, { ...signedIn, joinClosed: true })).toEqual({
      kind: "opensAt",
      at: iso(HOUR),
    });
  });

  it("joined: the waiting room (the server's isRegistered, never the tap)", () => {
    expect(detailCta(drop({ isRegistered: true }), signedIn)).toEqual({ kind: "joined" });
  });

  it("outside telebirr: no session to join with", () => {
    const anonymous = { ...signedIn, signedIn: false };
    const publicDrop = drop({ isRegistered: undefined });
    expect(detailCta(publicDrop, anonymous)).toEqual({ kind: "signIn" });
    // When joining opens is still worth saying.
    expect(
      detailCta(drop({ isRegistered: undefined, registrationOpensAt: iso(HOUR) }), anonymous),
    ).toEqual({ kind: "opensAt", at: iso(HOUR) });
  });

  it("live or paused: G5 (watch live); never decided by the phone's clock alone", () => {
    expect(detailCta(drop({ status: "LIVE" }), signedIn)).toEqual({ kind: "closed" });
    expect(detailCta(drop({ status: "PAUSED" }), signedIn)).toEqual({ kind: "closed" });
    // The start has passed on this phone, but the server still says SCHEDULED: join (the server decides on the tap).
    expect(detailCta(drop(), { ...signedIn, nowMs: NOW + 6 * HOUR })).toEqual({
      kind: "join",
      feeSantim: 1000,
    });
  });

  it("a JOIN_CLOSED answer while joining was open: G5", () => {
    expect(detailCta(drop(), { ...signedIn, joinClosed: true })).toEqual({ kind: "closed" });
  });

  it("postponed: no priced join (plan gate G2)", () => {
    expect(detailCta(drop({ status: "POSTPONED" }), signedIn)).toEqual({ kind: "postponed" });
    expect(detailCta(drop({ status: "POSTPONED", isRegistered: true }), signedIn)).toEqual({
      kind: "postponed",
    });
  });

  it("every ended status goes to its result", () => {
    for (const status of [
      "CLOSED",
      "AWARDED",
      "NO_WINNER",
      "FULFILLED",
      "FORFEITED",
      "CANCELLED",
    ] as const) {
      expect(detailCta(drop({ status }), signedIn)).toEqual({ kind: "ended" });
    }
  });
});

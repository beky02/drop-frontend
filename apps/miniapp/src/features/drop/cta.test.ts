import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { detailBar, detailCta, type BarContext } from "./cta";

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

// F27a AC 1 (F27 AC 2): V2's sticky bar, from the server's drop, the wallet and `/config` — never a literal fee.
describe("detailBar: V2's sticky bar (F27a)", () => {
  const FEE = 1234; // not the default ETB 10: the bar can only have it from the drop
  const v2 = (patch: Partial<Schemas["DropDetail"]> = {}) =>
    drop({ entryFeeSantim: FEE, joinOpen: true, ...patch });
  const ctx: BarContext = {
    signedIn: true,
    balanceSantim: 100_000,
    topupOn: false,
    nowMs: NOW,
    joinClosed: false,
  };

  it("enough balance, open: Join at the drop's fee", () => {
    expect(detailBar(v2(), ctx)).toEqual({ kind: "join", feeSantim: FEE });
  });

  it("the balance not known yet: still Join (the server decides; never an optimistic low state)", () => {
    expect(detailBar(v2(), { ...ctx, balanceSantim: null })).toEqual({
      kind: "join",
      feeSantim: FEE,
    });
  });

  it("low with top-ups off (phase 1): the demo line, no button, and how short", () => {
    expect(detailBar(v2(), { ...ctx, balanceSantim: FEE - 1 })).toEqual({
      kind: "low",
      topup: false,
      shortfallSantim: 1,
    });
    expect(detailBar(v2(), { ...ctx, balanceSantim: FEE - 1, topupOn: true })).toEqual({
      kind: "low",
      topup: true,
      shortfallSantim: 1,
    });
  });

  it("joined: the waiting room, with the start", () => {
    expect(detailBar(v2({ isRegistered: true }), { ...ctx, balanceSantim: 0 })).toEqual({
      kind: "joined",
      startAt: v2().startAt,
    });
  });

  it("live and open, not joined: Join live at the drop's fee; low applies too", () => {
    const live = v2({ status: "LIVE", deadlineAt: iso(60_000) });
    expect(detailBar(live, ctx)).toEqual({ kind: "joinLive", feeSantim: FEE });
    expect(detailBar(live, { ...ctx, balanceSantim: 0 })).toEqual({
      kind: "low",
      topup: false,
      shortfallSantim: FEE,
    });
  });

  it("live and joined: Enter live drop; live past its deadline, not joined: closed (the lobby only)", () => {
    const live = v2({ status: "LIVE", deadlineAt: iso(60_000) });
    expect(detailBar({ ...live, isRegistered: true }, ctx)).toEqual({ kind: "enterLive" });
    expect(detailBar({ ...live, joinOpen: false }, ctx)).toEqual({ kind: "closed" });
  });

  it("paused: no button, joined or not", () => {
    expect(detailBar(v2({ status: "PAUSED" }), ctx)).toEqual({ kind: "paused" });
    expect(detailBar(v2({ status: "PAUSED", isRegistered: true }), ctx)).toEqual({
      kind: "paused",
    });
  });

  it.each([
    "CLOSED",
    "AWARDED",
    "NO_WINNER",
    "FULFILLED",
    "FORFEITED",
    "CANCELLED",
    "POSTPONED",
  ] as const)("%s: See the result", (status) => {
    expect(detailBar(v2({ status, isRegistered: true }), ctx)).toEqual({ kind: "ended" });
  });

  it("not open yet: when joining opens", () => {
    const later = v2({ joinOpen: false, registrationOpensAt: iso(HOUR) });
    expect(detailBar(later, ctx)).toEqual({ kind: "opensAt", at: iso(HOUR) });
  });

  it("no joinOpen from the server (before B20): open from registrationOpensAt while scheduled, never live", () => {
    const scheduled = v2();
    delete (scheduled as Partial<Schemas["DropDetail"]>).joinOpen; // a server before 0.13.13
    expect(detailBar(scheduled, ctx)).toEqual({
      kind: "join",
      feeSantim: FEE,
    });
    const live: Schemas["DropDetail"] = { ...scheduled, status: "LIVE", deadlineAt: iso(60_000) };
    expect(detailBar(live, ctx)).toEqual({ kind: "closed" });
  });

  it("a balance of exactly the fee pays it: Join (review Q9)", () => {
    expect(detailBar(v2(), { ...ctx, balanceSantim: FEE })).toEqual({
      kind: "join",
      feeSantim: FEE,
    });
  });

  it("no joinOpen and joining hasn't opened (before B20): when it opens (review Q9)", () => {
    const later = v2({ registrationOpensAt: iso(HOUR) });
    delete (later as Partial<Schemas["DropDetail"]>).joinOpen; // a server before 0.13.13
    expect(detailBar(later, ctx)).toEqual({ kind: "opensAt", at: iso(HOUR) });
  });

  it("DRAFT (never sent to users): closed (review Q9)", () => {
    expect(detailBar(v2({ status: "DRAFT" }), ctx)).toEqual({ kind: "closed" });
  });

  it("the last join was answered JOIN_CLOSED: closed until the drop is read again", () => {
    expect(detailBar(v2(), { ...ctx, joinClosed: true })).toEqual({ kind: "closed" });
  });

  it("no session: sign in (an ended drop still shows its result)", () => {
    expect(detailBar(v2(), { ...ctx, signedIn: false })).toEqual({ kind: "signIn" });
    expect(detailBar(v2({ status: "AWARDED" }), { ...ctx, signedIn: false })).toEqual({
      kind: "ended",
    });
  });
});

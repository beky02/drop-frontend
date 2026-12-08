import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { detailBar, type BarContext } from "../cta";
import { panelAction } from "./panel-action";

const HOUR = 3_600_000;
const NOW = Date.parse("2026-12-08T12:00:00.000Z");
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();

const drop = (patch: Partial<Schemas["DropDetail"]> = {}): Schemas["DropDetail"] =>
  ({
    id: "d0000000-0000-4000-8000-000000095000",
    status: "SCHEDULED",
    startAt: iso(5 * HOUR),
    registrationOpensAt: iso(-24 * HOUR),
    registrationClosesAt: iso(5 * HOUR),
    entryFeeSantim: 1000,
    isRegistered: false,
    ...patch,
  }) as Schemas["DropDetail"];

const member: BarContext = {
  signedIn: true,
  balanceSantim: 8500,
  topupOn: false,
  nowMs: NOW,
  joinClosed: false,
};
const guest: BarContext = { ...member, signedIn: false, balanceSantim: null };

/** The panel's action as Detail builds it: the page's bar, and a guest's member bar with no balance. */
const action = (d: Schemas["DropDetail"], context: BarContext) => {
  const bar = detailBar(d, context);
  const asMember =
    bar.kind === "signIn"
      ? detailBar(d, { ...context, signedIn: true, balanceSantim: null })
      : null;
  return panelAction(bar, asMember);
};

describe("panelAction (F95 plan D3)", () => {
  it("offers Join with the drop's entry fee to a member who can pay", () => {
    expect(action(drop(), member)).toEqual({
      kind: "join",
      live: false,
      feeSantim: 1000,
      signIn: false,
    });
  });

  it("offers Join live on a live drop that is still open to joins", () => {
    expect(action(drop({ status: "LIVE", joinOpen: true }), member)).toEqual({
      kind: "join",
      live: true,
      feeSantim: 1000,
      signIn: false,
    });
  });

  it("gives a guest the member's priced Join, which opens sign-in (AC4)", () => {
    expect(action(drop(), guest)).toEqual({
      kind: "join",
      live: false,
      feeSantim: 1000,
      signIn: true,
    });
    expect(action(drop({ status: "LIVE", joinOpen: true }), guest)).toEqual({
      kind: "join",
      live: true,
      feeSantim: 1000,
      signIn: true,
    });
  });

  it("gives a guest the state's line when joining isn't open", () => {
    const opens = iso(2 * HOUR);
    expect(action(drop({ registrationOpensAt: opens }), guest)).toEqual({
      kind: "line",
      line: "opensAt",
      at: opens,
    });
    expect(action(drop({ status: "LIVE", joinOpen: false }), guest)).toEqual({
      kind: "line",
      line: "closed",
      at: null,
    });
  });

  it("sends a joined member to the waiting room before the start, to the room once live", () => {
    expect(action(drop({ isRegistered: true }), member)).toEqual({ kind: "waiting" });
    expect(action(drop({ status: "LIVE", isRegistered: true }), member)).toEqual({ kind: "room" });
  });

  it("shows the demo balance's line, never a Join, when the balance can't pay the entry", () => {
    expect(action(drop(), { ...member, balanceSantim: 500 })).toEqual({
      kind: "line",
      line: "low",
      at: null,
    });
  });

  it("says paused, closed after JOIN_CLOSED, and ended", () => {
    expect(action(drop({ status: "PAUSED" }), member)).toEqual({
      kind: "line",
      line: "paused",
      at: null,
    });
    expect(action(drop(), { ...member, joinClosed: true })).toEqual({
      kind: "line",
      line: "closed",
      at: null,
    });
    expect(action(drop({ status: "AWARDED" }), member)).toEqual({ kind: "ended" });
    expect(action(drop({ status: "CANCELLED" }), guest)).toEqual({ kind: "ended" });
  });

  it("falls back to today's sign-in button when a guest has no member bar", () => {
    expect(panelAction({ kind: "signIn" }, null)).toEqual({ kind: "signIn" });
  });
});

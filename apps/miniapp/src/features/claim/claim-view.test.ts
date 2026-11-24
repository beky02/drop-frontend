import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { CLAIM_POLL_MS, E3_STEPS, canChangePhone, claimPollMs, claimView } from "./claim-view";

type Status = Schemas["Claim"]["status"];

describe("claimView (contract 0.11.0, the Claim description)", () => {
  // Every status the contract has, with its screen and, on E3, the step where the claim stands.
  const table: [Status, ReturnType<typeof claimView>][] = [
    ["UNCLAIMED", { screen: "confirm" }],
    ["DETAILS_CONFIRMED", { screen: "weCall" }],
    ["CALLBACK_REQUESTED", { screen: "weCall" }],
    ["CALLING", { screen: "status", step: 1 }],
    ["DELIVERY_AGREED", { screen: "status", step: 2 }],
    ["OUT_FOR_DELIVERY", { screen: "status", step: 3 }],
    ["DELIVERED", { screen: "status", step: E3_STEPS.length }],
    ["UNREACHABLE", { screen: "unreachable" }],
    ["FORFEITED", { screen: "forfeited" }],
  ];

  it.each(table)("maps every claim status to its screen and step: %s", (status, view) => {
    expect(claimView(status)).toEqual(view);
  });

  it("E3's steps are the timeline in order, the current one where the claim stands", () => {
    expect(E3_STEPS).toEqual([
      "stepConfirmed",
      "stepCalling",
      "stepAgreed",
      "stepOut",
      "stepDelivered",
    ]);
  });

  it.each<[Status, boolean]>([
    ["UNCLAIMED", true],
    ["DETAILS_CONFIRMED", true],
    ["CALLING", true],
    ["CALLBACK_REQUESTED", true],
    ["UNREACHABLE", true],
    ["DELIVERY_AGREED", false],
    ["OUT_FOR_DELIVERY", false],
    ["DELIVERED", false],
    ["FORFEITED", false],
  ])("the number can be changed in the app while %s: %s", (status, changeable) => {
    expect(canChangePhone(status)).toBe(changeable);
  });

  it.each<[Status, number | false]>([
    ["UNCLAIMED", 30_000],
    ["DETAILS_CONFIRMED", 30_000],
    ["CALLING", 30_000],
    ["UNREACHABLE", 30_000],
    ["CALLBACK_REQUESTED", 30_000],
    ["DELIVERY_AGREED", 30_000],
    ["OUT_FOR_DELIVERY", 30_000],
    ["DELIVERED", false],
    ["FORFEITED", false],
  ])("asks again every 30 s while %s (%s), never once it can't change", (status, ms) => {
    expect(claimPollMs(status)).toBe(ms);
    expect(CLAIM_POLL_MS).toBe(30_000);
  });
});

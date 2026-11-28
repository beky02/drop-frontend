import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import {
  CLAIM_POLL_MS,
  TIMELINE,
  belongsOn,
  claimPollMs,
  pathFor,
  timelineStep,
} from "./claim-view";

type Status = Schemas["Claim"]["status"];
const STATUSES: Status[] = [
  "UNCLAIMED",
  "DETAILS_CONFIRMED",
  "CALLING",
  "UNREACHABLE",
  "CALLBACK_REQUESTED",
  "DELIVERY_AGREED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "FORFEITED",
];
/** The contract's `detailsEditable` for each status, before the deadline. */
const editable = (status: Status) =>
  ["UNCLAIMED", "DETAILS_CONFIRMED", "CALLING", "CALLBACK_REQUESTED", "UNREACHABLE"].includes(
    status,
  );

describe("the claim's pages (F32b plan D1)", () => {
  it("each status opens on its page: H4 to confirm, H5 while a call is due, H6 for the rest", () => {
    expect(
      Object.fromEntries(
        STATUSES.map((status) => [status, pathFor({ status, detailsEditable: editable(status) })]),
      ),
    ).toEqual({
      UNCLAIMED: "/claim",
      DETAILS_CONFIRMED: "/claim/called",
      CALLBACK_REQUESTED: "/claim/called",
      CALLING: "/claim/status",
      UNREACHABLE: "/claim/status",
      DELIVERY_AGREED: "/claim/status",
      OUT_FOR_DELIVERY: "/claim/status",
      DELIVERED: "/claim/status",
      FORFEITED: "/claim/status",
    });
  });

  it("an UNCLAIMED claim past its deadline (detailsEditable false) opens on H6, never H4's form (review Q3)", () => {
    expect(pathFor({ status: "UNCLAIMED", detailsEditable: false })).toBe("/claim/status");
    expect(belongsOn("/claim", { status: "UNCLAIMED", detailsEditable: false })).toBe(false);
    expect(belongsOn("/claim/status", { status: "UNCLAIMED", detailsEditable: false })).toBe(true);
  });

  it("H4 takes a claim whose details can still change; never one past them, nor past the deadline", () => {
    for (const status of STATUSES) {
      expect(belongsOn("/claim", { status, detailsEditable: editable(status) }), status).toBe(
        editable(status),
      );
      expect(belongsOn("/claim", { status, detailsEditable: false }), status).toBe(false);
    }
  });

  it("H5 takes a claim while a call is due; H6 every claim after UNCLAIMED", () => {
    for (const status of STATUSES) {
      const detailsEditable = editable(status);
      expect(belongsOn("/claim/called", { status, detailsEditable }), status).toBe(
        status === "DETAILS_CONFIRMED" || status === "CALLBACK_REQUESTED",
      );
      expect(belongsOn("/claim/status", { status, detailsEditable }), status).toBe(
        status !== "UNCLAIMED",
      );
    }
  });

  it("every status's own page takes it, before and after the deadline, so the guard never loops", () => {
    for (const status of STATUSES) {
      for (const detailsEditable of [editable(status), false]) {
        const claim = { status, detailsEditable };
        expect(belongsOn(pathFor(claim), claim), `${status} ${detailsEditable}`).toBe(true);
      }
    }
  });
});

describe("H6's timeline (plan D8)", () => {
  it("a call due or being made is step 2; delivery agreed 3; on its way 4; delivered, all done", () => {
    expect(TIMELINE).toHaveLength(4);
    expect(timelineStep("UNCLAIMED")).toBe(0);
    expect(timelineStep("DETAILS_CONFIRMED")).toBe(1);
    expect(timelineStep("CALLBACK_REQUESTED")).toBe(1);
    expect(timelineStep("CALLING")).toBe(1);
    expect(timelineStep("DELIVERY_AGREED")).toBe(2);
    expect(timelineStep("OUT_FOR_DELIVERY")).toBe(3);
    expect(timelineStep("DELIVERED")).toBe(TIMELINE.length);
  });

  it("asks again every 30 s until the claim can't change any more", () => {
    expect(claimPollMs("CALLING")).toBe(CLAIM_POLL_MS);
    expect(claimPollMs("DELIVERED")).toBe(false);
    expect(claimPollMs("FORFEITED")).toBe(false);
  });
});

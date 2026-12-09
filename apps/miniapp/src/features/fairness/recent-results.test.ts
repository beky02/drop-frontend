// F101 plan D6: which finished drops "Every bid is on record" lists, and how.
import type { Schemas } from "@drop/api";
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { describe, expect, it } from "vitest";
import { recentRows } from "./recent-results";

type Summary = Schemas["DropSummary"];
/** A results-tab item built from a sample drop with `DropSummary`'s own keys only (no detail fields; review C3). */
const summaryOf = (drop: Schemas["DropDetail"]): Schemas["DropSummary"] => ({
  id: drop.id,
  code: drop.code,
  status: drop.status,
  startAt: drop.startAt,
  postponedFromStartAt: drop.postponedFromStartAt,
  registrationOpensAt: drop.registrationOpensAt,
  joinOpen: drop.joinOpen,
  deadlineAt: drop.deadlineAt ?? null,
  product: {
    name: drop.product.name,
    image: drop.product.image,
    category: drop.product.category,
    kind: drop.product.kind,
    items: drop.product.items,
    referencePriceSantim: drop.product.referencePriceSantim,
  },
  entryFeeSantim: drop.entryFeeSantim,
  registeredCount: drop.registeredCount,
  maxSpendSantim: drop.maxSpendSantim,
  winnerHandle: drop.winnerHandle ?? null,
});
const SAMPLE = summaryOf(createMockApi().db.drops[FIXTURE_IDS.won]!);
let n = 0;
/** A typed summary (the mock's won Galaxy) with a fresh code, status and winner. */
const drop = (
  status: Summary["status"],
  winnerHandle: string | null = null,
  more = {},
): Summary => ({
  ...SAMPLE,
  code: `DR-AAAA${"BCDEFGHJKM"[n++ % 10]}`,
  status,
  winnerHandle,
  ...more,
});

describe("recentRows (F101 plan D6)", () => {
  it("won and cancelled drops, in the list's order, each with its bid log; three at most", () => {
    const won = drop("AWARDED", "Hana_08", { deadlineAt: "2026-12-08T17:31:00Z" });
    const cancelled = drop("CANCELLED");
    const fulfilled = drop("FULFILLED", "Yonas_12", {
      deadlineAt: null,
      startAt: "2026-12-06T16:00:00Z",
    });
    const forfeited = drop("FORFEITED", "Abel_77");
    const rows = recentRows([won, cancelled, fulfilled, forfeited]);
    expect(rows).toEqual([
      {
        kind: "won",
        code: won.code,
        name: SAMPLE.product.name,
        handle: "Hana_08",
        at: "2026-12-08T17:31:00Z",
        href: `/drop/bids/?code=${won.code}`,
      },
      {
        kind: "cancelled",
        code: cancelled.code,
        name: SAMPLE.product.name,
        href: `/drop/bids/?code=${cancelled.code}`,
      },
      // No last join moment: its start.
      expect.objectContaining({ kind: "won", handle: "Yonas_12", at: "2026-12-06T16:00:00Z" }),
    ]);
  });

  it("leaves out what the board can't say: nobody bid, still settling, an old postponed one, a winner without a name", () => {
    const rows = recentRows([
      drop("NO_WINNER"),
      drop("CLOSED", "Hana_08"),
      drop("POSTPONED"),
      drop("AWARDED", null),
      drop("FORFEITED", "Abel_77"),
    ]);
    expect(rows.map((row) => row.kind === "won" && row.handle)).toEqual(["Abel_77"]);
  });

  it("nothing finished, nothing listed", () => {
    expect(recentRows([])).toEqual([]);
  });
});

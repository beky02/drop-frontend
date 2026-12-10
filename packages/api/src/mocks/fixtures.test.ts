import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIXTURE_IDS, createMockApi } from "./index";

// 11:45:30 UTC is 2:45:30 PM in Addis: the LG 55" TV starts at 8:00 PM, in 5:14:30 (design-spec §4, A3).
const NOW = new Date("2026-11-20T11:45:30.000Z");
const { db } = createMockApi({ now: () => NOW });

const golden = (name: string) =>
  readFileSync(new URL(`../../../../contracts/golden/${name}`, import.meta.url), "utf8")
    .split("\n")
    .filter(Boolean);

/** fee_ladder_cases.csv: the default ladder and its cumulative cost with the ETB 10 entry. */
function goldenLadder() {
  const rows = golden("fee_ladder_cases.csv")
    .filter((line) => !line.startsWith("#"))
    .slice(1)
    .map((line) => line.split(","));
  return {
    fees: rows.map((row) => Number(row[1])),
    maxSpend: Number(rows.at(-1)?.[3]),
  };
}

/** clock_cases.csv's header comment: phases=[(0,300),…,(3600,10)] no hard stop (0.13.11, B26a). */
function goldenPhases() {
  const comment = golden("clock_cases.csv")[0] ?? "";
  return [...comment.matchAll(/\((\d+),(\d+)\)/g)].map((m) => ({
    fromS: Number(m[1]),
    resetS: Number(m[2]),
  }));
}

const MS = { s: 1000, min: 60_000, h: 3_600_000 };
const offset = (iso: string | null | undefined) => Date.parse(iso ?? "") - NOW.getTime();

describe("design sample data", () => {
  it("Selam_42: ETB 85, no tokens (ADR-F09), limits ETB 300 / 2,000, number hidden (design-spec §8.3, §8.4)", () => {
    expect(db.me).toMatchObject({
      handle: "Selam_42",
      phoneMasked: "+251 9•• ••• •42",
      freeTokens: 0,
      breakUntil: null,
      preferences: { locale: "en", showMaskedPhone: false },
      limits: { dailyLimitSantim: 30000, monthlyLimitSantim: 200000 },
    });
    expect(db.me.consentVersion).not.toBeNull();
    expect(db.wallet.balanceSantim).toBe(8500);
  });

  it("Galaxy A17: the golden fee ladder and phases then Last call, max spend ETB 168, 1,284 joined, live in the Hot phase", () => {
    const galaxy = db.drops[FIXTURE_IDS.galaxy];
    const { fees, maxSpend } = goldenLadder();
    const golden = goldenPhases();
    // A V2 drop (F25): the golden five default phases (0.13.11), named, Last call 0:10 from 60 min, and no hard stop.
    const kinds = ["WARMUP", "HEATING", "HOT", "FINAL", "LAST"] as const;
    expect(golden).toHaveLength(kinds.length);
    const phases = golden.map((phase, i) => ({ ...phase, kind: kinds[i] }));
    const maxDurationS = null;
    expect(galaxy).toMatchObject({
      status: "LIVE",
      entryFeeSantim: 1000,
      registeredCount: 1284,
      ladderSantim: fees,
      maxSpendSantim: maxSpend,
      phases,
      maxDurationS,
      product: { name: "Galaxy A17" },
    });
    expect(maxSpend).toBe(16800);
    // Started 40 min ago: phase 3 (Hot, 1:00) runs from 35:00, the final phase starts in 5:00.
    expect(offset(galaxy?.startAt)).toBe(-40 * MS.min);
    expect(offset(galaxy?.deadlineAt)).toBe(47 * MS.s); // C5 "0:47"
  });

  it("Selam_42 placed bids 1–4 in the Galaxy A17 (ETB 28 with the entry) and Meron_19 leads (C5)", () => {
    expect(db.myDrops[FIXTURE_IDS.galaxy]).toMatchObject({
      entryPaidSantim: 1000,
      bidsUsed: 4,
      spentSantim: 1000 + 200 + 300 + 500 + 800,
    });
    expect(db.leaders[FIXTURE_IDS.galaxy]).toBe("Meron_19");
    const log = db.bids[FIXTURE_IDS.galaxy] ?? [];
    expect(log.at(-1)).toMatchObject({ handle: "Meron_19" });
    // Only bidders who opted in show a masked number; Selam_42 hasn't (show-my-number defaults OFF).
    expect(log.filter((bid) => bid.handle === "Selam_42").map((bid) => bid.phoneMask)).toEqual([
      null,
    ]);
    expect(
      log.every(
        (bid) => bid.phoneMask === null || /^\+251 9•• ••• •\d\d$/.test(bid.phoneMask ?? ""),
      ),
    ).toBe(true);
  });

  it('LG 55" TV: upcoming, starts in 5:14:30, 2,140 joined, ETB 10 entry, not joined by Selam_42 (A3, A4)', () => {
    const tv = db.drops[FIXTURE_IDS.lgTv];
    expect(tv).toMatchObject({
      status: "SCHEDULED",
      entryFeeSantim: 1000,
      registeredCount: 2140,
      product: { name: 'LG 55" TV' },
    });
    expect(offset(tv?.startAt)).toBe(5 * MS.h + 14 * MS.min + 30 * MS.s);
    expect(new Date(tv?.startAt ?? "").toISOString()).toBe("2026-11-20T17:00:00.000Z"); // 8:00 PM Addis
    expect(db.myDrops[FIXTURE_IDS.lgTv]).toBeUndefined();
  });

  it("results: D1 won by Selam_42, D2 won by Abel_77, D3 cancelled, D4 no winner", () => {
    expect(db.results[FIXTURE_IDS.won]).toMatchObject({
      status: "AWARDED",
      winnerHandle: "Selam_42",
      mine: { won: true, bidsUsed: 2, spentSantim: 1500 },
    });
    expect(db.results[FIXTURE_IDS.lost]).toMatchObject({
      status: "AWARDED",
      winnerHandle: "Abel_77",
      mine: { won: false, bidsUsed: 1, spentSantim: 2200 },
    });
    expect(db.results[FIXTURE_IDS.cancelled]).toMatchObject({
      status: "CANCELLED",
      winnerHandle: null,
    });
    expect(db.results[FIXTURE_IDS.cancelled]?.cancelReason).toBeTruthy();
    expect(db.results[FIXTURE_IDS.noWinner]).toMatchObject({
      status: "NO_WINNER",
      winnerHandle: null,
    });
    expect(db.claims[FIXTURE_IDS.won]).toMatchObject({ status: "UNCLAIMED", attempts: 0 });
  });

  it("each bid's clock (0.13.47): bid 1 unknown; then the deadline the bid before left, and the phase's reset after it", () => {
    const log = db.bids[FIXTURE_IDS.lost]!;
    expect([log[0]!.clockLeftMs, log[0]!.resetS]).toEqual([null, 300]); // WARMUP, the engine didn't start it
    for (const [before, bid] of log.slice(0, -1).map((row, i) => [row, log[i + 1]!] as const)) {
      // The deadline the bid before left (its clock after it, rounded up to the second) less the time between them.
      const left =
        Date.parse(before.acceptedAt) + before.resetS! * 1000 - Date.parse(bid.acceptedAt);
      expect([bid.seq, left - bid.clockLeftMs! >= 0 && left - bid.clockLeftMs! < 1000]).toEqual([
        bid.seq,
        true,
      ]);
      // A bid never shortens the clock.
      expect(bid.resetS! * 1000).toBeGreaterThanOrEqual(bid.clockLeftMs!);
    }
    // After the step down from WARMUP (5:00) to HEATING (3:00), a bid doesn't move the deadline: its clock as it stood.
    const stepped = log.find((bid) => bid.resetS! > 180 && bid.resetS! < 300)!;
    expect(stepped.resetS! * 1000).toBeGreaterThanOrEqual(stepped.clockLeftMs!);
    // The winning bid is in FINAL: 0:30 after it (the Winner page's "30 seconds after").
    expect(log.at(-1)!.resetS).toBe(30);
    // The live drop's feed, in HOT: 0:54 → 1:00 each.
    const live = db.bids[FIXTURE_IDS.galaxy]!;
    expect(new Set(live.map((bid) => `${bid.clockLeftMs}/${bid.resetS}`))).toEqual(
      new Set(["54000/60"]),
    );
  });

  it("the claim deadline is 14 days after the close (TDD: claim_deadline = closed_at + 14 days)", () => {
    const closedAt = Date.parse(db.results[FIXTURE_IDS.won]?.closedAt ?? "");
    expect(Date.parse(db.claims[FIXTURE_IDS.won]?.claimDeadline ?? "") - closedAt).toBe(
      14 * 24 * MS.h,
    );
  });

  it("product images are https URLs on the mock's .test host, never data: URIs", () => {
    const images = Object.values(db.drops).flatMap((drop) => [
      drop.product.image,
      ...drop.product.images,
    ]);
    expect(images.length).toBeGreaterThan(0);
    for (const url of images)
      expect(url).toMatch(/^https:\/\/cdn\.drop\.test\/products\/[a-z0-9-]+\.svg$/);
  });

  it("the ledger starts from zero and adds up to the ETB 85 balance, row by row", () => {
    const rows = db.ledger; // newest first
    expect(rows[0]?.balanceAfterSantim).toBe(db.wallet.balanceSantim);
    rows.forEach((row, i) => {
      const before = rows[i + 1]?.balanceAfterSantim ?? 0;
      expect(before + row.amountSantim, `row ${i}`).toBe(row.balanceAfterSantim);
    });
    // Each drop's rows add up to what the user spent there.
    for (const [dropId, spent] of [
      [FIXTURE_IDS.galaxy, 2800],
      [FIXTURE_IDS.won, 1500],
      [FIXTURE_IDS.lost, 2200],
    ] as const) {
      const total = rows
        .filter((row) => row.dropId === dropId)
        .reduce((s, r) => s + r.amountSantim, 0);
      expect(total, dropId).toBe(-spent);
    }
    // Times run backwards with the rows.
    const times = rows.map((row) => Date.parse(row.createdAt));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });

  it("every time in the sample data follows the injected now", () => {
    const later = new Date(NOW.getTime() + 90 * MS.min);
    const shifted = createMockApi({ now: () => later }).db;
    const times = (value: unknown, out: string[] = []): string[] => {
      if (typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value)) out.push(value);
      else if (value && typeof value === "object")
        Object.values(value).forEach((v) => times(v, out));
      return out;
    };
    const before = times(db);
    const after = times(shifted);
    expect(before.length).toBeGreaterThan(20);
    expect(after.map((t, i) => Date.parse(t) - Date.parse(before[i] ?? ""))).toEqual(
      before.map(() => 90 * MS.min),
    );
  });
});

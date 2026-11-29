import { describe, expect, it } from "vitest";
import { addisDay } from "./fairness-view";

describe("addisDay: the Africa/Addis_Ababa day of a server time (UTC+3)", () => {
  it("20:59:59.999Z is still that day; 21:00:00.000Z is the next (drop-backend B11's boundary)", () => {
    expect(addisDay("2026-11-17T20:59:59.999Z")).toBe("2026-11-17");
    expect(addisDay("2026-11-17T21:00:00.000Z")).toBe("2026-11-18");
    expect(addisDay("2026-12-31T21:00:00.000Z")).toBe("2027-01-01");
  });
});

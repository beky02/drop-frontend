// The T−15 reminder's promise (0.13.21; contract-keeper C4, C5).
import { describe, expect, it } from "vitest";
import { remindsBeforeStart } from "./sms-reminder";

const START = "2026-11-28T18:00:00.000Z";
const before = (minutes: number) => Date.parse(START) - minutes * 60_000;

describe("remindsBeforeStart", () => {
  it("alerts on and more than 15 minutes to go: the reminder will come", () => {
    expect(remindsBeforeStart(true, START, before(60))).toBe(true);
    expect(remindsBeforeStart(true, START, before(15) - 1)).toBe(true);
  });

  it("15 minutes or less to go, a live or past start, alerts off, or no clock yet: no promise", () => {
    expect(remindsBeforeStart(true, START, before(15))).toBe(false);
    expect(remindsBeforeStart(true, START, before(5))).toBe(false);
    expect(remindsBeforeStart(true, START, before(-10))).toBe(false);
    expect(remindsBeforeStart(false, START, before(60))).toBe(false);
    expect(remindsBeforeStart(true, START, null)).toBe(false);
  });
});

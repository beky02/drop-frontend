// The two loaded lists' shared helpers (F26b review Q8): a drop in both lists counts once, the live list's copy.
import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { isRunning, merged } from "./drops-filter";

type Drop = Schemas["DropSummary"];
const drop = (id: string, status: Schemas["DropStatus"]) => ({ id, status }) as Drop;

describe("drops-filter", () => {
  it("isRunning: LIVE and PAUSED only", () => {
    expect(isRunning({ status: "LIVE" })).toBe(true);
    expect(isRunning({ status: "PAUSED" })).toBe(true);
    expect(isRunning({ status: "SCHEDULED" })).toBe(false);
    expect(isRunning({ status: "CLOSED" })).toBe(false);
  });

  it("merged: a drop in both lists (it started; the upcoming list is older) once, as the live list has it", () => {
    const started = drop("a", "SCHEDULED");
    const nowLive = drop("a", "LIVE");
    const later = drop("b", "SCHEDULED");
    expect(merged([nowLive], [started, later])).toEqual([nowLive, later]);
  });
});

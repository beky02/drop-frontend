import { describe, expect, it } from "vitest";
import { buildBoard, nextLine, parseSpec } from "./board.mjs";

const spec = (front) => `---\n${front}\n---\n# Title\n`;
const task = (id, status, dependsOn = []) => ({ id, title: id, status, dependsOn });

describe("parseSpec", () => {
  it("reads id, a quoted title, the status without its comment, and the dependencies", () => {
    const text = spec(
      [
        "id: F04e",
        'title: "Follow-up to F04d: what # its review left open"',
        "status: todo # todo → in_progress → planned → verifying → done | blocked",
        "depends_on: [F04d, F07b]",
      ].join("\n"),
    );
    expect(parseSpec(text)).toEqual({
      id: "F04e",
      title: "Follow-up to F04d: what # its review left open",
      status: "todo",
      dependsOn: ["F04d", "F07b"],
    });
  });

  it("gives no dependencies for an empty list and 'unknown' without a status", () => {
    expect(parseSpec(spec("id: F01\ndepends_on: []"))).toMatchObject({
      status: "unknown",
      dependsOn: [],
    });
  });
});

describe("buildBoard", () => {
  const board = buildBoard([
    task("F04", "done"),
    task("F04d", "done", ["F04"]),
    task("F04e", "todo", ["F04d"]),
    task("F07", "in_progress", ["F04"]),
    task("F07a", "done"),
    task("F07b", "todo", ["F07a"]),
    task("F10c", "todo", ["F07b"]),
    task("F14", "blocked", ["F04"]),
    task("F06c", "verifying"),
  ]);

  it("puts a todo task whose dependencies are all done in ready, in id order", () => {
    expect(board.ready.map((t) => t.id)).toEqual(["F04e", "F07b"]);
  });

  it("names the dependencies a waiting task still needs", () => {
    expect(board.waiting).toEqual([expect.objectContaining({ id: "F10c", missing: ["F07b"] })]);
  });

  it("keeps a parent apart from in-flight work and lists its open splits", () => {
    expect(board.parents).toEqual([expect.objectContaining({ id: "F07", open: ["F07b"] })]);
    expect(board.inFlight.map((t) => t.id)).toEqual(["F06c"]);
  });

  it("lists blocked tasks and counts done ones", () => {
    expect(board.blocked.map((t) => t.id)).toEqual(["F14"]);
    expect(board.done.map((t) => t.id)).toEqual(["F04", "F04d", "F07a"]);
  });

  it("treats a dependency with no spec as not done", () => {
    const { waiting } = buildBoard([task("F12", "todo", ["F99"])]);
    expect(waiting[0].missing).toEqual(["F99"]);
  });
});

describe("buildBoard: superseded (F20a AC6)", () => {
  // F14 → F27 + F28, F10c/F10d → F34, F08b → F35 (docs/v2/plan.md §1): the work moved, so the task is closed.
  const board = buildBoard([
    task("F10", "in_progress"),
    task("F10a", "done"),
    task("F10c", "superseded", ["F10a"]),
    task("F14", "superseded"),
    task("F15", "todo", ["F14"]),
    task("F16", "todo", ["F14", "F17"]),
    task("F17", "todo"),
  ]);

  it("a task depending on a superseded one is ready", () => {
    expect(board.ready.map((t) => t.id)).toEqual(["F15", "F17"]);
    expect(board.waiting).toEqual([expect.objectContaining({ id: "F16", missing: ["F17"] })]);
  });

  it("superseded counts as done: listed under Done, never ready, blocked or in flight", () => {
    expect(board.done.map((t) => t.id)).toEqual(["F10a", "F10c", "F14"]);
    expect([...board.blocked, ...board.inFlight, ...board.ready].map((t) => t.id)).not.toContain(
      "F14",
    );
  });

  it("a parent whose splits are done or superseded has none open", () => {
    expect(board.parents).toEqual([expect.objectContaining({ id: "F10", open: [] })]);
  });

  it("a superseded parent is closed, like a done one; a split still open stays on the board", () => {
    const { parents, done, ready } = buildBoard([task("F08", "superseded"), task("F08b", "todo")]);
    expect(done.map((t) => t.id)).toEqual(["F08"]);
    expect(parents).toEqual([]);
    expect(ready.map((t) => t.id)).toEqual(["F08b"]);
  });
});

describe("nextLine", () => {
  it("reads the Next bullet without its link syntax", () => {
    const readme =
      "## Next up\n\n- **Next:** [F04e](F04e/spec.md) part A — leftovers (M, ~1.5 h).\n";
    expect(nextLine(readme)).toBe("F04e part A — leftovers (M, ~1.5 h).");
  });

  it("joins a bullet wrapped onto indented lines, and stops at the next bullet", () => {
    const readme =
      "- **Next:** [F04e](F04e/spec.md) part A — the join keys, decided at\n  the gate (M, ~1 h).\n- **Then:** F10c\n";
    expect(nextLine(readme)).toBe("F04e part A — the join keys, decided at the gate (M, ~1 h).");
  });

  it("gives null when there is no Next bullet", () => {
    expect(nextLine("## Next up\n\n1. F13 first\n")).toBeNull();
  });
});

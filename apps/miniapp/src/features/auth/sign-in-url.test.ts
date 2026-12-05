// F79 AC 3: the sign-in sheet's URL — `next` is the app's own path or nothing, the step and reason are read checked.
import { beforeEach, describe, expect, it } from "vitest";
import { onSheetEntry } from "../../lib/back";
import { joinCodeOf, oldPageTarget, openSignIn, readSignIn, sheetNext } from "./sign-in-url";

const JOIN = "/drop?code=DR-7K2Q9&sheet=join";

describe("sheetNext (F79 AC 3)", () => {
  it.each([
    ["another origin", "https://evil.example/drop"],
    ["a scheme", "javascript:alert(1)"],
    ["a data URL", "data:text/html,<script>alert(1)</script>"],
    ["a protocol-relative URL", "//evil.example/drop"],
    ["a backslash host", "/\\evil.example"],
    ["a tab before the slashes", "/\t/evil.example"],
    ["dots that resolve to //", "/.//evil.example"],
    ["an encoded slash pair", "/%2F%2Fevil.example"],
    ["a path that isn't a route", "/admin"],
    ["a sign-in page (no loop)", "/login/code"],
    ["the sign-in sheet itself", "/?sheet=signin&next=%2Fme"],
    ["nothing", null],
    ["empty", ""],
  ])("refuses %s", (_name, value) => {
    expect(sheetNext(value)).toBeNull();
  });

  it.each([
    ["a drop's join sheet", JOIN],
    ["Home", "/"],
    ["the room with its code", "/drop/live?code=DR-7K2Q9"],
    ["Me", "/me/"],
  ])("keeps %s", (_name, value) => {
    expect(sheetNext(value)).toBe(value);
  });
});

describe("readSignIn", () => {
  const read = (query: string) => readSignIn(new URLSearchParams(query));

  it("a join with a drop to name: the join heading and the drop's code", () => {
    expect(read(`sheet=signin&step=code&reason=join&next=${encodeURIComponent(JOIN)}`)).toEqual({
      step: "code",
      reason: "join",
      next: JOIN,
      joinCode: "DR-7K2Q9",
    });
  });

  it("a join without a drop (or with a next that isn't safe) is the general heading", () => {
    expect(read("sheet=signin&reason=join")).toMatchObject({ reason: "general", next: null });
    expect(
      read(`sheet=signin&reason=join&next=${encodeURIComponent("//evil/drop?code=DR-7K2Q9")}`),
    ).toMatchObject({
      reason: "general",
      next: null,
      joinCode: null,
    });
    expect(read(`sheet=signin&reason=join&next=${encodeURIComponent("/winners")}`)).toMatchObject({
      reason: "general",
      next: "/winners",
    });
  });

  it("a step it doesn't know is start", () => {
    expect(read("sheet=signin&step=telegram").step).toBe("start");
    expect(read("sheet=signin").step).toBe("start");
    expect(read("sheet=signin&step=nickname").step).toBe("nickname");
  });
});

describe("joinCodeOf", () => {
  it("the code of a next on a drop's Detail, normalised; nothing for another page", () => {
    expect(joinCodeOf("/drop/?code=dr-7k2q9&sheet=join")).toBe("DR-7K2Q9");
    expect(joinCodeOf("/drop/live?code=DR-7K2Q9")).toBeNull();
    expect(joinCodeOf("/drop?code=nonsense")).toBeNull();
    expect(joinCodeOf(null)).toBeNull();
  });
});

describe("oldPageTarget (the old sign-in pages, F79 §7)", () => {
  it("the sheet on Home with the same next; join when the page says so, or when next opens a drop's join", () => {
    expect(oldPageTarget(`?next=${encodeURIComponent(JOIN)}`)).toBe(
      `/?sheet=signin&step=start&reason=join&next=${encodeURIComponent(JOIN)}`,
    );
    expect(oldPageTarget(`?reason=join&next=${encodeURIComponent("/drop?code=DR-7K2Q9")}`)).toBe(
      `/?sheet=signin&step=start&reason=join&next=${encodeURIComponent("/drop?code=DR-7K2Q9")}`,
    );
    expect(oldPageTarget(`?next=${encodeURIComponent("/drop?code=DR-7K2Q9")}`)).toBe(
      `/?sheet=signin&step=start&reason=general&next=${encodeURIComponent("/drop?code=DR-7K2Q9")}`,
    );
  });

  it("a next that isn't safe is dropped; none at all is the general sheet", () => {
    expect(oldPageTarget(`?reason=join&next=${encodeURIComponent("https://evil.example/")}`)).toBe(
      "/?sheet=signin&step=start&reason=general",
    );
    expect(oldPageTarget("")).toBe("/?sheet=signin&step=start&reason=general");
  });
});

describe("openSignIn", () => {
  beforeEach(() => window.history.replaceState(null, "", "/?tab=upcoming"));

  it("opens the sheet over this page as its own entry, with a safe next only", () => {
    const before = window.history.length;
    openSignIn("join", JOIN);
    expect(window.history.length).toBe(before + 1);
    expect(onSheetEntry()).toBe(true);
    expect(`${window.location.pathname}${window.location.search}`).toBe(
      `/?tab=upcoming&sheet=signin&step=start&reason=join&next=${encodeURIComponent(JOIN)}`,
    );
  });

  it("drops a next that isn't the app's", () => {
    openSignIn("general", "//evil.example/");
    expect(window.location.search).toBe("?tab=upcoming&sheet=signin&step=start&reason=general");
  });
});

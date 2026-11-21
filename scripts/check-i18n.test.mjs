import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { argumentsOf, checkMessages, flatten } from "./check-i18n.mjs";

const SCRIPT = join(import.meta.dirname, "check-i18n.mjs");

/** Runs the CLI on a messages folder; returns its exit code and output. */
function run(dir) {
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT, ...(dir ? [dir] : [])], {
      encoding: "utf8",
      stdio: "pipe",
    });
    return { code: 0, output: stdout };
  } catch (error) {
    return { code: error.status, output: `${error.stdout}${error.stderr}` };
  }
}

function messagesDir(en, am) {
  const dir = join(mkdtempSync(join(tmpdir(), "drop-i18n-")), "messages");
  mkdirSync(dir);
  writeFileSync(join(dir, "en.json"), JSON.stringify(en));
  writeFileSync(join(dir, "am.json"), JSON.stringify(am));
  return dir;
}

describe("the am/en key check (pnpm check, F02b AC 1)", () => {
  it("passes the real messages and lists their TODO(am) keys", () => {
    const { code, output } = run();
    expect(code).toBe(0);
    expect(output).toContain("live.finalTopupPaused");
    expect(output).toContain("wallet.returnBtn");
    expect(output).toMatch(/TODO\(am\)/);
  });

  it("fails on an en key missing from am, and names it", () => {
    const dir = messagesDir(
      { live: { bid: "Bid · {fee}", leading: "You're leading" } },
      { live: { bid: "ይጫረቱ · {fee}" } },
    );
    const { code, output } = run(dir);
    expect(code).toBe(1);
    expect(output).toContain("am live.leading: missing");
  });

  it("fails on a placeholder that differs in name", () => {
    const dir = messagesDir({ live: { bid: "Bid · {fee}" } }, { live: { bid: "ይጫረቱ · {amount}" } });
    const { code, output } = run(dir);
    expect(code).toBe(1);
    expect(output).toContain("am live.bid: placeholders differ");
  });

  it("fails on a placeholder that differs in type", () => {
    const { errors } = checkMessages({
      en: { home: { joined: "{count, plural, one {# joined} other {# joined}}" } },
      am: { home: { joined: "{count} ተቀላቅለዋል" } },
    });
    expect(errors).toEqual([expect.stringContaining("am home.joined: placeholders differ")]);
  });

  it("fails on arrays that differ between the languages (both are checked)", () => {
    const { errors } = checkMessages({
      en: { detail: { rules: ["Pay {fee} to join", "Each bid restarts the clock"] } },
      am: { detail: { rules: ["{fee} ከፍለው ይቀላቀሉ"] } },
    });
    expect(errors).toEqual([expect.stringContaining("am detail.rules.1: missing")]);
  });

  it("fails on a message that isn't valid ICU", () => {
    const { errors } = checkMessages({
      en: { live: { bid: "Bid · {fee" } },
      am: { live: { bid: "ይጫረቱ · {fee}" } },
    });
    expect(errors).toEqual([expect.stringContaining("en live.bid: not valid ICU")]);
  });

  it("fails on an am key that en doesn't have, and on a leaf that isn't a string", () => {
    const { errors } = checkMessages({
      en: { common: { back: "Back", count: 3 } },
      am: { common: { back: "ተመለስ", count: "3", stale: "ቀድሞ" } },
    });
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining("am common.stale: not in en"),
        expect.stringContaining("en common.count: not a string"),
      ]),
    );
  });

  it("fails on an empty or blank message in either language (a blank label or a nameless button)", () => {
    const { errors } = checkMessages({
      en: { common: { back: "Back", tryAgain: "  " } },
      am: { common: { back: "", tryAgain: "እንደገና ይሞክሩ" } },
    });
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining("am common.back: empty"),
        expect.stringContaining("en common.tryAgain: empty"),
      ]),
    );
  });

  it("fails on Amharic that is still English without the TODO(am) mark (it would never reach the copywriter)", () => {
    const { errors } = checkMessages({
      en: { live: { leading: "You're leading", bid: "Bid · {fee}" } },
      am: { live: { leading: "You're leading", bid: "ይጫረቱ · {fee}" } },
    });
    expect(errors).toEqual([expect.stringContaining("am live.leading: no Amharic")]);
  });

  it("allows a message with no words at all, only a sign and placeholders (a credit's +{amount})", () => {
    const { errors } = checkMessages({
      en: { wallet: { credit: "+{amount}" }, live: { bid: "Bid · {fee}" } },
      am: { wallet: { credit: "+{amount}" }, live: { bid: "Bid · {fee}" } },
    });
    // The sign needs no translation; English words outside a placeholder still do, plural branches included.
    expect(errors).toEqual([expect.stringContaining("am live.bid: no Amharic")]);
    const plural = checkMessages({
      en: { s: { left: "{days, plural, =0 {{clock}} other {# days · {clock}}}" } },
      am: { s: { left: "{days, plural, =0 {{clock}} other {# days · {clock}}}" } },
    });
    expect(plural.errors).toEqual([expect.stringContaining("am s.left: no Amharic")]);
  });

  it("allows TODO(am) but reports it, with the English placeholders kept", () => {
    const { errors, todos } = checkMessages({
      en: { live: { spectator: "Joining closed — watching live", bid: "Bid · {fee}" } },
      am: { live: { spectator: "TODO(am): Joining closed — watching live", bid: "ይጫረቱ · {fee}" } },
    });
    expect(errors).toEqual([]);
    expect(todos).toEqual(["live.spectator"]);
  });
});

describe("flatten and argumentsOf", () => {
  it("flattens objects and arrays to dotted keys", () => {
    expect(flatten({ a: { b: "x", c: ["y", "z"] } }).leaves).toEqual({
      "a.b": "x",
      "a.c.0": "y",
      "a.c.1": "z",
    });
  });

  it("collects argument names and types, nested ones too", () => {
    expect(argumentsOf("{n} of {count, plural, one {# bid by {handle}} other {# bids}}")).toEqual([
      "count:plural",
      "handle:argument",
      "n:argument",
    ]);
  });
});

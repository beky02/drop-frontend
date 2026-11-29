import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  INDEX_TS,
  argumentsOf,
  checkMessages,
  flatten,
  readSources,
  unusedKeys,
} from "./check-i18n.mjs";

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

/** A messages folder laid out as the real one: `<ns>/{en,am}.json` and `<ns>/index.ts` for each namespace in either. */
function messagesDir(en, am, { skip = [] } = {}) {
  const dir = join(mkdtempSync(join(tmpdir(), "drop-i18n-")), "messages");
  mkdirSync(dir);
  for (const ns of new Set([...Object.keys(en), ...Object.keys(am)])) {
    mkdirSync(join(dir, ns));
    for (const [file, content] of [
      ["en.json", JSON.stringify(en[ns] ?? {})],
      ["am.json", JSON.stringify(am[ns] ?? {})],
      ["index.ts", INDEX_TS],
    ]) {
      if (!skip.includes(`${ns}/${file}`)) writeFileSync(join(dir, ns, file), content);
    }
  }
  return dir;
}

describe("the am/en key check (pnpm check, F02b AC 1)", () => {
  it("passes the real messages and lists their TODO(am) keys", () => {
    const { code, output } = run();
    expect(code).toBe(0);
    expect(output).toContain("admin.signInTitle");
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

  it("fails on a namespace folder without am.json, and names it", () => {
    const dir = messagesDir(
      { live: { bid: "Bid · {fee}" }, home: { title: "Drops" } },
      { live: { bid: "ይጫረቱ · {fee}" }, home: { title: "ጨረታዎች" } },
      { skip: ["home/am.json"] },
    );
    const { code, output } = run(dir);
    expect(code).toBe(1);
    expect(output).toContain("home: no am.json");
    expect(output).not.toContain("live");
  });

  it("fails on a key that sits in another folder in am (cross-folder mismatch), and names both", () => {
    const dir = messagesDir(
      { home: { title: "Drops", empty: "No drops yet" }, join: { title: "Join" } },
      { home: { title: "ጨረታዎች" }, join: { title: "ይቀላቀሉ", empty: "እስካሁን ጨረታ የለም" } },
    );
    const { code, output } = run(dir);
    expect(code).toBe(1);
    expect(output).toContain("am home.empty: missing");
    expect(output).toContain("am join.empty: not in en");
  });

  it("fails on the old top-level files, a folder without index.ts or JSON that isn't an object", () => {
    const dir = messagesDir(
      { live: { bid: "Bid · {fee}" }, home: { title: "Drops" }, join: { title: "Join" } },
      { live: { bid: "ይጫረቱ · {fee}" }, home: { title: "ጨረታዎች" }, join: { title: "ይቀላቀሉ" } },
      { skip: ["home/index.ts"] },
    );
    writeFileSync(join(dir, "en.json"), "{}");
    writeFileSync(join(dir, "join", "am.json"), '["ይቀላቀሉ"]');
    const { code, output } = run(dir);
    expect(code).toBe(1);
    expect(output).toContain("en.json: messages live in <namespace>/{en,am}.json");
    expect(output).toContain("home: no index.ts");
    expect(output).toContain("join/am.json: not an object");
  });

  it("fails on a folder with no namespace in it (a wrong path never passes) and on JSON that doesn't parse", () => {
    const empty = join(mkdtempSync(join(tmpdir(), "drop-i18n-")), "messages");
    mkdirSync(empty);
    expect(run(empty)).toEqual({ code: 1, output: expect.stringContaining("no namespace folder") });
    const dir = messagesDir({ live: { bid: "Bid · {fee}" } }, { live: { bid: "ይጫረቱ · {fee}" } });
    writeFileSync(join(dir, "live", "en.json"), '{ "bid": ');
    const broken = run(dir);
    expect(broken.code).toBe(1);
    expect(broken.output).toContain("live/en.json: not valid JSON");
  });

  it("fails on an index.ts that isn't the one template, a file wrapped in its own namespace, and a folder that isn't a name", () => {
    const dir = messagesDir(
      {
        live: { bid: "Bid · {fee}" },
        home: { title: "Drops" },
        liveRoom: { liveRoom: { title: "Live" } },
      },
      {
        live: { bid: "ይጫረቱ · {fee}" },
        home: { title: "ጨረታዎች" },
        liveRoom: { liveRoom: { title: "ቀጥታ" } },
      },
    );
    // Swapped languages: no type catches it once the root stops importing every folder (F21d).
    writeFileSync(
      join(dir, "home", "index.ts"),
      INDEX_TS.replace("{ en, am }", "{ en: am, am: en }"),
    );
    mkdirSync(join(dir, "live.room"));
    for (const file of ["en.json", "am.json"]) writeFileSync(join(dir, "live.room", file), "{}");
    writeFileSync(join(dir, "live.room", "index.ts"), INDEX_TS);
    const { code, output } = run(dir);
    expect(code).toBe(1);
    expect(output).toContain("home/index.ts: not the namespace template");
    expect(output).toContain("liveRoom/en.json: wrapped in its own namespace");
    expect(output).toContain("liveRoom/am.json: wrapped in its own namespace");
    expect(output).toContain("live.room: not a namespace name");
    expect(output).not.toContain("live/index.ts");
  });

  it("passes an empty namespace (a handoff folder its screen task hasn't filled yet)", () => {
    const dir = messagesDir(
      { live: { bid: "Bid · {fee}" }, dropCard: {} },
      { live: { bid: "ይጫረቱ · {fee}" }, dropCard: {} },
    );
    expect(run(dir)).toEqual({ code: 0, output: expect.stringContaining("2 namespaces") });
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

describe("every key is read by the code (F36)", () => {
  const en = {
    live: {
      bid: "Bid",
      leading: "Leading",
      stale: "Old",
      q: ["One", "Two"],
      steps: ["A", "B"],
      named: "N",
    },
    help: { eBusy: "Busy", eGone: "Gone" },
    how: { title: "How it works" },
    starter: {},
    admin: { signIn: "Sign in" },
  };
  const dir = messagesDir(en, en);
  const sources = {
    // A screen that reads `live`: its own keys, a template's, a key read whole, and a child it imports.
    "apps/miniapp/src/features/live/room.tsx": [
      'import { Child } from "./child";',
      'const t = useT("live");',
      't("bid"); t(`q.${i}`); t.raw("steps");',
    ].join("\n"),
    "apps/miniapp/src/features/live/child.tsx": 'export const Child = ({ t }) => t("leading");',
    // A multi-namespace caller writes the full name; `help` is loaded by a page and read through a mapped key.
    "apps/miniapp/src/routes.ts": 'headingKey: "live.named"',
    "apps/miniapp/src/features/help/help-screen.tsx":
      'import { reportError } from "./report";\nuseT("help")',
    "apps/miniapp/src/features/help/report.ts":
      'export const reportError = () => ({ key: "eBusy" });',
    // Naming a namespace isn't reading it: a drop status "live", a page's list of what to load.
    "apps/miniapp/src/features/drops/status.ts": 'if (drop.status === "live") label("stale");',
    "apps/miniapp/src/lib/page-messages.ts":
      'import { messages as how } from "@drop/i18n/messages/how";',
  };

  it("lists the keys nothing reads, and every key of a namespace nothing reads", () => {
    expect(unusedKeys(dir, sources)).toEqual(["help.eGone", "how.title", "live.stale"]);
  });

  it("a root `t` reads by full name, a template's included; a comment can name a key read another way", () => {
    expect(
      unusedKeys(dir, {
        ...sources,
        "apps/miniapp/src/components/notice.tsx": "const t = useT(); t(`help.${code}`);",
        "apps/miniapp/src/features/live/parent.tsx":
          '<Row labelKey="stale" /> // reads "live.stale"',
      }),
    ).toEqual(["how.title"]);
  });

  it("a key only a test, a test harness or the mocks read is unread", () => {
    expect(
      unusedKeys(dir, {
        ...sources,
        "apps/miniapp/src/features/live/room.test.tsx": 'useT("live"); t("stale")',
      }),
    ).toContain("live.stale");
    // readSources skips them on disk.
    const read = readSources(join(import.meta.dirname, ".."));
    expect(Object.keys(read).length).toBeGreaterThan(300);
    expect(
      Object.keys(read).filter((path) => /\.test\.|\/test\/|\/mocks\/|\/messages\//.test(path)),
    ).toEqual([]);
  });

  it("the real messages have none (the CLI turns one into an error: report.md's proof)", () => {
    const real = join(import.meta.dirname, "../packages/i18n/src/messages");
    expect(unusedKeys(real, readSources(join(import.meta.dirname, "..")))).toEqual([]);
  });
});

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// tokens.css must say exactly what the V2 handoff's tokens.css says (ADR-F06: designers' changes are copied into it),
// but the deviations named below; the Tailwind theme offers every token under its own name and nothing else; and V1's
// names, deleted with V1 (F36), never come back.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const handoffCss = read("../../../docs/handoff/tokens/tokens.css");
const tokensCss = read("../tokens.css");
const stylesCss = read("../styles.css");

/**
 * Compare CSS values as written: any case, `.6` = `0.6` (Prettier adds the zero), `'` = `"`, no space around commas
 * and parentheses, other runs of space as one (so `0 28px` never equals `02 8px`).
 */
const norm = (value: string) =>
  value
    .trim()
    .replace(/(^|[^\d])\.(\d)/g, (_, before: string, digit: string) => `${before}0.${digit}`)
    .replaceAll("'", '"')
    .replace(/\s*([,()])\s*/g, "$1")
    .replace(/\s+/g, " ")
    .toLowerCase();

type Rule = { at: string | null; selector: string; decls: Map<string, string> };
/** `--x: y;` declarations, outside any nested block. */
const ownDecls = (block: string) => {
  let flat = "";
  let depth = 0;
  for (const char of block) {
    if (char === "{") depth++;
    if (depth === 0) flat += char;
    if (char === "}") depth--;
  }
  return new Map(
    [...flat.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
  );
};
/** Every block's own declarations, with the at-rule it sits in. Comments removed. */
function rules(css: string): Rule[] {
  const out: Rule[] = [];
  const walk = (text: string, at: string | null) => {
    let i = 0;
    for (let open = text.indexOf("{"); open >= 0; open = text.indexOf("{", i)) {
      // Statements like `@import …;` or `--x: y;` before the block aren't part of its selector.
      const selector = text.slice(i, open).split(/[;}]/).pop()!.trim().replace(/\s+/g, " ");
      let depth = 1;
      let close = open + 1;
      for (; depth > 0 && close < text.length; close++) {
        if (text[close] === "{") depth++;
        if (text[close] === "}") depth--;
      }
      const inner = text.slice(open + 1, close - 1);
      out.push({ at, selector, decls: ownDecls(inner) });
      if (inner.includes("{")) walk(inner, selector);
      i = close;
    }
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ""), null);
  return out;
}
const rule = (css: string, selector: RegExp, at: string | null = null) => {
  const found = rules(css).find((r) => r.at === at && selector.test(r.selector));
  if (!found) throw new Error(`no ${String(selector)} rule${at ? ` in ${at}` : ""}`);
  return found.decls;
};
/** Every declaration in the file, last one wins (the theme is a flat list of names). */
const declared = (css: string) => new Map(rules(css).flatMap((r) => [...r.decls]));

const ROOT = /^:root\b/;
const REDUCED = "@media (prefers-reduced-motion: reduce)";
const handoff = rule(handoffCss, ROOT);
const tokens = rule(tokensCss, ROOT);
const theme = declared(stylesCss);
/** A `[lang]` block of tokens.css (looked up inside each test, so a missing one fails that test, not the file). */
const langBlock = (lang: "am" | "en") => rule(tokensCss, new RegExp(`^\\[lang\\|="${lang}"\\]$`));

/** Kept over the handoff, each with its source. */
const DEVIATIONS: Record<string, string> = {
  "--tap-min": "48px", // design-spec §2.2, O40: every target at least 48 px
  "--font": 'var(--font-inter), "Noto Sans Ethiopic", ui-sans-serif, system-ui, sans-serif', // ADR-F07, O39
  // The owner, 26 Nov 2026 (F24a): white initials at 4.5:1 at the drawn 12–14 px (contrast.test.ts).
  "--c-avatar-2": "#3d5ef0",
  "--c-avatar-4": "#7a48ec",
};

/** Added over the handoff, each with its source (the owner's contrast calls, 26 Nov 2026, F24a). */
const ADDITIONS: Record<string, string> = {
  "--c-muted-strong": "#6c6b8a", // icons and placeholders that carry meaning, 4.5:1 on white and paper
  "--c-field-line": "#8584a3", // field borders, 3:1 on white and paper
  "--ring-field": "inset 0 0 0 1px var(--c-field-line)", // a field's resting border
  "--lh-para": "22px", // 05-design-system §2: Body paragraphs 15/22 (Amharic 15/23, the [lang] block)
  // V3 Home (docs/drop-handoff-v3/FRONTEND.md §1; F77): the soft guest button, the one card style, the mint glow.
  "--c-mint-soft": "#e8fbf5",
  "--c-mint-soft-line": "#a7ead8",
  "--c-mint-ink": "#0b5c47", // V3 drop page (F90): the MIX boards' colours
  "--c-telegram": "#2aabee",
  "--c-whatsapp": "#25d366",
  "--c-facebook": "#1877f2",
  "--c-telegram-soft": "#eef7fd",
  "--c-telegram-ink": "#3d5566",
  // How it works, the new mix (F101): the clock bar's HOT and FINAL steps, the example tag's text.
  "--c-amber": "#f2b33d",
  "--c-orange": "#f27a1a",
  "--c-indigo-ink": "#3b3dbf",
  "--ring-soft": "inset 0 0 0 1.5px var(--c-mint-soft-line)",
  "--e-card-v3": "0 10px 30px rgba(27, 26, 58, 0.07)",
  "--e-nav-v3": "0 -1px 0 var(--c-line), 0 -8px 24px rgba(27, 26, 58, 0.05)", // V3 nav (F88): the flat bar's line and shadow
  "--glow-mint": "radial-gradient(circle, rgba(34, 221, 176, 0.28) 0%, transparent 68%)",
  "--r-card-v3": "24px",
};

/**
 * V1's names, gone with V1 (F36): no token, theme entry or source file may bring one back. Colours by their utility
 * name (any prefix: `bg-`, `text-`, `border-`…), the rest as written.
 */
const V1_COLOURS = [
  "surface",
  "tag",
  "leading",
  "leading-bg",
  "outbid",
  "outbid-bg",
  "offline",
  "danger-bg",
  "practice-bg",
  "mint-busy",
  "phase-1",
  "phase-2",
  "phase-3",
  "phase-4",
  "final-bg",
  "toast",
  "scrim",
  "v1-secondary",
  "v1-body",
];
const V1_UTILITIES = [
  "text-display",
  "text-title",
  "text-body",
  "text-small",
  "text-clock",
  "rounded-chip",
  "rounded-btn",
  "rounded-card",
  "shadow-toast",
  "shadow-v1-sheet",
  "animate-confetti",
];
const V1_VARIABLES = [
  ...V1_COLOURS.flatMap((name) => [`--c-${name}`, `--color-${name}`]),
  "--e-toast",
  "--e-v1-sheet",
  "--lh-small",
  ...V1_UTILITIES.map(
    (name) => `--${name.replace(/^rounded-/, "radius-").replace(/^animate-/, "animate-")}`,
  ),
];

describe("tokens.css is the handoff's (docs/handoff/tokens/tokens.css)", () => {
  it("reads the handoff's tokens", () => {
    expect(handoff.size).toBe(108);
  });

  it("every handoff token is in tokens.css with its value, but the named deviations", () => {
    for (const [name, value] of handoff) {
      expect(tokens.get(name), name).toBeDefined();
      const expected = DEVIATIONS[name] ?? value;
      expect(norm(tokens.get(name)!), name).toBe(norm(expected));
    }
    for (const [name, value] of Object.entries(DEVIATIONS)) {
      // A deviation changes a handoff token; it never adds one.
      expect(handoff.has(name), name).toBe(true);
      expect(norm(handoff.get(name)!), `${name} differs from the handoff`).not.toBe(norm(value));
    }
  });

  it("reduced motion is the handoff's, on ::backdrop too", () => {
    expect(rule(tokensCss, ROOT, REDUCED)).toEqual(rule(handoffCss, ROOT, REDUCED));
  });

  it("nothing else is declared but the named additions", () => {
    const extra = [...tokens.keys()].filter((name) => !handoff.has(name));
    expect(extra.sort()).toEqual(Object.keys(ADDITIONS).sort());
    for (const [name, value] of Object.entries(ADDITIONS))
      expect(norm(tokens.get(name) ?? ""), name).toBe(norm(value));
  });

  it("not copied: the Google Fonts import, Noto as a web font, the helpers", () => {
    expect(handoffCss).toMatch(/@import url\('https:\/\/fonts\.googleapis\.com/);
    expect(tokensCss).not.toMatch(/@import|googleapis|@font-face/);
    const handoffHelpers = rules(handoffCss).filter((r) => r.selector.startsWith("."));
    expect(handoffHelpers.map((r) => r.selector)).toContain(".btn-primary");
    const selectors = rules(tokensCss).map((r) => r.selector);
    expect(selectors).toEqual([
      ":root, ::backdrop",
      REDUCED,
      ":root, ::backdrop",
      '[lang|="am"]',
      '[lang|="en"]',
    ]);
  });

  it("the handoff's weights are Tailwind's own font-* weights (no --font-weight-* keys needed)", () => {
    // If the handoff ever changes one, the theme needs `--font-weight-*` keys: font-semibold would stay 600.
    const WEIGHTS = {
      "--fw-regular": "400",
      "--fw-semibold": "600",
      "--fw-bold": "700",
      "--fw-clock": "800",
    };
    for (const [name, value] of Object.entries(WEIGHTS))
      expect(handoff.get(name), name).toBe(value);
  });
});

/*
 * design-spec §2.2, CLAUDE.md rule 8: Amharic text at least 13 px at line-height ≥ 1.5, headings included; only the
 * clock digits keep the design's. The blocks must win on `<html lang>`, where the handoff's `:root` values sit too:
 * unlayered, after `:root`, and nothing in styles.css redeclares them.
 */
describe("Amharic text styles (kept over the handoff)", () => {
  const px = (value: string) => Number(/^(\d+)px$/.exec(value)?.[1] ?? Number.NaN);
  const STYLES = ["h1", "h2", "h3", "title", "body-l", "body", "body-s", "caption", "micro"];
  const own = (block: Map<string, string>) => [...block.keys()];

  it("every text style but the clocks is at least 13 px at line-height ≥ 1.5 in Amharic", () => {
    const am = langBlock("am");
    for (const style of STYLES) {
      const size = px(am.get(`--t-${style}`) ?? tokens.get(`--t-${style}`)!);
      const line = px(am.get(`--lh-${style}`) ?? tokens.get(`--lh-${style}`)!);
      expect(size, style).toBeGreaterThanOrEqual(13);
      expect(line / size, style).toBeGreaterThanOrEqual(1.5);
    }
    // Every handoff text style is one of these or a clock.
    const styles = [...handoff.keys()].filter((n) => n.startsWith("--t-")).map((n) => n.slice(4));
    expect(styles.filter((s) => !STYLES.includes(s)).sort()).toEqual(["clock-card", "clock-live"]);
  });

  it("changes only text sizes and line-heights, and English restates the handoff's values", () => {
    const [am, en] = [langBlock("am"), langBlock("en")];
    // `--lh-para` (F24a, 05-design-system §2's paragraph line) is the one addition.
    for (const name of own(am))
      expect(name).toMatch(new RegExp(`^--(t|lh)-(${[...STYLES, "para"].join("|")})$`));
    expect(own(en).sort()).toEqual(own(am).sort());
    for (const name of own(en))
      expect(en.get(name), name).toBe(handoff.get(name) ?? ADDITIONS[name]);
  });

  it("wins on <html lang>: unlayered, after :root, not redeclared by the theme", () => {
    expect(tokensCss).not.toMatch(/@layer/);
    expect(stylesCss).toMatch(/@import "\.\/tokens\.css";/);
    expect(tokensCss.indexOf('[lang|="am"]')).toBeGreaterThan(tokensCss.indexOf(":root"));
    for (const name of langBlock("am").keys())
      expect(stylesCss).not.toMatch(new RegExp(`${name}\\s*:`));
  });
});

/**
 * The utility a token gets: its own name in Tailwind's namespace (`--c-stage` → `--color-stage`, `--r-pill` →
 * `--radius-pill`, `--e-card` → `--shadow-card`, `--ring-1` → `--inset-shadow-ring-1`, `--t-h1` → `--text-h1`, `--s-3`
 * → `--spacing-s-3`, `--tap-min` → `--spacing-tap-min`). Weights are Tailwind's own `font-*` (same 400/600/700/800).
 */
function utilityOf(token: string): string | null {
  const m = /^--(c|r|e|t|lh|fw|m|ring|font)(?:-(.+))?$/.exec(token);
  const [kind, rest] = [m?.[1], m?.[2]];
  if (kind === "c") return `--color-${rest}`;
  if (kind === "r") return `--radius-${rest}`;
  if (kind === "e") return `--shadow-${rest}`;
  if (kind === "ring") return `--inset-shadow-ring-${rest}`;
  if (kind === "t") return `--text-${rest}`;
  if (kind === "lh") return `--text-${rest}--line-height`;
  if (kind === "fw") return null;
  if (kind === "font") return "--font-sans";
  if (token === "--m-ease") return "--ease-standard";
  if (kind === "m") return `--transition-duration-${rest}`;
  return `--spacing-${token.slice(2)}`; // --s-1…10, --page-x*, the sizes
}
/** The four utilities that kept the `v2-` prefix they took while V1 used the plain names (F20b; F36 keeps them). */
const V2_RENAMED: Record<string, { token: string; v1: string }> = {
  "--radius-v2-card": { token: "--r-card", v1: "--radius-card" },
  "--radius-v2-btn": { token: "--r-btn", v1: "--radius-btn" },
  "--text-v2-body": { token: "--t-body", v1: "--text-body" },
  "--text-v2-title": { token: "--t-title", v1: "--text-title" }, // 18/24 in both, but 18/27 in Amharic
};
const renamedOf = (utility: string) =>
  Object.entries(V2_RENAMED).find(
    ([, { v1 }]) => utility === v1 || utility.startsWith(`${v1}--`),
  )?.[0];
const keyOf = (utility: string) => {
  const renamed = renamedOf(utility);
  return renamed ? utility.replace(V2_RENAMED[renamed]!.v1, renamed) : utility;
};

describe("the theme", () => {
  it("every handoff token has its utility under its own name, but the four `v2-` ones", () => {
    for (const token of handoff.keys()) {
      const utility = utilityOf(token);
      if (utility === null) continue;
      expect(theme.get(keyOf(utility)), `${token} → ${keyOf(utility)}`).toBe(`var(${token})`);
    }
  });

  it("the plain names the four `v2-` utilities stand for are free: V1's are gone", () => {
    for (const { v1 } of Object.values(V2_RENAMED)) expect(theme.has(v1), v1).toBe(false);
  });

  it("every utility that reads a token is in `@theme inline`, so it follows the element's language", () => {
    // In a plain `@theme` Tailwind resolves the var() once at :root: an Amharic option in an English page
    // (the language switch's `lang`) or English inside an Amharic page (the drop log) would get the page's line-height.
    const inline = rule(stylesCss, /^@theme inline$/);
    const plain = rule(stylesCss, /^@theme$/);
    for (const [name, value] of plain)
      if (value.includes("var(--") && name !== "--font-sans")
        expect(name, "move to @theme inline").toBe("");
    for (const [name, value] of theme)
      if (/var\(--(lh|t|c|e|r|s|ring|m)-/.test(value)) expect(inline.get(name), name).toBe(value);
  });

  it("the type weights and the clock's tracking are the handoff's (05-design-system §2)", () => {
    for (const style of ["h1", "h2", "h3", "title", "body-l"])
      expect(theme.get(keyOf(`--text-${style}--font-weight`)), style).toBe("var(--fw-bold)");
    for (const style of ["clock-live", "clock-card"])
      expect(theme.get(`--text-${style}--font-weight`), style).toBe("var(--fw-clock)");
    expect(handoffCss).toMatch(/\.clock-live \{[^}]*letter-spacing: -1px/);
    expect(theme.get("--text-clock-live--letter-spacing")).toBe("-1px");
  });

  it("has no colour but the tokens, and every colour token is a utility", () => {
    expect(stylesCss).toMatch(/--color-\*\s*:\s*initial\s*;/);
    const colours = [...theme].filter(
      ([name]) => name.startsWith("--color-") && name !== "--color-*",
    );
    for (const [name, value] of colours) {
      const token = /^var\((--c-[\w-]+)\)$/.exec(value)?.[1];
      expect(token, `${name}: ${value}`).toBeDefined();
      expect(tokens.has(token!), `${name} → ${token}`).toBe(true);
      expect(name, "a colour utility takes its token's name").toBe(`--color-${token!.slice(4)}`);
    }
    const mapped = new Set(colours.map(([, value]) => value));
    for (const name of tokens.keys())
      if (name.startsWith("--c-")) expect(mapped.has(`var(${name})`), name).toBe(true);
  });

  it("has no type size, radius, shadow, line-height or numeric spacing but the design's", () => {
    // Tailwind's defaults (`text-sm` 14/20, `rounded-2xl`, `shadow-sm`, `leading-tight`) are off the design scale;
    // `text-sm` or `leading-tight` would put Amharic under rule 8's line-height. Tailwind's numeric spacing stays as it
    // is (`p-4` is 16 px).
    for (const ns of ["text", "radius", "shadow", "inset-shadow", "drop-shadow", "leading"])
      expect(stylesCss, ns).toMatch(new RegExp(`--${ns}-\\*\\s*:\\s*initial\\s*;`));
    const fromHandoff = (prefix: string) =>
      [...handoff.keys()]
        .map((token) => utilityOf(token))
        .filter((u): u is string => !!u && u.startsWith(prefix) && !u.includes("--line-height"))
        .map(keyOf);
    const names = (prefix: string) =>
      [...theme.keys()].filter(
        (name) => name.startsWith(prefix) && !name.endsWith("-*") && !name.includes("--", 3),
      );
    // `text-v2-para` (F24a): Body at the paragraph line-height (05-design-system §2), over --lh-para.
    expect(names("--text-").sort()).toEqual([...fromHandoff("--text-"), "--text-v2-para"].sort());
    // V3 (F77): the one card style's radius and shadow (FRONTEND §1), over --r-card-v3 and --e-card-v3.
    expect(names("--radius-").sort()).toEqual(
      [...fromHandoff("--radius-"), "--radius-v3-card"].sort(),
    );
    expect(names("--shadow-").sort()).toEqual(
      [...fromHandoff("--shadow-"), "--shadow-card-v3", "--shadow-nav-v3"].sort(),
    );
    expect(names("--leading-")).toEqual([]);
    const spacing = names("--spacing");
    expect(spacing.filter((name) => /^--spacing(-\d|$)/.test(name))).toEqual([]);
    expect(spacing.sort()).toEqual(fromHandoff("--spacing-").sort());
  });
});

/*
 * V1 is gone (F36): no source file of either app or packages/ui uses one of V1's names (a class the theme no longer
 * makes would silently draw nothing). Comments don't count.
 */
const ROOTS = [
  "apps/miniapp/app",
  "apps/miniapp/src",
  "apps/admin/app",
  "apps/admin/src",
  "packages/ui/src",
];
const SKIP = new Set(["packages/ui/src/tokens.test.ts"]);
// String paths: under jsdom, `URL` is jsdom's, which `existsSync` quietly refuses (it would see no files at all).
const REPO = join(fileURLToPath(import.meta.url), "../../../..");
const repo = (path: string) => join(REPO, path);
/** A source file without its comments (`//` only at a line start or after a space, so `https://` stays). */
const code = (path: string) =>
  readFileSync(repo(path), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/[^\n]*/g, "$1");

/** The colour utilities' prefixes (Tailwind's), for V1's colour names. */
const COLOUR_PREFIXES =
  "bg|text|border(?:-[xytrblse])?|ring(?:-offset)?|inset-ring|outline|fill|stroke|decoration|divide|placeholder|caret|accent|shadow|inset-shadow|from|via|to";
const ROUNDED = "rounded(?:-(?:[trblse]|tl|tr|br|bl|ss|se|es|ee))?";
/** Every V1 name, as a source file would write it: a class (with any variant before it) or a variable. */
const V1_NAME = new RegExp(
  `(?<![\\w-])(?:(?:${COLOUR_PREFIXES})-(?:${V1_COLOURS.join("|")})|${V1_UTILITIES.map((u) =>
    u.replace(/^rounded-/, `${ROUNDED}-`),
  ).join("|")}|(?:var|[a-z-]+-)\\(\\s*(?:${V1_VARIABLES.join("|")}))(?![\\w-])`,
  "g",
);
const find = (pattern: RegExp, text: string) => [...new Set(text.match(pattern) ?? [])];

function sourceFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(repo(dir))) return;
    for (const entry of readdirSync(repo(dir))) {
      if (["node_modules", ".next", "out"].includes(entry)) continue;
      const path = `${dir}/${entry}`;
      if (statSync(repo(path)).isDirectory()) walk(path);
      else if (/\.(tsx?|css|mdx)$/.test(entry) && !SKIP.has(path)) out.push(path);
    }
  };
  ROOTS.forEach(walk);
  return out;
}

/**
 * The scans read every source file of both apps and packages/ui (the kit added ~60): about 1 s alone, past Vitest's
 * 5 s default when the other lane's suite loads the machine (F24a's gate). The assertions are unchanged.
 */
const SCAN_TIMEOUT_MS = 20_000;

describe("V1's names are gone (F36)", () => {
  it("catches each kind of V1 name (the scan's own check)", () => {
    expect(
      find(
        V1_NAME,
        '"rounded-card md:rounded-t-btn text-body text-title p-4 hover:bg-surface shadow-v1-sheet text-v1-body border-outbid-bg"',
      ),
    ).toEqual([
      "rounded-card",
      "rounded-t-btn",
      "text-body",
      "text-title",
      "bg-surface",
      "shadow-v1-sheet",
      "text-v1-body",
      "border-outbid-bg",
    ]);
    expect(
      find(V1_NAME, 'lineHeight: "var(--lh-small, 1.5)" color: var(--c-tag) text-(--c-toast)'),
    ).toEqual(["var(--lh-small", "var(--c-tag", "text-(--c-toast"]);
    // V2's names and look-alikes are no one's.
    const neutral =
      '"text-body-s text-body-l text-v2-body text-v2-title rounded-v2-card rounded-lg text-caption bg-stage text-text-3 shadow-sheet leading-none text-titlex var(--lh-caption)"';
    expect(find(V1_NAME, neutral)).toEqual([]);
  });

  it(
    "no token, theme entry or source file uses one",
    () => {
      for (const name of V1_VARIABLES) {
        expect(tokens.has(name), `tokens.css: ${name}`).toBe(false);
        expect(theme.has(name), `styles.css: ${name}`).toBe(false);
      }
      const files = sourceFiles();
      expect(files.length).toBeGreaterThan(250);
      const hits = files.flatMap((path) =>
        find(V1_NAME, code(path)).map((name) => `${path}: ${name}`),
      );
      expect(hits, "use the handoff's names (text-caption, not text-small)").toEqual([]);
    },
    SCAN_TIMEOUT_MS,
  );

  it(
    "every token a source file reads with var() is declared",
    () => {
      // A token removed from tokens.css or the theme that a file still reads inline (`var(--lh-small, 1.5)`) would
      // silently fall back. Tailwind's own (`--tw-*`), next/font's `--font-inter` and component variables aren't tokens.
      const known = new Set([
        ...rules(tokensCss).flatMap((r) => [...r.decls.keys()]),
        ...theme.keys(),
      ]);
      const TOKEN = /^--(c|e|r|t|lh|fs|fw|s|m|ring|color|text|radius|shadow|spacing|font)-/;
      const unknown = sourceFiles().flatMap((path) =>
        [...readFileSync(repo(path), "utf8").matchAll(/var\(\s*(--[\w-]+)/g)]
          .map((m) => m[1]!)
          .filter(
            (name) =>
              TOKEN.test(name) &&
              !name.endsWith("-") &&
              name !== "--font-inter" &&
              !known.has(name),
          )
          .map((name) => `${path}: ${name}`),
      );
      expect(unknown).toEqual([]);
    },
    SCAN_TIMEOUT_MS,
  );
});

/*
 * The kit's motion (F24a; F20c A7, kit only): every transition names a `--m-*` duration (`duration-fast`,
 * `duration-base`), which tokens.css sets to 0 ms under reduced motion; a keyframe animation only runs as
 * `motion-safe:animate-*`. Tailwind's own default duration (150 ms, not reduced) changes for every file in F36.
 */
const KIT = "packages/ui/src/kit";
/** The string literals of a kit file (read through `code()`, so comments are already removed). */
const literals = (source: string) =>
  [...source.matchAll(/"([^"\n]*)"|'([^'\n]*)'|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
/** What a class string breaks of the kit's motion rule. */
function motionBreaks(classes: string): string[] {
  const tokens = classes.split(/\s+/).filter(Boolean);
  const breaks: string[] = [];
  const named = tokens.some((t) => /(^|:)duration-(fast|base)$/.test(t));
  for (const token of tokens) {
    const bare = token.replace(/^([a-z-]+:)*/, "");
    if (/^transition(-[a-z]+|-\[[^\]]+\])?$/.test(bare) && !named)
      breaks.push(`${token} without duration-fast/base`);
    if (/^animate-/.test(bare) && !/(^|:)motion-safe:/.test(token.replace(bare, "")))
      breaks.push(`${token} outside motion-safe:`);
  }
  return breaks;
}

describe("the kit's motion follows reduced motion (F24a)", () => {
  it("catches a bare transition and an animation outside motion-safe (the guard's own check)", () => {
    expect(motionBreaks("transition-colors")).toHaveLength(1);
    expect(motionBreaks("transition-colors duration-fast ease-standard")).toEqual([]);
    expect(motionBreaks("animate-pulse")).toHaveLength(1);
    expect(motionBreaks("motion-safe:animate-pulse")).toEqual([]);
    expect(motionBreaks("hover:transition duration-base")).toEqual([]);
    expect(motionBreaks("transition-[opacity]")).toHaveLength(1); // an arbitrary value too (quality Q9)
  });

  it(
    "every kit file's transitions name a --m-* duration, and animations are motion-safe",
    () => {
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const entry of readdirSync(repo(dir))) {
          const path = `${dir}/${entry}`;
          if (statSync(repo(path)).isDirectory()) walk(path);
          else if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry)) files.push(path);
        }
      };
      walk(KIT);
      expect(files.length).toBeGreaterThan(0);
      const breaks = files.flatMap((path) =>
        literals(code(path)).flatMap((s) => motionBreaks(s).map((b) => `${path}: ${b}`)),
      );
      expect(breaks).toEqual([]);
    },
    SCAN_TIMEOUT_MS,
  );
});

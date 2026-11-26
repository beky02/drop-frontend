import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// tokens.css must say exactly what the V2 handoff's tokens.css says (ADR-F06: designers' changes are copied into it),
// but the deviations named below; the Tailwind theme offers every token under its own name and nothing else; every V1
// name keeps V1's value until F36 deletes V1; and V1 and V2 names never meet in one file.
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
};

/** V1's names (until F36): each one's V1 value (design-spec v1 §2, the values on main before F21a). */
const V1_TOKENS: Record<string, string> = {
  "--c-surface": "#eef1f6",
  "--c-tag": "#ffe55c",
  "--c-leading": "#11793f",
  "--c-leading-bg": "#e3f7ec",
  "--c-outbid": "#8a5a00",
  "--c-outbid-bg": "#fff3dc",
  "--c-offline": "#8c8ba8",
  "--c-danger-bg": "#fdecec",
  "--c-practice-bg": "#e9e8ff",
  "--c-mint-busy": "#7fe9cf",
  "--c-phase-1": "#1fb66b",
  "--c-phase-2": "#f2c230",
  "--c-phase-3": "#f27a1a",
  "--c-phase-4": "#d62f33",
  "--c-final-bg": "#b4262a",
  "--c-toast": "#10112a",
  "--c-scrim": "rgba(16,17,42,.6)",
  "--e-toast": "0 10px 24px rgba(16,17,42,.35)",
  "--c-v1-secondary": "#55557a",
  "--c-v1-body": "#3d3d5c",
  "--e-v1-sheet": "0 -8px 28px rgba(27,26,58,.12)",
};
/** V1 names the handoff also has, with V1's value: shared. */
const V1_SHARED: Record<string, string> = {
  "--c-indigo": "#1b1a3a",
  "--c-indigo-2": "#2c2b57",
  "--c-mint": "#22ddb0",
  "--c-link": "#067a5c",
  "--c-paper": "#f5f6fa",
  "--c-line": "#e3e5ee",
  "--c-white": "#ffffff",
};
/** V1's utilities written as literals in `@theme` (until F36): their names are V1's. */
const V1_LITERALS = [
  "--text-display",
  "--text-body",
  "--text-title",
  "--text-clock",
  "--radius-chip",
  "--radius-btn",
  "--radius-card",
];
/** V1's own variable a V1 file reads inline, per language (the live-demo panel's `var(--lh-small, 1.5)`). */
const V1_LANG: Record<string, string> = { "--lh-small": "var(--lh-caption)" };

/** A token's value with `var()` of other tokens resolved (`--c-surface: var(--c-stage)` → `#eef1f6`). */
const resolve = (value: string, scope: Map<string, string> = tokens): string =>
  value.replace(/var\(\s*(--[\w-]+)\s*\)/g, (_, name: string) => {
    const next = scope.get(name);
    if (next === undefined) throw new Error(`${name} is not declared`);
    return resolve(next, scope);
  });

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

  it("nothing else is declared but V1's names", () => {
    const extra = [...tokens.keys()].filter((name) => !handoff.has(name));
    expect(extra.sort()).toEqual([...Object.keys(V1_TOKENS), ...Object.keys(ADDITIONS)].sort());
    for (const [name, value] of Object.entries(ADDITIONS))
      expect(norm(tokens.get(name) ?? ""), name).toBe(norm(value));
    // V1's shared names are the handoff's tokens with V1's value.
    for (const [name, value] of Object.entries(V1_SHARED))
      expect(norm(handoff.get(name) ?? ""), name).toBe(norm(value));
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
  const own = (block: Map<string, string>) =>
    [...block.keys()].filter((name) => !(name in V1_LANG));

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
    // V1's `--lh-small` (until F36) follows Caption in both languages.
    for (const [name, value] of Object.entries(V1_LANG)) {
      expect(am.get(name), name).toBe(value);
      expect(en.get(name), name).toBe(value);
    }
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
/** V2's utilities for the four names V1 already uses with another value (V1 keeps those until F36). */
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
  it("every handoff token has its utility under its own name, but the four V1 keeps", () => {
    for (const token of handoff.keys()) {
      const utility = utilityOf(token);
      if (utility === null) continue;
      expect(theme.get(keyOf(utility)), `${token} → ${keyOf(utility)}`).toBe(`var(${token})`);
    }
  });

  it("the renamed utilities exist because V1 uses their names with V1's values", () => {
    for (const { v1 } of Object.values(V2_RENAMED)) expect(V1_LITERALS, v1).toContain(v1);
    expect(theme.get("--radius-card")).toBe("20px");
    expect(theme.get("--radius-btn")).toBe("16px");
    expect([theme.get("--text-body"), theme.get("--text-body--line-height")]).toEqual([
      "15px",
      "24px",
    ]);
    expect([theme.get("--text-title"), theme.get("--text-title--line-height")]).toEqual([
      "18px",
      "24px",
    ]);
  });

  it("every utility that reads a token is in `@theme inline`, so it follows the element's language", () => {
    // In a plain `@theme` Tailwind resolves the var() once at :root: an Amharic option in an English page
    // (ToggleGroup's `lang`) or English inside an Amharic page (the drop log) would get the page's line-height.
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
    // is (`p-4` is 16 px on every V1 screen).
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
    const V1_TYPE = V1_LITERALS.filter((n) => n.startsWith("--text-"));
    // `text-v2-para` (F24a): Body at the paragraph line-height (05-design-system §2), over --lh-para.
    expect(names("--text-").sort()).toEqual(
      [...fromHandoff("--text-"), ...V1_TYPE, "--text-small", "--text-v2-para"].sort(),
    );
    const V1_RADII = V1_LITERALS.filter((n) => n.startsWith("--radius-"));
    expect(names("--radius-").sort()).toEqual([...fromHandoff("--radius-"), ...V1_RADII].sort());
    expect(names("--shadow-").sort()).toEqual(
      [...fromHandoff("--shadow-"), "--shadow-toast", "--shadow-v1-sheet"].sort(),
    );
    expect(names("--leading-")).toEqual([]);
    const spacing = names("--spacing");
    expect(spacing.filter((name) => /^--spacing(-\d|$)/.test(name))).toEqual([]);
    expect(spacing.sort()).toEqual(fromHandoff("--spacing-").sort());
  });
});

/*
 * V1's names (until F36): every V1 screen reads them, so each keeps V1's value whatever V2 does. An alias resolves to
 * its V2 token, which must still carry V1's value; F20b's three keep their own values, never var() of a reused name.
 */
describe("V1 names keep V1's values (until F36)", () => {
  /** A theme value resolved in a language. */
  const at = (name: string, lang: "en" | "am" = "en") =>
    resolve(theme.get(name) ?? "", new Map([...tokens, ...langBlock(lang)]));

  it("every V1 token resolves to V1's value", () => {
    for (const [name, value] of Object.entries({ ...V1_TOKENS, ...V1_SHARED })) {
      expect(tokens.get(name), name).toBeDefined();
      expect(norm(resolve(tokens.get(name)!)), name).toBe(norm(value));
    }
  });

  it("every V1 utility keeps V1's value, in English and Amharic", () => {
    for (const name of Object.keys({ ...V1_TOKENS, ...V1_SHARED }).filter((n) =>
      n.startsWith("--c-"),
    ))
      expect(theme.get(`--color-${name.slice(4)}`), name).toBe(`var(${name})`);
    expect(at("--shadow-toast")).toBe(tokens.get("--e-toast"));
    expect(at("--shadow-v1-sheet")).toBe(tokens.get("--e-v1-sheet"));
    // design-spec v1 §2: Display 26/34/700, Title 18/24/700, Body 15/24, Small 13/18 (Amharic 13/20), timestamps
    // 12/16 (Amharic 13/20), the clock 56/800/−1 px; buttons 16, cards 20, sheets 24, chips 12.
    const V1_UTILITIES: Record<string, string> = {
      "--text-display": "26px",
      "--text-display--line-height": "34px",
      "--text-display--font-weight": "700",
      "--text-title": "18px",
      "--text-title--line-height": "24px",
      "--text-title--font-weight": "700",
      "--text-body": "15px",
      "--text-body--line-height": "24px",
      "--text-small": "13px",
      "--text-small--line-height": "18px",
      "--text-micro": "12px",
      "--text-micro--line-height": "16px",
      "--text-clock": "56px",
      "--text-clock--line-height": "1",
      "--text-clock--font-weight": "800",
      "--text-clock--letter-spacing": "-1px",
      "--radius-chip": "12px",
      "--radius-btn": "16px",
      "--radius-card": "20px",
      "--radius-sheet": "24px",
    };
    for (const [name, value] of Object.entries(V1_UTILITIES)) expect(at(name), name).toBe(value);
    const AMHARIC: Record<string, string> = {
      ...V1_UTILITIES,
      "--text-small--line-height": "20px",
      "--text-micro": "13px",
      "--text-micro--line-height": "20px",
    };
    for (const [name, value] of Object.entries(AMHARIC))
      expect(at(name, "am"), `${name} in Amharic`).toBe(value);
    // The live-demo panel's inline `var(--lh-small, 1.5)`: V1's 18 px, 20 px in Amharic.
    const lhSmall = (lang: "en" | "am") =>
      resolve("var(--lh-small)", new Map([...tokens, ...langBlock(lang)]));
    expect([lhSmall("en"), lhSmall("am")]).toEqual(["18px", "20px"]);
  });
});

/*
 * F20b's three role aliases (until F36): V2 gives `--c-text-2` and `--c-text-3` (they swap) and `--e-sheet` other
 * values, so every V1 screen uses these. Each is pinned to V1's value of the name it replaces (design-spec v1 §2, now
 * in git history), written here.
 */
describe("V1 aliases (F20b, until F36)", () => {
  const V1_ALIASES = {
    "--c-v1-secondary": { value: "#55557a", replaces: "--c-text-2", theme: "--color-v1-secondary" },
    "--c-v1-body": { value: "#3d3d5c", replaces: "--c-text-3", theme: "--color-v1-body" },
    "--e-v1-sheet": {
      value: "0 -8px 28px rgba(27,26,58,.12)",
      replaces: "--e-sheet",
      theme: "--shadow-v1-sheet",
    },
  } as const;

  it("declares exactly these aliases", () => {
    const declaredAliases = [...tokens.keys()].filter((name) => /^--[ce]-v1-/.test(name));
    expect(declaredAliases.sort()).toEqual(Object.keys(V1_ALIASES).sort());
  });

  it("each alias keeps V1's value of the name it replaces, which V2 changed", () => {
    for (const [alias, { value, replaces }] of Object.entries(V1_ALIASES)) {
      expect(norm(tokens.get(alias) ?? ""), alias).toBe(norm(value));
      expect(norm(tokens.get(replaces) ?? ""), `${replaces} is V2's now`).not.toBe(norm(value));
    }
  });

  it("the theme maps each alias to its own token", () => {
    for (const [alias, { theme: entry }] of Object.entries(V1_ALIASES)) {
      expect(theme.get(entry), entry).toBe(`var(${alias})`);
    }
  });
});

/*
 * The guard (F20b Q2): until F36 deletes V1, a V1 file never uses a name V2 revalued or added (`text-text-2` is V2's
 * #3d3d5c now; `rounded-v2-card` is V2's 16 px), and any other file never uses a V1-only name (`rounded-card` is V1's
 * 20 px, not the handoff's 16). V1 files are the frozen list in v1-files.txt (every source file at F21a). A V2 task
 * that rewrites a V1 file in place deletes its line; a new file that belongs to a V1 screen adds one; a deleted file's
 * line is skipped. Comments don't count.
 */
const ROOTS = [
  "apps/miniapp/app",
  "apps/miniapp/src",
  "apps/admin/app",
  "apps/admin/src",
  "packages/ui/src",
];
const SKIP = new Set(["packages/ui/src/tokens.test.ts", "packages/ui/src/contrast.test.ts"]);
// String paths: under jsdom, `URL` is jsdom's, which `existsSync` quietly refuses (it would see no files at all).
const REPO = join(fileURLToPath(import.meta.url), "../../../..");
const repo = (path: string) => join(REPO, path);
/** A source file without its comments (`//` only at a line start or after a space, so `https://` stays). */
const code = (path: string) =>
  readFileSync(repo(path), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/[^\n]*/g, "$1");

/** Which class prefixes read each theme namespace. */
const PREFIXES: Record<string, string> = {
  "--color-":
    "bg|text|border(?:-[xytrblse])?|ring(?:-offset)?|inset-ring|outline|fill|stroke|decoration|divide|placeholder|caret|accent|shadow|inset-shadow|from|via|to",
  "--radius-": "rounded(?:-(?:[trblse]|tl|tr|br|bl|ss|se|es|ee))?",
  "--text-": "text",
  "--shadow-": "shadow",
  "--inset-shadow-": "inset-shadow",
  "--spacing-":
    "-?(?:p[xytrblse]?|m[xytrblse]?|scroll-[mp][xytrblse]?|gap(?:-[xy])?|space-[xy]|[wh]|size|min-[wh]|max-[wh]|inset(?:-[xy])?|top|right|bottom|left|start|end|translate-[xy]|basis)",
  "--transition-duration-": "duration",
  "--ease-": "ease",
};
/** Both's: same name, same value in V1 and V2 (in both languages). */
const SHARED_UTILITIES = ["--text-micro", "--radius-sheet"];
/** V1's and V2's utility names and variables, from the theme and the two token sets. */
function names() {
  const isV1Token = (token: string) => token in V1_TOKENS;
  const isShared = (token: string) => token in V1_SHARED;
  const v1: string[] = [];
  const v2: string[] = [];
  const v1Vars = [...Object.keys(V1_TOKENS), ...Object.keys(V1_LANG)];
  const v2Vars = [...handoff.keys()].filter((token) => !isShared(token));
  for (const [key, value] of theme) {
    const ns = Object.keys(PREFIXES).find((p) => key.startsWith(p));
    if (!ns || key.endsWith("-*") || /--(line-height|font-weight|letter-spacing)$/.test(key))
      continue;
    if (SHARED_UTILITIES.includes(key)) continue;
    const pattern = `(?:${PREFIXES[ns]})-${key.slice(ns.length)}`;
    const token = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
    if (!token && !V1_LITERALS.includes(key))
      throw new Error(
        `${key}: a literal theme value; classify this utility (V1_LITERALS or a token)`,
      );
    // V1's literals and V1 Small (an alias of Caption) are V1's.
    const isV1 = !token || isV1Token(token) || key === "--text-small";
    if (isV1) v1.push(pattern);
    else if (!isShared(token)) v2.push(pattern);
    // The theme's own variable (`text-[var(--color-text-2)]`) counts as the utility.
    if (isV1) v1Vars.push(key);
    else if (!isShared(token!)) v2Vars.push(key);
  }
  // `var(--x)`, `var( --x, fallback)` and v4's `text-(--x)` shorthand.
  const vars = (list: string[]) => list.map((name) => `(?:var|[a-z-]+-)\\(\\s*${name}(?=\\s*[,)])`);
  const pattern = (list: string[]) => new RegExp(`(?<![\\w-])(?:${list.join("|")})(?![\\w-])`, "g");
  return { v1: pattern([...v1, ...vars(v1Vars)]), v2: pattern([...v2, ...vars(v2Vars)]) };
}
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

describe("V1 and V2 names stay in their own files (until F36)", () => {
  const V1_FILES = new Set(
    read("./v1-files.txt")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#")),
  );

  it("catches each kind of mix (the guard's own check)", () => {
    const { v1, v2 } = names();
    expect(
      find(
        v2,
        'className="text-text-2 hover:bg-text-3 shadow-sheet rounded-v2-card text-v2-title"',
      ),
    ).toEqual(["text-text-2", "bg-text-3", "shadow-sheet", "rounded-v2-card", "text-v2-title"]);
    expect(
      find(
        v2,
        "color: var(--c-text-3); box-shadow: var( --e-sheet ); x: var(--c-text-2, #55557a); text-(--c-stage) text-[var(--color-text-2)]",
      ),
    ).toEqual([
      "var(--c-text-3",
      "var( --e-sheet",
      "var(--c-text-2",
      "text-(--c-stage",
      "var(--color-text-2",
    ]);
    expect(
      find(v1, '"rounded-card text-body text-title p-4 bg-surface shadow-v1-sheet text-v1-body"'),
    ).toEqual([
      "rounded-card",
      "text-body",
      "text-title",
      "bg-surface",
      "shadow-v1-sheet",
      "text-v1-body",
    ]);
    expect(find(v1, 'lineHeight: "var(--lh-small, 1.5)"')).toEqual(["var(--lh-small"]);
    // Shared names, Tailwind's own and look-alikes are no one's.
    const neutral =
      '"text-micro rounded-sheet bg-white text-indigo px-4 max-w-md text-v1-bodyx var(--c-indigo)"';
    expect([...find(v1, neutral), ...find(v2, neutral)]).toEqual([]);
  });

  it("reads every V1 file that still exists, and only source files", () => {
    const files = sourceFiles();
    expect(files.length).toBeGreaterThan(250);
    expect(files.filter((path) => V1_FILES.has(path)).length).toBe(
      [...V1_FILES].filter((path) => existsSync(repo(path))).length,
    );
  });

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

  it(
    "V1 files use no name V2 revalued or added",
    () => {
      const { v2 } = names();
      const hits = sourceFiles()
        .filter((path) => V1_FILES.has(path))
        .flatMap((path) => find(v2, code(path)).map((name) => `${path}: ${name}`));
      expect(
        hits,
        "a V1 file uses the v1-* names; a file rewritten as V2 deletes its line in packages/ui/src/v1-files.txt",
      ).toEqual([]);
    },
    SCAN_TIMEOUT_MS,
  );

  it(
    "other files use no V1-only name",
    () => {
      const { v1 } = names();
      const hits = sourceFiles()
        .filter((path) => !V1_FILES.has(path))
        .flatMap((path) => find(v1, code(path)).map((name) => `${path}: ${name}`));
      expect(
        hits,
        "a V2 file uses the handoff's names (rounded-v2-card, not rounded-card); a new file of a V1 screen adds its line to packages/ui/src/v1-files.txt",
      ).toEqual([]);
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

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// tokens.css must say exactly what design-spec v1 §2 says (docs/design/design-spec-v1.md until F21 moves the tokens to
// the V2 handoff) (ADR-F06: designers' changes are copied into it), and the
// Tailwind theme may offer no colour but those tokens.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const spec = read("../../../docs/design/design-spec-v1.md");
const tokensCss = read("../tokens.css");
const stylesCss = read("../styles.css");

const section = (heading: string) => {
  const start = spec.indexOf(heading);
  if (start < 0) throw new Error(`design-spec-v1.md has no "${heading}"`);
  const end = spec.indexOf("\n## ", start + heading.length);
  return spec.slice(start, end < 0 ? undefined : end);
};
/** Compare CSS values as written: no spaces, any case, `.6` = `0.6` (Prettier adds the zero). */
const norm = (value: string) =>
  value
    .replace(/\s+/g, "")
    .replace(/(^|[^\d])\.(\d)/g, "$10.$2")
    .toLowerCase();

/** `| \`--c-a\` / \`--c-b\` | \`#111\` / \`#222\` | use |` → [["--c-a", "#111"], ["--c-b", "#222"]]. */
function specTokens(): [string, string][] {
  const rows = section("## 2. Tokens")
    .split("\n")
    .filter((line) => line.startsWith("| `--c-"));
  return rows.flatMap((row) => {
    const [names, values] = row
      .split("|")
      .slice(1, 3)
      .map((cell) => cell.match(/`[^`]+`/g) ?? []);
    if (!names?.length || names.length !== values?.length)
      throw new Error(`Unreadable row: ${row}`);
    return names.map((name, i) => [name.slice(1, -1), values[i]!.slice(1, -1)] as [string, string]);
  });
}

/** `--c-x: value;` declarations in tokens.css (comments removed). */
function declared(css: string): Map<string, string> {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return new Map(
    [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
  );
}

/** Tokens tokens.css adds beyond §2's table, each with the spec text it comes from. */
const ADDITIONS: Record<string, string> = {
  "--c-white": "#FFFFFF", // §5: the pinned bottom bar is white; sheets and cards sit on white
  "--c-scrim": "rgba(16,17,42,.6)", // §3 Sheet: bottom sheet with scrim
  "--e-sheet": "0 -8px 28px rgba(27,26,58,.12)", // §2 Elevation: sheets/bar
  "--e-toast": "0 10px 24px rgba(16,17,42,.35)", // §2 Elevation: toasts
};

describe("design tokens", () => {
  const tokens = declared(tokensCss);

  it("reads every row of the design-spec §2 table", () => {
    // 22 rows, two of them carry a pair (leading, outbid).
    expect(specTokens()).toHaveLength(24);
  });

  it("every design-spec §2 token is in tokens.css with its value", () => {
    for (const [name, value] of specTokens()) {
      expect(tokens.get(name), name).toBeDefined();
      expect(norm(tokens.get(name)!), name).toBe(norm(value));
    }
  });

  it("the additions are the spec's own values and nothing else is declared", () => {
    for (const [name, value] of Object.entries(ADDITIONS)) {
      expect(norm(tokens.get(name) ?? ""), name).toBe(norm(value));
      if (name !== "--c-white") expect(norm(spec)).toContain(norm(value));
    }
    const expected = new Set([...specTokens().map(([name]) => name), ...Object.keys(ADDITIONS)]);
    // `--c-v1-*` / `--e-v1-*`: the V1 aliases, pinned (and limited to three) in their own block below.
    const others = [...tokens.keys()].filter((name) => !/^--[ce]-v1-/.test(name));
    expect(others.filter((name) => !expected.has(name))).toEqual([]);
  });

  it("the theme has no colour but the tokens", () => {
    const theme = declared(stylesCss);
    expect(stylesCss).toMatch(/--color-\*\s*:\s*initial\s*;/);
    const colours = [...theme].filter(
      ([name]) => name.startsWith("--color-") && name !== "--color-*",
    );
    expect(colours.length).toBeGreaterThan(0);
    for (const [name, value] of colours) {
      const token = value.match(/^var\((--c-[\w-]+)\)$/)?.[1];
      expect(token, `${name}: ${value}`).toBeDefined();
      expect(tokens.has(token!), `${name} → ${token}`).toBe(true);
    }
    // Every colour token is reachable as a utility.
    const mapped = new Set(colours.map(([, value]) => value));
    for (const name of tokens.keys()) {
      if (name.startsWith("--c-")) expect(mapped.has(`var(${name})`), name).toBe(true);
    }
  });

  it("the theme has no type size or radius but the design's", () => {
    // Tailwind's defaults (`text-sm` 14/20, `rounded-2xl`) are off the design scale; `text-sm` would put
    // Amharic below CLAUDE.md rule 8's line-height. Only the design's sizes and radii exist.
    expect(stylesCss).toMatch(/--text-\*\s*:\s*initial\s*;/);
    expect(stylesCss).toMatch(/--radius-\*\s*:\s*initial\s*;/);
    const theme = declared(stylesCss);
    const sizes = [...theme.keys()].filter((name) => /^--text-[a-z]+$/.test(name));
    expect(sizes.sort()).toEqual(
      [
        "--text-body",
        "--text-clock",
        "--text-display",
        "--text-micro",
        "--text-small",
        "--text-title",
      ].sort(),
    );
    const radii = [...theme.keys()].filter((name) => name.startsWith("--radius-"));
    expect(radii.sort()).toEqual(
      ["--radius-btn", "--radius-card", "--radius-chip", "--radius-sheet"].sort(),
    );
  });

  it("the type scale is design-spec §2's", () => {
    const type = section("## 2. Tokens");
    const theme = declared(stylesCss);
    for (const [style, utility] of [
      ["Display", "display"],
      ["Title", "title"],
      ["Body", "body"],
    ] as const) {
      const [, size, line, weight] = type.match(new RegExp(`${style} (\\d+)/(\\d+)/(\\d+)`))!;
      expect(theme.get(`--text-${utility}`), style).toBe(`${size}px`);
      expect(theme.get(`--text-${utility}--line-height`), style).toBe(`${line}px`);
      if (weight !== "400") expect(theme.get(`--text-${utility}--font-weight`), style).toBe(weight);
    }
    expect(type).toContain("Small 13/18");
    expect(theme.get("--text-small")).toBe("13px");
    // Rule 8: Amharic body text line-height ≥ 1.5 — 13/18 in English, 13/20 in Amharic.
    expect(stylesCss).toMatch(/\[lang\|="am"\]\s*\{[^}]*--lh-small:\s*20px/);
    expect(stylesCss).toMatch(/\[lang\|="am"\]\s*\{[^}]*--fs-micro:\s*13px/);
  });
});

/*
 * V1's role aliases (F20b, until F36): every V1 screen uses these, so F21 can give the three names V2 reuses with other
 * values (`--c-text-2` and `--c-text-3` swap, `--e-sheet` changes) their V2 values without moving a V1 pixel. Each is
 * pinned to V1's value of the name it replaces, read from design-spec v1 itself, so this block stands on its own when
 * F21 points the checks above at the V2 handoff (it shares only `read`, `norm`, `declared` and the two CSS files).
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
  const tokens = declared(tokensCss);
  const theme = declared(stylesCss);
  const specV1 = read("../../../docs/design/design-spec-v1.md");
  const v1Tokens = specV1.slice(specV1.indexOf("## 2. Tokens"), specV1.indexOf("\n## 3."));
  /** V1's value of a name, from design-spec v1 §2: the token table, or the Elevation line for the sheet. */
  const v1Value = (name: string) => {
    if (name === "--e-sheet") return v1Tokens.match(/Elevation: sheets\/bar `([^`]+)`/)?.[1];
    return v1Tokens.match(new RegExp(`^\\| \`${name}\` \\| \`([^\`]+)\``, "m"))?.[1];
  };

  it("declares exactly these aliases", () => {
    const declaredAliases = [...tokens.keys()].filter((name) => /^--[ce]-v1-/.test(name));
    expect(declaredAliases.sort()).toEqual(Object.keys(V1_ALIASES).sort());
  });

  it("each alias keeps V1's value of the name it replaces", () => {
    for (const [alias, { value, replaces }] of Object.entries(V1_ALIASES)) {
      expect(norm(tokens.get(alias) ?? ""), alias).toBe(norm(value));
      expect(norm(v1Value(replaces) ?? ""), `${alias} = v1 ${replaces}`).toBe(norm(value));
    }
  });

  it("the theme maps each alias to its own token", () => {
    for (const [alias, { theme: entry }] of Object.entries(V1_ALIASES)) {
      expect(theme.get(entry), entry).toBe(`var(${alias})`);
    }
  });
});

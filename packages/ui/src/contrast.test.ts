import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// WCAG 2.2 contrast of the V2 tokens, read from tokens.css (05-design-system §1, §6): every text colour on every
// surface it may sit on passes AA (4.5:1); each pair that fails is listed by name as never used together. Contrast
// can't tell #55557a from #3d3d5c (both pass on every surface): the text-2/text-3 swap is tokens.test.ts's pin.
// A variable path: Vite rewrites `new URL("literal", import.meta.url)` into an asset URL.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const tokensCss = read("../tokens.css").replace(/\/\*[\s\S]*?\*\//g, "");
const hex = new Map(
  [...tokensCss.matchAll(/--c-([\w-]+)\s*:\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [
    m[1]!,
    m[2]!.toLowerCase(),
  ]),
);
const luminance = (name: string) => {
  const value = hex.get(name);
  if (!value) throw new Error(`--c-${name} has no hex value`);
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(value.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};
const AA = 4.5;
const NON_TEXT = 3; // WCAG 1.4.11: icons and other graphics

const TEXT = [
  "text",
  "text-2",
  "text-3",
  "indigo",
  "indigo-2",
  "link",
  "red-text",
  "green-text",
  "amber-text",
  "yellow-text",
  "disabled-text",
  "white",
];
const LIGHT = [
  "white",
  "paper",
  "stage",
  "line-soft",
  "indigo-tint",
  "red-tint",
  "green-tint",
  "amber-tint",
  "yellow-tint",
  "disabled-bg",
  "yellow-strong",
  "mint-soft", // V3: the soft guest button (F77)
];
const DARK = ["red", "indigo", "indigo-2"];
const MINT = ["mint", "mint-pressed"];
const SURFACES = [...LIGHT, ...MINT, ...DARK];

/** Text colours that never sit on a surface, by name, with why. Every other pair must pass AA. */
const NEVER: Record<string, string[]> = {
  // Only white sits on red, indigo and indigo-2 (LIVE pill, final-phase clock, dark buttons), never on light ones.
  white: [...LIGHT, ...MINT],
  ...Object.fromEntries(TEXT.filter((t) => t !== "white").map((t) => [t, [...DARK]])),
};
const never = (text: string, ...surfaces: string[]) => NEVER[text]!.push(...surfaces);
// Text on mint is indigo (05 §1): the status colours and links never sit on the main action.
for (const text of ["link", "red-text", "green-text", "amber-text", "yellow-text", "disabled-text"])
  never(text, ...MINT);
never("text-3", ...MINT); // 4.06 and 3.27
// Near misses on light surfaces (handoff values; ADR-F06: nothing is recoloured here).
never("link", "indigo-tint", "yellow-strong"); // 4.42, 4.21
never("green-text", "yellow-strong"); // 4.34
never(
  "yellow-text",
  "stage",
  "line-soft",
  "indigo-tint",
  "red-tint",
  "disabled-bg",
  "yellow-strong",
); // 4.01–4.48

/** Colours that aren't text or a text surface: icons, lines, the avatar pairs (own test). */
const NOT_TEXT = [
  "muted",
  "muted-strong", // icons and placeholders that carry meaning: its own test
  "field-line", // field borders: its own test
  "line",
  "line-strong",
  "handle",
  "mint-soft-line", // V3: the soft guest button's line, beside its text (F77)
  // V3 drop page (F90): the bar's sub line on mint and the help card's fill and line, in their own test below; the
  // share circles are the brands' own, behind an aria-hidden glyph with the name written under each.
  "mint-ink",
  "telegram-soft",
  "telegram-ink",
  "telegram",
  "whatsapp",
  "facebook",
  // F101: the clock bar's steps (shapes beside their times), and the example tag's text in its own test below.
  "amber",
  "orange",
  "indigo-ink",
  ...[1, 2, 3, 4].flatMap((n) => [`avatar-${n}`, `avatar-${n}-fg`]),
];

describe("contrast (WCAG AA)", () => {
  it("every colour token is checked here, or named as not text", () => {
    // A colour a later handoff copy adds must land in TEXT, a surface list or NOT_TEXT, so it's never unchecked.
    const known = new Set([...TEXT, ...SURFACES, ...NOT_TEXT]);
    expect([...hex.keys()].filter((name) => !known.has(name))).toEqual([]);
  });

  it("every text token on every surface passes 4.5:1, or is listed as never used together", () => {
    const failing: string[] = [];
    const listedButPasses: string[] = [];
    for (const text of TEXT)
      for (const surface of SURFACES) {
        const value = ratio(text, surface);
        const listed = NEVER[text]?.includes(surface) ?? false;
        if (!listed && value < AA) failing.push(`${text} on ${surface}: ${value.toFixed(2)}`);
        if (listed && value >= AA)
          listedButPasses.push(`${text} on ${surface}: ${value.toFixed(2)}`);
      }
    expect(failing, "a new pair under AA: list it in NEVER or fix the token").toEqual([]);
    // The list stays exact: a pair that passes isn't "never used together".
    expect(listedButPasses, "a listed pair that passes: take it off NEVER").toEqual([]);
  });

  it("the main pairs pass with room: ink on paper, indigo on mint, white on red", () => {
    expect(ratio("text", "paper")).toBeGreaterThan(15);
    expect(ratio("indigo", "mint")).toBeGreaterThan(9);
    expect(ratio("white", "red")).toBeGreaterThanOrEqual(AA);
    expect(ratio("white", "indigo")).toBeGreaterThan(16);
  });

  it("muted is for icons on white and paper (3:1); as placeholder text it's under AA", () => {
    for (const surface of ["white", "paper"])
      expect(ratio("muted", surface), surface).toBeGreaterThanOrEqual(NON_TEXT);
    // Under 3:1 even for an icon on every other light surface and on mint: never muted there (the owner's call,
    // report.md). On disabled-bg it's a disabled icon, which WCAG 1.4.11 exempts.
    const under = SURFACES.filter((surface) => ratio("muted", surface) < NON_TEXT);
    expect(under).toEqual([
      "stage",
      "line-soft",
      "indigo-tint",
      "red-tint",
      "green-tint",
      "amber-tint",
      "disabled-bg",
      "yellow-strong",
      "mint",
      "mint-pressed",
      "red",
    ]);
    // Placeholder text is text (1.4.3): 3.29 on white and 3.05 on paper, under AA. The owner's call before F24's
    // TextField and SearchField (report.md); axe doesn't check placeholders.
    for (const surface of ["white", "paper"])
      expect(ratio("muted", surface), surface).toBeLessThan(AA);
  });

  it("the avatar initials pass AA at the drawn 12–14 px (the owner, 26 Nov 2026: avatar-2 and avatar-4 darkened)", () => {
    for (const n of [1, 2, 3, 4])
      expect(ratio(`avatar-${n}-fg`, `avatar-${n}`), `avatar-${n}`).toBeGreaterThanOrEqual(AA);
  });

  it("the MIX boards' text colours pass AA where they sit (F90): the bar's sub line on mint, the help card's lines", () => {
    expect(ratio("mint-ink", "mint")).toBeGreaterThanOrEqual(AA); // 4.57, at rest (the press is a moment)
    for (const text of ["text", "telegram-ink"])
      expect(ratio(text, "telegram-soft"), text).toBeGreaterThanOrEqual(AA);
  });

  it("the example tag's text passes AA on its fill (F101): indigo-ink on indigo-tint", () => {
    expect(ratio("indigo-ink", "indigo-tint")).toBeGreaterThanOrEqual(AA);
  });

  it("muted-strong carries meaning on white and paper: icons and placeholder text at 4.5:1", () => {
    for (const surface of ["white", "paper"])
      expect(ratio("muted-strong", surface), surface).toBeGreaterThanOrEqual(AA);
  });

  it("field-line, a field's border, is 3:1 on white and paper (WCAG 1.4.11); line isn't", () => {
    for (const surface of ["white", "paper"])
      expect(ratio("field-line", surface), surface).toBeGreaterThanOrEqual(NON_TEXT);
    expect(ratio("line", "white")).toBeLessThan(NON_TEXT);
  });
});

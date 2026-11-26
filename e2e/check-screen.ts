import { mkdir, writeFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Page, TestInfo } from "@playwright/test";
import { screenLogOf } from "./fixtures";
import { MESSAGES, WCAG, type Locale } from "./routes";
import { V1_EXEMPT, type V1Exemption } from "./v1-exempt";

// `checkScreen()` (F20c): the one check at the end of every route-state e2e test, in en and am. It proves what
// Storybook's e2e proved per story, on today's real routes, and what no story could: console health, copy and privacy.
// Then it writes the state's screenshot. docs/v2/plan.md §5.

/** The screen the mini-app is built for (CLAUDE.md rule 10). */
export const SCREEN = { width: 360, height: 800 } as const;

/** Where `pnpm screens` leaves the PNGs (gitignored). */
export const SCREENSHOTS_DIR = "e2e/screenshots";

export interface CheckScreenOptions {
  /** The state's screenshot name without the locale: `home-live` → `e2e/screenshots/home-live-en.png`. */
  name: string;
  locale: Locale;
  /**
   * The signed-in user's own full number, on the only screens that may show it (E1/E2, CLAUDE.md rule 9). Any other
   * full number on the screen still fails.
   */
  ownPhone?: string;
  /** The screenshot: animations stopped where they come to rest (the default), or caught mid-run (D1's confetti). */
  animations?: "disabled" | "allow";
  /** Another folder for the PNG: the self-test writes into its own output, not `e2e/screenshots/`. */
  dir?: string;
}

/** Each rule's name, as it starts every line of a failure. */
export const RULES = {
  viewport: "viewport",
  axe: "axe",
  target: "touch target under 48 × 48",
  wide: "wider than 360",
  scroll: "horizontal scroll",
  amharicSize: "Amharic under 13 px",
  amharicLineHeight: "Amharic line-height under 1.5",
  motionSetup: "Amharic runs with reduced motion",
  motion: "running animation under reduced motion",
  consoleError: "console error",
  pageError: "page error",
  missingMessage: "missing message",
  todo: "visible TODO(am)",
  rawKey: "raw message key",
  phone: "full phone number",
} as const;
type Rule = keyof typeof RULES;

/** What the checks found: one line per problem, by rule. */
type Found = Partial<Record<Rule, string[]>>;

/**
 * A full number, with spaces or hyphens between the digits (never a line break): +251 and nine digits; a mobile
 * number written the local way (09…, 07…, or without the 0); or nine or ten bare digits. None of them counts inside a
 * longer run of letters, digits and hyphens (a fairness hash or seed, a `DR-` code). A mask (•) breaks the digits.
 */
const PHONE =
  /\+251(?:[ \u00a0-]?\d){9}(?![\w-])|(?<![\w-])(?:0?[79](?:[ \u00a0-]?\d){8}|\d{9,10})(?![\w-])/g;

/** A number as its nine national digits, however it is written. */
const national = (written: string) => written.replace(/\D/g, "").replace(/^(251|0)/, "");

/** Every string in a message tree. */
const strings = (node: unknown): string[] =>
  typeof node === "string"
    ? [node]
    : node && typeof node === "object"
      ? Object.values(node).flatMap(strings)
      : [];

/**
 * Numbers the copy itself writes, such as the example in "like 0912 345 678": the copy is reviewed and belongs to no
 * one, so it isn't someone's number on the screen.
 */
const COPY_NUMBERS = [
  ...new Set(
    strings(MESSAGES).flatMap((text) => [...text.matchAll(PHONE)].map((m) => national(m[0]))),
  ),
];

interface PageInput {
  /** The screen's width: not the page's `innerWidth`, which a phone grows (zooming out) to fit what overflows. */
  width: number;
  namespaces: string[];
  exempt: readonly V1Exemption[];
  phone: { source: string; flags: string };
  /** National digits a number on screen may have: the user's own (E1/E2) and the copy's examples. */
  allowedNumbers: string[];
}

/**
 * Everything checked in the page itself, in one pass. Runs in the browser: self-contained, no imports.
 * - "Shown" is the browser's own `checkVisibility()` with a box. Visually hidden text (`sr-only`: a clipped 1 px box)
 *   is read by screen readers, so the copy rules read it, but it isn't seen, so the size and target rules skip it.
 * - Behind an open modal dialog only the dialog counts for touch targets (the page behind it is inert).
 * - "Amharic text" is an element whose own text has Ethiopic letters, as the deleted story check had it: digits (the
 *   clocks) and Latin words inside an Amharic screen aren't held to it.
 * - "Motion" is anything that moves: every CSS or script animation and every transition but a colour fade.
 */
function inspect({ width, namespaces, exempt, phone, allowedNumbers }: PageInput): Found {
  const found: Found = {};
  const add = (rule: Rule, problem: string) => (found[rule] ??= []).push(problem);
  const tag = (el: Element) => el.outerHTML.replace(/\s+/g, " ").slice(0, 100);
  const shown = (el: Element) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && el.checkVisibility({ visibilityProperty: true });
  };
  const visuallyHidden = (el: Element) => {
    for (let up: Element | null = el; up && up !== document.body; up = up.parentElement) {
      const style = getComputedStyle(up);
      const box = up.getBoundingClientRect();
      if (style.clipPath === "inset(50%)" || style.clip === "rect(0px, 0px, 0px, 0px)") return true;
      if (box.width <= 1 && box.height <= 1 && style.overflow === "hidden") return true;
    }
    return false;
  };
  const exempted = (el: Element, rule: V1Exemption["rule"], size?: number, line?: number) =>
    exempt.some(
      (e) =>
        e.rule === rule &&
        el.closest(e.selector) !== null &&
        (e.fontSize === undefined || Math.abs(e.fontSize - (size ?? NaN)) < 0.01) &&
        (e.lineHeight === undefined || Math.abs(e.lineHeight - (line ?? NaN)) < 0.01),
    );
  const all = [...document.body.querySelectorAll("*")].filter(shown);
  const seen = all.filter((el) => !visuallyHidden(el));

  // Touch targets: everything a finger can hit, at least 48 × 48 (CLAUDE.md rule 10). A checkbox or radio counts with
  // its label, which is what the finger hits (the input itself is often visually hidden).
  const TARGETS =
    "button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=switch], [role=tab], [role=radio], [role=checkbox], [role=menuitem], [role=option]";
  const modal = document.querySelector("dialog:modal");
  for (const el of all) {
    if (!el.matches(TARGETS) || el.closest("[inert]") || (modal && !modal.contains(el))) continue;
    const labels = el instanceof HTMLInputElement ? [...(el.labels ?? [])] : [];
    const boxes = [...(visuallyHidden(el) ? [] : [el]), ...labels].map((t) =>
      t.getBoundingClientRect(),
    );
    if (boxes.length === 0) continue; // visually hidden with no label: not a target anyone sees
    const w = Math.max(0, ...boxes.map((b) => b.width));
    const h = Math.max(0, ...boxes.map((b) => b.height));
    if ((w < 47.5 || h < 47.5) && !exempted(el, "target")) add("target", `${tag(el)} is ${w}×${h}`);
  }

  // Width: nothing wider than the screen, and no sideways scroll. Content inside a horizontal scroller may run past
  // the edge; the scroller itself may not.
  const inScroller = (el: Element) => {
    for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
      if (/auto|scroll/.test(getComputedStyle(up).overflowX)) return true;
    }
    return false;
  };
  for (const el of seen) {
    const w = el.getBoundingClientRect().width;
    if (w > width + 0.5 && !inScroller(el)) add("wide", `${tag(el)} is ${w} px`);
  }
  const scrollWidth = document.scrollingElement?.scrollWidth ?? 0;
  if (scrollWidth > width + 0.5) add("scroll", `the page is ${scrollWidth} px wide`);

  // Amharic: at least 13 px, line-height at least 1.5 (CLAUDE.md rule 8), but for V1's pinned exemptions.
  const ethiopic = /[\u1200-\u139f\u2d80-\u2ddf\uab00-\uab2f]/;
  for (const el of seen) {
    const own = [...el.childNodes]
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent ?? "")
      .join("")
      .trim();
    if (!ethiopic.test(own)) continue;
    const style = getComputedStyle(el);
    const size = parseFloat(style.fontSize);
    const line = parseFloat(style.lineHeight); // "normal" is NaN: fails, as it is about 1.2
    const text = own.slice(0, 40);
    if (size < 13) add("amharicSize", `"${text}" is ${size}px`);
    if (!(line >= size * 1.5 - 0.01) && !exempted(el, "amharic-line-height", size, line)) {
      add("amharicLineHeight", `"${text}" is ${size}px/${style.lineHeight}`);
    }
  }

  // Motion: under reduced motion nothing moves, but inside [data-essential-motion] (design-spec §3).
  const colour =
    /^(color|background-color|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?-color|outline-color|text-decoration-color|caret-color|accent-color|fill|stroke)$/;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const animation of document.getAnimations()) {
      if (animation.playState !== "running") continue;
      const target = (animation.effect as KeyframeEffect | null)?.target;
      if (target?.closest("[data-essential-motion]")) continue;
      const property = (animation as CSSTransition).transitionProperty;
      if (property !== undefined && colour.test(property)) continue;
      const name = (animation as CSSAnimation).animationName ?? property ?? "a script animation";
      add("motion", `${name} on ${target ? tag(target) : "the document"}`);
    }
  }

  // Copy and privacy, on what a reader gets (innerText leaves out hidden text and includes an open dialog).
  const text = document.body.innerText;
  for (const line of text.split("\n").filter((l) => l.includes("TODO(am)"))) {
    add("todo", `"${line.trim().slice(0, 60)}"`);
  }
  const key = new RegExp(
    `(?<![\\w.])(?:${namespaces.join("|")})(?:\\.[A-Za-z_][A-Za-z0-9_]*)+(?![\\w.])`,
    "g",
  );
  for (const match of text.matchAll(key)) add("rawKey", `"${match[0]}"`);
  for (const match of text.matchAll(new RegExp(phone.source, phone.flags))) {
    const digits = match[0].replace(/\D/g, "").replace(/^(251|0)/, "");
    if (!allowedNumbers.includes(digits)) add("phone", `"${match[0]}"`);
  }
  return found;
}

/**
 * Fails the test with every rule the screen breaks, one line each, and writes `<dir>/<name>-<locale>.png` when it
 * passes (a failing screen's PNG is attached to the test instead). The page must come from e2e/fixtures.ts's `test`,
 * at 360 × 800, Amharic with reduced motion (`screenUse`).
 */
export async function checkScreen(page: Page, testInfo: TestInfo, options: CheckScreenOptions) {
  const { name, locale, ownPhone, animations = "disabled", dir = SCREENSHOTS_DIR } = options;
  const log = screenLogOf(page);
  // A test set up at another size can't be measured against this one: say only that.
  const viewport = page.viewportSize();
  if (viewport?.width !== SCREEN.width || viewport.height !== SCREEN.height) {
    throw new Error(
      `checkScreen(${name}-${locale}) failed:\n${RULES.viewport}: the page is ${viewport?.width}×${viewport?.height}, not 360×800`,
    );
  }
  await page.evaluate(() => document.fonts.ready);

  const found: Found = await page.evaluate(inspect, {
    width: SCREEN.width,
    namespaces: Object.keys(MESSAGES.en),
    exempt: V1_EXEMPT,
    phone: { source: PHONE.source, flags: PHONE.flags },
    allowedNumbers: [...COPY_NUMBERS, ...(ownPhone ? [national(ownPhone)] : [])],
  });
  const reduced = await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (locale === "am" && !reduced) {
    found.motionSetup = ["the page runs with motion on: test.use(screenUse('am'))"];
  }
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  if (violations.length > 0) {
    found.axe = violations.map(
      (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`,
    );
  }
  if (log.consoleErrors.length > 0) found.consoleError = [...log.consoleErrors];
  if (log.pageErrors.length > 0) found.pageError = [...log.pageErrors];
  if (log.missingMessages.length > 0) found.missingMessage = [...log.missingMessages];

  const lines = (Object.keys(RULES) as Rule[]).flatMap((rule) =>
    // One line per problem: a console error's stack stays on its line.
    (found[rule] ?? []).map((problem) => `${RULES[rule]}: ${problem.replace(/\s*\n\s*/g, " ↵ ")}`),
  );
  const file = `${name}-${locale}.png`;
  const png = await page.screenshot({ animations });
  if (lines.length > 0) {
    await testInfo.attach(file, { body: png, contentType: "image/png" });
    throw new Error(`checkScreen(${name}-${locale}) failed:\n${lines.join("\n")}`);
  }
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}/${file}`, png);
}

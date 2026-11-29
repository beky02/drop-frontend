import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page, TestInfo } from "@playwright/test";
import { defaultConfig } from "../packages/api/src/mocks/areas/config/fixtures";
import { screenLogOf } from "./fixtures";
import { MESSAGES, ROUTES, WCAG, type Locale } from "./routes";
import { V1_EXEMPT, type V1Exemption } from "./v1-exempt";

// `checkScreen()` (F20c): the one check at the end of every route-state e2e test, in en and am. It proves what
// Storybook's e2e proved per story, on today's real routes, and what no story could: console health, copy and privacy.
// Then it writes the state's screenshot. docs/v2/plan.md §5.

/** The screen the mini-app is built for (CLAUDE.md rule 10). */
export const SCREEN = { width: 360, height: 800 } as const;

/** Where `pnpm screens` leaves the PNGs (gitignored): `e2e/screenshots/`, wherever the run started. */
export const screenshotsDir = (testInfo: TestInfo) => join(testInfo.project.testDir, "screenshots");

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
  /** Another folder for the PNG (default `e2e/screenshots/`): the self-test writes into its own test output. */
  dir?: string;
}

/** Each rule's name, as it starts every line of a failure. */
export const RULES = {
  viewport: "viewport",
  lang: "page language",
  axe: "axe",
  bestPractice: "axe best practice",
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
  todo: "TODO(am) in the copy",
  rawKey: "raw message key",
  phone: "full phone number",
} as const;
type Rule = keyof typeof RULES;

/**
 * The owner's axe best-practice rules (26 Nov 2026, F24b): for V2 routes and the shell only — V1 screens are exempt
 * until F36 deletes them.
 */
export const BEST_PRACTICE = [
  "aria-dialog-name",
  "empty-heading",
  "heading-order",
  "landmark-unique",
] as const;

/** A routes.ts row a V2 task builds (F21–F39); a V1 row keeps its V1 task until its V2 task replaces it. */
const V2_TASK = /^F(2[1-9]|3\d)/;

/** Whether a page's URL is a V2 route (its path, the export's trailing slash aside). */
export function isV2Route(url: string): boolean {
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return false;
  }
  const route = path === "/" ? path : path.replace(/\/+$/, "");
  return ROUTES.some((row) => row.path === route && V2_TASK.test(row.task));
}

/** What the checks found: one line per problem, by rule. */
type Found = Partial<Record<Rule, string[]>>;

/**
 * A full number, with spaces or hyphens between the digits (never a line break): +251 (or 251, as telebirr writes it)
 * and nine digits; a mobile
 * number written the local way (09…, 07…, or without the 0); or nine or ten bare digits. None of them counts inside a
 * longer run of letters, digits and hyphens (a fairness hash or seed, a `DR-` code). A mask (•) breaks the digits.
 */
const PHONE =
  /(?<![\w-])\+?251(?:[ \u00a0-]?\d){9}(?![\w-])|(?<![\w-])(?:0?[79](?:[ \u00a0-]?\d){8}|\d{9,10})(?![\w-])/g;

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

/**
 * DROP's own lines from `/config` `support` (the mock's): the support phone and the number the call desk calls from
 * (H5 "Calls come from", the forfeited claim's help line; F32b). A company line, never a person's number.
 */
const SUPPORT_NUMBERS = [defaultConfig().support.phone, defaultConfig().support.callsFrom].map(
  (written) => {
    const digits = national(written);
    // A mobile number (9… or 7…) could be a person's: the check refuses to allow it (review SEC1).
    if (/^[79]/.test(digits))
      throw new Error(`a support line that looks like a mobile number: ${written}`);
    return digits;
  },
);

interface PageInput {
  locale: Locale;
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
 * - The copy rules read what a reader gets: the rendered text (`innerText`) and the names a screen reader announces
 *   (`aria-label`, `aria-description`, `alt`, `title`, `placeholder`, a button input's value), outside `aria-hidden`.
 * - Behind the top open modal dialog nothing counts for touch targets (the page behind it, and a lower modal, are inert).
 * - A horizontal scroller is one meant to scroll sideways: `overflow-x-auto`/`-scroll` in its classes, `overflow-x` set
 *   on its own (inline), or `[data-scroll-x]`. A vertical scroller doesn't count, though CSS computes its `overflow-x`
 *   to `auto` as well (a Sheet, the live room's body).
 * - "Amharic text" is an element whose own text has Ethiopic letters, as the deleted story check had it: digits (the
 *   clocks) and Latin words inside an Amharic screen aren't held to it.
 * - "Motion" is anything that moves: every CSS or script animation and every transition but a colour fade, running
 *   when the check runs. An infinite one is always caught; a finite one only while it still runs (so a transition a
 *   tap just started may or may not be). rAF loops, SMIL and video aren't seen (F20c follow-up).
 */
function inspect({ locale, width, namespaces, exempt, phone, allowedNumbers }: PageInput): Found {
  const found: Found = {};
  const add = (rule: Rule, problem: string) => (found[rule] ??= []).push(problem);
  const tag = (el: Element) => el.outerHTML.replace(/\s+/g, " ").slice(0, 100);
  const shown = (el: Element) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && el.checkVisibility({ visibilityProperty: true });
  };
  const hidden = new Map<Element, boolean>();
  const visuallyHidden = (el: Element | null): boolean => {
    if (!el || el === document.body) return false;
    let known = hidden.get(el);
    if (known === undefined) {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      known =
        style.clipPath === "inset(50%)" ||
        style.clip === "rect(0px, 0px, 0px, 0px)" ||
        (box.width <= 1 && box.height <= 1 && style.overflow === "hidden") ||
        visuallyHidden(el.parentElement);
      hidden.set(el, known);
    }
    return known;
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

  // The page's language is the test's: an Amharic test on an English page would pass every Amharic rule.
  const lang = document.documentElement.lang;
  if (lang !== locale) add("lang", `<html lang="${lang}">, not ${locale}`);

  // Touch targets: everything a finger can hit, at least 48 × 48 (CLAUDE.md rule 10), in one box: the control's own,
  // or its label's for a form control (what the finger hits; the input itself is often visually hidden). The hit area
  // is the element's own box: a pseudo-element's isn't measured (F20c follow-up for F24's 40 px bell).
  const TARGETS =
    "button, a[href], input:not([type=hidden]), select, textarea, summary, [tabindex='0'], [role=button], [role=link], [role=switch], [role=tab], [role=radio], [role=checkbox], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], [role=slider], [role=spinbutton], [role=combobox], [role=treeitem]";
  // The top modal: the one its own centre hits (a lower modal sits under the top one's backdrop).
  const modals = [...document.querySelectorAll("dialog:modal")];
  const top =
    modals.find((dialog) => {
      const box = dialog.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return hit !== null && dialog.contains(hit);
    }) ?? modals.at(-1);
  for (const el of all) {
    if (!el.matches(TARGETS) || el.closest("[inert]") || (top && !top.contains(el))) continue;
    const control =
      el instanceof HTMLInputElement ||
      el instanceof HTMLSelectElement ||
      el instanceof HTMLTextAreaElement;
    const labels = control ? [...(el.labels ?? [])] : [];
    const boxes = [...(visuallyHidden(el) ? [] : [el]), ...labels].map((t) =>
      t.getBoundingClientRect(),
    );
    if (boxes.length === 0) continue; // visually hidden with no label: not a target anyone sees
    if (boxes.some((b) => b.width >= 47.5 && b.height >= 47.5) || exempted(el, "target")) continue;
    const sizes = boxes.map((b) => `${b.width}×${b.height}`).join(" / ");
    add("target", `${tag(el)} is ${sizes}`);
  }

  // Width: nothing wider than the screen, and no sideways scroll. Content inside a horizontal scroller may run past
  // the edge; the scroller itself may not.
  const sideways = /^(auto|scroll)$/;
  const scrollsSideways = (el: Element) =>
    el.hasAttribute("data-scroll-x") ||
    [...el.classList].some((name) => /(^|:)overflow-x-(auto|scroll)$/.test(name)) ||
    (el instanceof HTMLElement &&
      sideways.test(el.style.overflowX) &&
      !sideways.test(el.style.overflowY));
  const inScroller = (el: Element) => {
    for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
      if (scrollsSideways(up)) return true;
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

  // Motion: under reduced motion nothing moves (design-spec §3), but inside [data-essential-motion] (docs/v2/plan.md §5).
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

  // Copy and privacy, on what a reader gets: the rendered text (innerText leaves out hidden text and includes an open
  // dialog) and the names a screen reader announces.
  const NAMES = ["aria-label", "aria-description", "alt", "title", "placeholder"];
  const announced = all
    .filter((el) => !el.closest('[aria-hidden="true"], [inert]'))
    .flatMap((el) => [
      ...NAMES.map((name) => el.getAttribute(name) ?? ""),
      el instanceof HTMLInputElement && /^(submit|button|reset)$/.test(el.type) ? el.value : "",
    ])
    .filter((value) => value.trim() !== "");
  const text = [document.body.innerText, ...announced].join("\n");
  for (const line of text.split("\n").filter((l) => l.includes("TODO(am)"))) {
    add("todo", `"${line.trim().slice(0, 60)}"`);
  }
  const key = new RegExp(
    `(?<![\\w.])(?:${namespaces.join("|")})(?:\\.[A-Za-z_][A-Za-z0-9_]*)+(?!\\w|\\.[A-Za-z_])`,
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
  const {
    name,
    locale,
    ownPhone,
    animations = "disabled",
    dir = screenshotsDir(testInfo),
  } = options;
  const log = screenLogOf(page);
  // A test set up at another size can't be measured against this one: say only that.
  const viewport = page.viewportSize();
  if (viewport?.width !== SCREEN.width || viewport.height !== SCREEN.height) {
    throw new Error(
      `checkScreen(${name}-${locale}) failed:\n${RULES.viewport}: the page is ${viewport?.width}×${viewport?.height}, not 360×800`,
    );
  }
  await page.evaluate(() => document.fonts.ready);
  // A2/A3 (F33): the number the user typed for their own login, from the app's login state (the tab store), is theirs
  // to see there (CLAUDE.md rule 9); anywhere else, and any other number, still fails.
  const loginPhone = /\/login\//.test(new URL(page.url()).pathname)
    ? await page.evaluate(() => {
        try {
          return (
            JSON.parse(window.sessionStorage.getItem("drop.login") ?? "null") as {
              phone?: string;
            } | null
          )?.phone;
        } catch {
          return undefined;
        }
      })
    : undefined;

  const found: Found = await page.evaluate(inspect, {
    locale,
    width: SCREEN.width,
    namespaces: Object.keys(MESSAGES.en),
    exempt: V1_EXEMPT,
    phone: { source: PHONE.source, flags: PHONE.flags },
    allowedNumbers: [
      ...COPY_NUMBERS,
      ...SUPPORT_NUMBERS,
      ...(ownPhone ? [national(ownPhone)] : []),
      ...(loginPhone ? [national(loginPhone)] : []),
    ],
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
  // The best-practice pass: the whole page on a V2 route; elsewhere only the shell's own chrome (`[data-shell]`, the
  // AppHeader and the BottomNav F24b puts on V1 Home), never V1 content.
  const v2 = isV2Route(page.url());
  if (v2 || (await page.locator("[data-shell]").count()) > 0) {
    const pass = new AxeBuilder({ page }).withRules([...BEST_PRACTICE]);
    if (!v2) pass.include("[data-shell]");
    const { violations: bestPractice } = await pass.analyze();
    if (bestPractice.length > 0) {
      found.bestPractice = bestPractice.map(
        (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`,
      );
    }
  }
  const png = await page.screenshot({ animations });
  // The log last, so what the page logged while the checks and the screenshot ran counts too.
  if (log.consoleErrors.length > 0) found.consoleError = [...log.consoleErrors];
  if (log.pageErrors.length > 0) found.pageError = [...log.pageErrors];
  if (log.missingMessages.length > 0) found.missingMessage = [...log.missingMessages];

  const lines = (Object.keys(RULES) as Rule[]).flatMap((rule) =>
    // One line per problem: a console error's stack stays on its line.
    (found[rule] ?? []).map((problem) => `${RULES[rule]}: ${problem.replace(/\s*\n\s*/g, " ↵ ")}`),
  );
  const file = `${name}-${locale}.png`;
  if (lines.length > 0) {
    await testInfo.attach(file, { body: png, contentType: "image/png" });
    throw new Error(`checkScreen(${name}-${locale}) failed:\n${lines.join("\n")}`);
  }
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}/${file}`, png);
}

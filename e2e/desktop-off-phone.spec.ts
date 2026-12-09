import { devices, type Browser, type BrowserContext, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { bridgeIs } from "./auth";
import { codeOf } from "./codes";
import { expect, test } from "./fixtures";

// F102 AC3: a phone downloads no desktop-only code. At 360 × 800 each desktop page, and a page without a desktop layout
// (Me), fetches no script chunk of a desktop part and no stylesheet holding desktop CSS it doesn't need:
// - The desktop parts are what a 1440 px window loads beyond the first load: the shell's top bar and footer (one chunk),
//   and each page's desktop layout. Each is found by the mark only its own code carries.
// - Desktop CSS is found by the class names the scripts map (the CSS modules' `.v({…})` maps): the desktop parts' maps,
//   and the maps of the scripts that draw F98's skeletons. A map the phone's own scripts carry is that page's first-load
//   CSS (its own skeleton, which F98's first paint needs) and is allowed. So another page's skeleton or a desktop part's
//   stylesheet merged into a file every route loads (all of them before F102) fails this as surely as a fetched chunk.

/** A laptop's browser: no touch, a mouse, the window at 1440 × 900 (Desktop Chrome's agent; the project's browser). */
const WIDE = { width: 1440, height: 900 };
const DESKTOP = {
  userAgent: devices["Desktop Chrome"].userAgent,
  viewport: WIDE,
  screen: WIDE,
  deviceScaleFactor: 1,
  isMobile: false,
  hasTouch: false,
} as const;

/** The JSX marks only the desktop parts' code carries (each is an attribute of one desktop part's root). */
const MARKS = [
  "data-desktop-bar",
  "data-desktop-footer",
  "data-desktop-home",
  "data-desktop-drops",
  "data-desktop-detail",
  "data-desktop-winners",
  "data-desktop-info",
] as const;

const LGTV = codeOf(FIXTURE_IDS.lgTv);

/** Each desktop page, as a guest or the mock user, and the mark its desktop part shows at 1440 px. */
const DESKTOP_PAGES = [
  { path: "/", guest: true, mark: "data-desktop-home" },
  { path: "/", guest: false, mark: "data-desktop-home" },
  { path: "/drops/", guest: false, mark: "data-desktop-drops" },
  { path: `/drop/?code=${LGTV}`, guest: false, mark: "data-desktop-detail" },
  { path: "/winners/", guest: false, mark: "data-desktop-winners" },
  { path: "/how-it-works/", guest: false, mark: "data-desktop-info" },
  { path: "/fairness/", guest: false, mark: "data-desktop-info" },
  { path: "/help/", guest: false, mark: "data-desktop-info" },
] as const;

/** The pages a phone opens here: every desktop page, and Me (no desktop layout: the shell's first load alone). */
const PHONE_PAGES = [...DESKTOP_PAGES, { path: "/me/", guest: false, mark: null }] as const;

type Fetched = { url: string; body: string };

/**
 * Every chunk (script or stylesheet) the context fetches, with its body. On the context, not the page: a chunk asked for
 * once MSW's service worker controls the page is fetched by the worker, which only a context route sees.
 */
async function recordChunks(context: BrowserContext): Promise<Fetched[]> {
  const fetched: Fetched[] = [];
  await context.route(/\/_next\/static\/chunks\/.+\.(js|css)(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    fetched.push({ url: new URL(route.request().url()).pathname, body });
    await route.fulfill({ response, body });
  });
  return fetched;
}

/** The CSS-module class names a script maps: `.v({band:"J8XkVW_band",…})` → `J8XkVW_band`. */
function mappedClasses(body: string): string[] {
  const names: string[] = [];
  for (const map of body.matchAll(/\.v\(\{([^}]*)\}\)/g)) {
    for (const name of map[1]!.matchAll(/:"(_?[A-Za-z0-9-]{6}_[A-Za-z]\w*)"/g))
      names.push(name[1]!);
  }
  return names;
}

/** F98's skeletons' mark: in the first load of the page that draws one (its CSS is allowed there, nowhere else). */
const SKELETON = "data-desktop-skeleton";

const isScript = (f: Fetched) => f.url.endsWith(".js");
const isStylesheet = (f: Fetched) => f.url.endsWith(".css");
const carriesMark = (f: Fetched) => MARKS.some((mark) => f.body.includes(`"${mark}"`));

/**
 * Opens each desktop page at 1440 px until its desktop part and the top bar show: the desktop parts' scripts, and every
 * desktop class name (the parts' maps and the skeleton-drawing scripts').
 */
async function desktopParts(browser: Browser, baseURL: string) {
  const scripts = new Map<string, string>();
  const classes = new Set<string>();
  for (const { path, guest, mark } of DESKTOP_PAGES) {
    const context = await browser.newContext({ ...DESKTOP, baseURL });
    const fetched = await recordChunks(context);
    const page = await context.newPage();
    if (guest) await bridgeIs(page, "outside");
    await page.goto(path);
    await expect(page.locator(`[${mark}]`).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("header[data-desktop-bar]")).toBeVisible();
    await expect(page.locator("[data-desktop-footer]")).toBeVisible();
    for (const f of fetched.filter(isScript)) {
      if (carriesMark(f)) scripts.set(f.url, f.body);
      if (carriesMark(f) || f.body.includes(`"${SKELETON}"`)) {
        for (const name of mappedClasses(f.body)) classes.add(name);
      }
    }
    await context.close();
  }
  return { scripts, classes };
}

/** What a phone fetches for `path`, once the page is up and the network is quiet (a lazy chunk would have gone out). */
async function phoneLoad(page: Page, path: string, guest: boolean): Promise<Fetched[]> {
  const fetched = await recordChunks(page.context());
  if (guest) await bridgeIs(page, "outside");
  await page.goto(path);
  await expect(page.locator("main").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  // The desktop chunks would be asked for right after hydration: give the page a moment past the quiet network.
  await page.waitForTimeout(1_000);
  return fetched;
}

let desktopScripts: Map<string, string>;
let desktopClasses: Set<string>;

test.beforeAll(async ({ browser }, testInfo) => {
  testInfo.setTimeout(120_000);
  const found = await desktopParts(browser, String(testInfo.project.use.baseURL));
  desktopScripts = found.scripts;
  desktopClasses = found.classes;
});

test("1440 px: each desktop part is its own chunk, found by its mark (the check below isn't empty)", () => {
  const bodies = [...desktopScripts.values()];
  for (const mark of MARKS) {
    expect(
      bodies.some((body) => body.includes(`"${mark}"`)),
      `a chunk carries ${mark}`,
    ).toBe(true);
  }
  const parts = new Set(bodies.flatMap(mappedClasses));
  expect(parts.size).toBeGreaterThan(20);
  // The skeletons' classes come on top of the desktop parts' own.
  expect(desktopClasses.size).toBeGreaterThan(parts.size);
});

for (const { path, guest } of PHONE_PAGES) {
  test(`360 px: ${path}${guest ? " (guest)" : ""} fetches no desktop chunk and no desktop CSS`, async ({
    page,
  }) => {
    const fetched = await phoneLoad(page, path, guest);
    const scripts = fetched.filter(isScript);
    const stylesheets = fetched.filter(isStylesheet);
    expect(scripts.length).toBeGreaterThan(0);
    expect(stylesheets.length).toBeGreaterThan(0);
    // No script of a desktop part.
    expect(scripts.filter(carriesMark).map((f) => f.url)).toEqual([]);
    expect(scripts.filter((f) => desktopScripts.has(f.url)).map((f) => f.url)).toEqual([]);
    // No stylesheet with desktop CSS this page doesn't draw, merged or not. A class map the phone's own scripts carry
    // is this page's first-load CSS (its F98 skeleton), not another page's or a desktop part's.
    const phoneMaps = new Set(scripts.flatMap((f) => mappedClasses(f.body)));
    const leaked = [...desktopClasses]
      .filter((name) => !phoneMaps.has(name))
      .filter((name) => stylesheets.some((f) => f.body.includes(`.${name}`)));
    expect(leaked).toEqual([]);
  });
}

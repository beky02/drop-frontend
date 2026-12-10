import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  devices,
  type Browser,
  type BrowserContext,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { DESKTOP_PAGES } from "../apps/miniapp/src/shell/desktop-pages";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { bridgeIs } from "./auth";
import { codeOf } from "./codes";
import { expect, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { AT, LEADING_YOU, LIVE_DROP } from "./live-room";
import { openWait } from "./wait-room";

// F102 AC3: a phone downloads no desktop-only code. At 360 × 800 each desktop page, and a page without a desktop layout
// (Me), fetches no script chunk of a desktop part and no stylesheet holding desktop CSS it doesn't need:
// - The desktop parts are what a 1440 px window loads beyond the first load: the shell's top bar and footer (one chunk),
//   and each page's desktop layout. Each is found by the mark only its own code carries.
// - Desktop CSS is found by the class names the scripts map (the CSS modules' `.v({…})` maps): the desktop parts' maps,
//   and the maps of the scripts that draw F98's skeletons. A map the phone's own scripts carry is that page's first-load
//   CSS (its own skeleton, which F98's first paint needs) and is allowed. So another page's skeleton or a desktop part's
//   stylesheet merged into a file every route loads (all of them before F102) fails this as surely as a fetched chunk.
// The marks and the desktop pages come from the app's code, so a new desktop page fails here until it's opened below.

// One worker for the file: the 1440 px collection runs once, and every test checks against it.
test.describe.configure({ mode: "default" });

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

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Every `data-desktop-*` attribute the mini-app's code (not its tests) writes. */
function marksInSource(): Set<string> {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return walk(path);
      return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
    });
  const marks = new Set<string>();
  for (const file of walk(join(ROOT, "apps/miniapp/src"))) {
    for (const found of readFileSync(file, "utf8").matchAll(/data-desktop-[a-z-]+/g))
      marks.add(found[0]);
  }
  return marks;
}

/** F98's skeletons' mark: in the first load of the page that draws one (its CSS is allowed there, nowhere else). */
const SKELETON = "data-desktop-skeleton";

/**
 * The JSX marks only the desktop parts' code carries, each an attribute of one desktop part's root: every
 * `data-desktop-*` in the app but the skeletons'. A new desktop part's mark joins on its own, and the check below fails
 * until a page opened at 1440 px loads it.
 */
const MARKS = [...marksInSource()].filter((mark) => mark !== SKELETON);

const LGTV = codeOf(FIXTURE_IDS.lgTv);
/** A finished drop's Winner page (F103). */
const LOST = codeOf(FIXTURE_IDS.lost);

/** A won drop's result (F107). */
const WON = codeOf(FIXTURE_IDS.won);

/**
 * A desktop page opened here. `live`: it needs its socket (the fake live server's room) to draw its layout (F106).
 * `wait`: the waiting room, which needs the user joined in the TV and its socket's scheduled room (`openWait` sets both
 * and opens it, F107).
 */
type Visit = { path: string; guest: boolean; mark: string; live?: boolean; wait?: boolean };

/** Each desktop page, as a guest or the mock user, and the mark its desktop part shows at 1440 px. */
const DESKTOP_VISITS: readonly Visit[] = [
  { path: "/", guest: true, mark: "data-desktop-home" },
  { path: "/", guest: false, mark: "data-desktop-home" },
  { path: "/drops/", guest: false, mark: "data-desktop-drops" },
  { path: `/drop/?code=${LGTV}`, guest: false, mark: "data-desktop-detail" },
  { path: "/winners/", guest: false, mark: "data-desktop-winners" },
  { path: `/winner/?code=${LOST}`, guest: false, mark: "data-desktop-winner" },
  { path: "/me/drops/", guest: false, mark: "data-desktop-my-drops" },
  { path: "/me/", guest: false, mark: "data-desktop-me" },
  { path: "/how-it-works/", guest: false, mark: "data-desktop-info" },
  { path: "/fairness/", guest: false, mark: "data-desktop-info" },
  { path: "/help/", guest: false, mark: "data-desktop-info" },
  { path: "/me/wallet/", guest: false, mark: "data-desktop-wallet" },
  { path: "/me/transactions/", guest: false, mark: "data-desktop-wallet" },
  // F106: the live room, the user leading (the fake live server answers its `sub`).
  {
    path: `/drop/live/?code=${codeOf(LIVE_DROP)}`,
    guest: false,
    mark: "data-desktop-room",
    live: true,
  },
  // F107: the waiting room (joined, before the start) and a result (won).
  { path: `/drop/wait/?code=${LGTV}`, guest: false, mark: "data-desktop-wait", wait: true },
  { path: `/drop/result/?code=${WON}`, guest: false, mark: "data-desktop-result" },
  // F109: the three claim pages. The mock user's won drop has an UNCLAIMED claim, so called and status land on /claim.
  { path: `/claim/?code=${WON}`, guest: false, mark: "data-desktop-claim" },
  { path: `/claim/called/?code=${WON}`, guest: false, mark: "data-desktop-claim" },
  { path: `/claim/status/?code=${WON}`, guest: false, mark: "data-desktop-claim" },
  // F107b: You're in hands over to the drop page's pop-up at 1440 px (the drop page's desktop part); the phone page at 360.
  { path: `/drop/joined/?code=${LGTV}`, guest: false, mark: "data-desktop-detail" },
  // F110: the four practice pages (the lessons, the free round, Done).
  { path: "/practice/", guest: true, mark: "data-desktop-practice" },
  { path: "/practice/quiz/", guest: true, mark: "data-desktop-practice" },
  { path: "/practice/live/", guest: false, mark: "data-desktop-practice" },
  { path: "/practice/done/", guest: true, mark: "data-desktop-practice" },
  // F111: Terms and Privacy, open to anyone.
  { path: "/legal/terms/", guest: true, mark: "data-desktop-legal" },
  { path: "/legal/privacy/", guest: false, mark: "data-desktop-legal" },
];

/** The live room's socket in `scope`: every `sub` of the drop gets a leading user's room (no demo panel). */
async function liveRoomUp(page: Page, scope: string) {
  await page.addInitScript(() => window.sessionStorage.setItem("drop.mocks.demo", "off"));
  await useLiveScope(page, scope);
  const live = fakeLive(page.context().request, scope);
  await live.reset();
  const story = liveStory({ dropId: LIVE_DROP, startedAtMs: Date.now() - AT * 1000 });
  await live.reply(LIVE_DROP, [story.snapshot(3412, AT), story.you(3412, AT, LEADING_YOU)]);
}

/**
 * Opens `visit`: the live room once its socket's room is set in `liveScope`, the waiting room its own way (`openWait`),
 * any other page by its path.
 */
async function open(
  page: Page,
  { path, live, wait }: Visit,
  testInfo: TestInfo,
  liveScope: string,
) {
  if (live) await liveRoomUp(page, liveScope);
  if (wait) await openWait(page, page.context().request, testInfo, "en");
  else await page.goto(path);
}

/** The pages a phone opens here: every desktop page (Me among them since F104). */
const PHONE_PAGES = DESKTOP_VISITS;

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

/** A path as `DESKTOP_PAGES` keys it: no query, no trailing slash (as the shell's `keyOf`). */
const keyOf = (path: string) => {
  const bare = path.split("?")[0]!;
  return bare === "/" ? bare : bare.replace(/\/+$/, "");
};

const isScript = (f: Fetched) => f.url.endsWith(".js");
const isStylesheet = (f: Fetched) => f.url.endsWith(".css");
const carriesMark = (f: Fetched) => MARKS.some((mark) => f.body.includes(`"${mark}"`));

/**
 * Opens each desktop page at 1440 px until its desktop part and the top bar show: the desktop parts' scripts, and every
 * desktop class name (the parts' maps and the skeleton-drawing scripts').
 */
async function desktopParts(browser: Browser, baseURL: string, testInfo: TestInfo) {
  const scripts = new Map<string, string>();
  const classes = new Set<string>();
  for (const visit of DESKTOP_VISITS) {
    const { guest, mark } = visit;
    const context = await browser.newContext({ ...DESKTOP, baseURL });
    try {
      const fetched = await recordChunks(context);
      const page = await context.newPage();
      if (guest) await bridgeIs(page, "outside");
      await open(page, visit, testInfo, `${scopeFor(testInfo).slice(0, 58)}-desk`);
      await expect(page.locator(`[${mark}]`).first()).toBeVisible({ timeout: 15_000 });
      await expect(page.locator("header[data-desktop-bar]")).toBeVisible();
      await expect(page.locator("[data-desktop-footer]")).toBeVisible();
      for (const f of fetched.filter(isScript)) {
        if (carriesMark(f)) scripts.set(f.url, f.body);
        if (carriesMark(f) || f.body.includes(`"${SKELETON}"`)) {
          for (const name of mappedClasses(f.body)) classes.add(name);
        }
      }
    } finally {
      await context.close();
    }
  }
  return { scripts, classes };
}

/** What a phone fetches for `path`, once the page is up and the network is quiet (a lazy chunk would have gone out). */
async function phoneLoad(page: Page, visit: Visit, testInfo: TestInfo): Promise<Fetched[]> {
  const fetched = await recordChunks(page.context());
  if (visit.guest) await bridgeIs(page, "outside");
  await open(page, visit, testInfo, scopeFor(testInfo));
  await expect(page.locator("main").first()).toBeVisible();
  // The live room switches layouts only once its socket has answered: wait for the phone room itself (review Q3).
  if (visit.live) await expect(page.locator("button[data-state]")).toBeVisible({ timeout: 15_000 });
  // `main` is in the exported HTML, so it only says the page is there. The chrome is decided at hydration, once the
  // page's scripts have run, and a desktop chunk would be asked for right then. A check that something is never
  // fetched has no element to wait for: the quiet network and one more second leave room for that moment.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1_000);
  return fetched;
}

let desktopScripts: Map<string, string>;
let desktopClasses: Set<string>;

test.beforeAll(async ({ browser }, testInfo) => {
  testInfo.setTimeout(120_000);
  const found = await desktopParts(browser, String(testInfo.project.use.baseURL), testInfo);
  desktopScripts = found.scripts;
  desktopClasses = found.classes;
  // The checks below can't pass empty (here, so every test fails, a filtered run too): each desktop part is its own
  // chunk, found by its mark; the parts map their classes; the skeletons' classes come on top of the parts' own.
  const bodies = [...desktopScripts.values()];
  for (const mark of MARKS) {
    expect(
      bodies.some((body) => body.includes(`"${mark}"`)),
      `a chunk loaded at 1440 px carries ${mark}`,
    ).toBe(true);
  }
  const parts = new Set(bodies.flatMap(mappedClasses));
  expect(parts.size).toBeGreaterThan(20);
  expect(desktopClasses.size).toBeGreaterThan(parts.size);
});

test("every desktop page is opened here, at 1440 px and at 360 px", () => {
  const opened = new Set(DESKTOP_VISITS.map(({ path }) => keyOf(path)));
  expect(Object.keys(DESKTOP_PAGES).filter((page) => !opened.has(page))).toEqual([]);
});

for (const visit of PHONE_PAGES) {
  const { path, guest } = visit;
  test(`360 px: ${path}${guest ? " (guest)" : ""} fetches no desktop chunk and no desktop CSS`, async ({
    page,
  }, testInfo) => {
    const fetched = await phoneLoad(page, visit, testInfo);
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

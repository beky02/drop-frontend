import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { render } from "../deploy/nginx/render.mjs";
import { headersFor, vercelConfig } from "../deploy/vercel/render-vercel.mjs";
import { MOCK_BASE_URL } from "../packages/api/src/constants";
import { defaultConfig } from "../packages/api/src/mocks/areas/config/fixtures";
import { resolveRequest } from "../scripts/serve-static.mjs";
import {
  ROUTES,
  expectSignInSheet,
  isOldSignInPage,
  isProtectedPath,
  titleFor,
  urlFor,
} from "./routes";
import { SESSION_STORAGE_KEY } from "../apps/miniapp/src/lib/session-keys";

// The build that ships gets a browser run too: `pnpm verify` serves the live build to this project before it
// builds mock for the rest of the e2e. Every route boots with no console error, no service worker, no mock
// controls, no mock bridge, no session and no request to the mock API or to /auth and /me.

test.describe("live build", () => {
  for (const route of ROUTES) {
    test(`${route.path} boots without the mocks`, async ({ page }) => {
      const errors: string[] = [];
      const mockRequests: string[] = [];
      const apiRequests: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      page.context().on("request", (request) => {
        if (request.url().startsWith(new URL(MOCK_BASE_URL).origin))
          mockRequests.push(request.url());
        // The live build's API (NEXT_PUBLIC_API_BASE_URL, default localhost:8000): no session, no /auth or /me.
        if (/\/v1\/(auth|me)\b/.test(request.url())) apiRequests.push(request.url());
      });

      // No drop-backend runs here. Home reads the public lists outside telebirr (F04a), so answer GET /drops as an
      // empty backend would; any other API request still fails to connect and fails the console check below.
      await page.route(/\/v1\/drops\?/, (api) =>
        api.request().method() === "GET"
          ? api.fulfill({
              json: { items: [], nextCursor: null },
              headers: { "Access-Control-Allow-Origin": "*" },
            })
          : api.fallback(),
      );
      // Home's Recent winners reads the public `GET /winners` since 0.13.10 served it (B23a; the live gate no longer
      // holds it back): answered as an empty backend would.
      await page.route(/\/v1\/winners(\?|$)/, (api) =>
        api.fulfill({
          json: { items: [], nextCursor: null },
          headers: { "Access-Control-Allow-Origin": "*" },
        }),
      );
      // ConfigGate reads the public `/config` at boot (F25): answered as a phase-1 backend would.
      await page.route(/\/v1\/config$/, (api) =>
        api.fulfill({ json: defaultConfig(), headers: { "Access-Control-Allow-Origin": "*" } }),
      );
      // Home's vote reads the public `GET /polls/current` (0.13.43, F81): answered as a backend with no poll open.
      await page.route(/\/v1\/polls\/current$/, (api) =>
        api.fulfill({ json: { poll: null }, headers: { "Access-Control-Allow-Origin": "*" } }),
      );
      await page.goto(urlFor(route));
      // A live build starts signed out (phase 1, F33): a protected route and an old sign-in page open the sign-in sheet
      // over Home (F79; a protected route's way back in its next); every public route draws itself.
      if (isProtectedPath(route.path) || isOldSignInPage(route)) {
        await expectSignInSheet(page, "en");
        if (isProtectedPath(route.path)) await expect(page).toHaveURL(/&next=%2F/);
      } else
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, "en"));
      // (Phase 1's `/me/limits` → Me redirect, F34b, sits behind the gate: a signed-out visitor meets A1 first.)
      await page.waitForLoadState("networkidle");

      expect(await page.evaluate(() => "__dropMocks" in window)).toBe(false);
      // Outside telebirr (no bridge) a live build signs nobody in, and never falls back to the mock (F02b).
      expect(await page.evaluate(() => "__dropTelebirr" in window)).toBe(false);
      // The app's own key (F74, F12i review Q1): a renamed key can't pass this vacuously.
      expect(
        await page.evaluate((key) => window.sessionStorage.getItem(key), SESSION_STORAGE_KEY),
      ).toBeNull();
      expect(apiRequests).toEqual([]);
      const registrations = await page.evaluate(
        async () => (await navigator.serviceWorker.getRegistrations()).length,
      );
      expect(registrations).toBe(0);
      expect((await page.request.get("/mockServiceWorker.js")).status()).toBe(404);
      expect(mockRequests).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
});

// F39 AC 2 (F36 SEC1): the deploy's CSP on the build it ships. The conf is rendered for this very `out/` (its per-page
// script hashes; deploy/nginx/render.mjs) with this build's API as the origin, and every route's page is served with the
// header nginx would send for the file it serves. The browser then reports anything the CSP blocks on a signed-out
// first load: the page's inline and chunk scripts, its styles and font, and the public API reads (a CSP too tight is a
// blank app in production). Product images, the live socket and the sheets aren't loaded here (no backend).
const OUT = resolve("apps/miniapp/out");
const API = new URL(process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/v1").origin;

/** Every page of an export. */
function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return htmlFiles(path);
    return name.endsWith(".html") ? [path] : [];
  });
}

/** This build's API as all four origins (no backend here): what both deploys are rendered with. */
const DEPLOY_ENV = {
  DROP_API_ORIGIN: API,
  DROP_WS_ORIGIN: API.replace(/^http/, "ws"),
  DROP_IMAGE_ORIGINS: API,
  DROP_FRAME_ANCESTORS: "'none'",
};

/** The rendered conf's CSP for each file nginx serves: the server's header with that page's map value. */
function deployCsp() {
  const conf = render({ outDir: OUT, env: DEPLOY_ENV });
  const header = /add_header Content-Security-Policy "([^"]+)" always;/.exec(conf)![1]!;
  const map = conf.slice(conf.indexOf("map $uri $drop_script_hashes {"), conf.indexOf("server {"));
  const pages = new Map(
    [...map.matchAll(/^\s*"([^"]+)" "([^"]*)";$/gm)].map((m) => [m[1]!, m[2]!]),
  );
  return (uri: string) => header.replace("$drop_script_hashes", pages.get(uri) ?? "");
}

/** Serves each same-origin page with the CSP for the file nginx's try_files picks (`$uri` after it). */
const underDeployCsp = (
  page: Page,
  cspFor: (uri: string) => string,
  rewrite?: (html: string) => string,
) =>
  underCsp(
    page,
    (pathname) => {
      const file = resolveRequest(OUT, pathname) ?? `${OUT}${sep}404.html`;
      return cspFor(`/${relative(OUT, file).split(sep).join("/")}`);
    },
    rewrite,
  );

/** Serves each same-origin page with the CSP a deploy gives its request path, and collects the violations. */
async function underCsp(
  page: Page,
  cspAt: (pathname: string) => string,
  /** The page's HTML as served, changed (a negative control's injected attribute). */
  rewrite?: (html: string) => string,
) {
  await page.route(
    (url) => url.origin === new URL(test.info().project.use.baseURL!).origin,
    async (route) => {
      if (route.request().resourceType() !== "document") return route.fallback();
      const response = await route.fetch();
      await route.fulfill({
        response,
        ...(rewrite ? { body: rewrite(await response.text()) } : {}),
        headers: {
          ...response.headers(),
          "content-security-policy": cspAt(new URL(route.request().url()).pathname),
        },
      });
    },
  );
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __cspViolations: string[] }).__cspViolations = seen;
    document.addEventListener("securitypolicyviolation", (event) =>
      seen.push(
        `${event.effectiveDirective} ${event.blockedURI} ${event.sourceFile}:${event.lineNumber}`,
      ),
    );
  });
}

/** The page's CSP violations, as the init script above collected them. */
const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as { __cspViolations: string[] }).__cspViolations);

/**
 * A route under a deploy's CSP (already installed): it boots signed out, lands where it should, and the browser reports
 * no violation and no error. The public reads an empty backend answers; with the header the browser checks each
 * against connect-src before Playwright answers it.
 */
async function bootsWithNoViolation(page: Page, route: (typeof ROUTES)[number]) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  const empty = {
    json: { items: [], nextCursor: null },
    headers: { "Access-Control-Allow-Origin": "*" },
  };
  await page.route(/\/v1\/drops\?/, (api) => api.fulfill(empty));
  await page.route(/\/v1\/winners(\?|$)/, (api) => api.fulfill(empty));
  await page.route(/\/v1\/config$/, (api) =>
    api.fulfill({ json: defaultConfig(), headers: { "Access-Control-Allow-Origin": "*" } }),
  );
  await page.route(/\/v1\/polls\/current$/, (api) =>
    api.fulfill({ json: { poll: null }, headers: { "Access-Control-Allow-Origin": "*" } }),
  );
  const response = await page.goto(urlFor(route));
  expect(response?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  // Hydrated: the sign-in sheet's redirect is the app's own script, after the inline ones ran (F79).
  if (isProtectedPath(route.path) || isOldSignInPage(route)) await expectSignInSheet(page, "en");
  else await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, "en"));
  await page.waitForLoadState("networkidle");
  expect(await violations(page)).toEqual([]);
  expect(errors).toEqual([]);
}

test.describe("live build under the deploy's CSP (F39)", () => {
  // Rendered once the tests run, not while Playwright collects the file (a throw would take down the other tests).
  let cspFor: (uri: string) => string = () => {
    throw new Error("not rendered");
  };
  test.beforeAll(() => {
    cspFor = deployCsp();
  });

  test("the check catches a violation: Home with its hashes taken away reports its blocked inline scripts", async ({
    page,
  }) => {
    await underDeployCsp(page, (uri) => cspFor(uri).replace(/ 'sha256-[^']+'/g, ""));
    await page.goto("/");
    await page.waitForLoadState("load");
    expect((await violations(page)).some((line) => line.startsWith("script-src-elem inline"))).toBe(
      true,
    );
  });

  test("no page of the build carries a style attribute or a <style> (style-src-attr 'none', F42)", () => {
    const pages = htmlFiles(OUT);
    expect(pages.length).toBeGreaterThan(20);
    const inline = pages.filter((file) => /<style[\s>]|\sstyle=/i.test(readFileSync(file, "utf8")));
    expect(inline.map((file) => relative(OUT, file))).toEqual([]);
    expect(cspFor("/index.html")).toContain("style-src 'self'; style-src-attr 'none';");
  });

  test("the check catches a style attribute: Home served with one reports style-src-attr (F42)", async ({
    page,
  }) => {
    await underDeployCsp(page, cspFor, (html) =>
      html.replace("<body", '<body style="background:#fff"'),
    );
    await page.goto("/");
    await page.waitForLoadState("load");
    expect((await violations(page)).some((line) => line.startsWith("style-src-attr inline"))).toBe(
      true,
    );
  });

  test("the not-found page (nginx's error_page for every unknown path) boots with no CSP violation", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" && !/404 \(Not Found\)/.test(message.text()))
        errors.push(message.text());
    });
    await underDeployCsp(page, cspFor);
    await page.route(/\/v1\/config$/, (api) =>
      api.fulfill({ json: defaultConfig(), headers: { "Access-Control-Allow-Origin": "*" } }),
    );
    await page.goto("/no-such-page/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("a page's scripts are its own file and its hashes: never 'unsafe-inline' or 'unsafe-eval'", () => {
    const scriptSrc = (csp: string) => /script-src ([^;]*);/.exec(csp)![1]!.trim().split(/\s+/);
    const [self, ...hashes] = scriptSrc(cspFor("/index.html"));
    expect(self).toBe("'self'");
    expect(hashes.length).toBeGreaterThan(0);
    for (const hash of hashes) expect(hash).toMatch(/^'sha256-[A-Za-z0-9+/]+=*'$/);
    // A file that isn't a page has no hashes.
    expect(scriptSrc(cspFor("/_next/static/chunk.js"))).toEqual(["'self'"]);
  });

  for (const route of ROUTES) {
    test(`${route.path} boots with no CSP violation`, async ({ page }) => {
      await underDeployCsp(page, cspFor);
      await bootsWithNoViolation(page, route);
    });
  }
});

// F56 AC 2: the Vercel deploy's headers on the build it ships. The Build Output config is generated for this very `out/`
// (deploy/vercel/render-vercel.mjs), and every page is served with the CSP its routes give the request path, as Vercel
// matches them (headersFor: the routes in order, up to the filesystem). That Vercel applies the routes as read is the
// README's post-deploy check (a Gap until the owner deploys).
test.describe("live build under the Vercel config (F56)", () => {
  let config: ReturnType<typeof vercelConfig>;
  test.beforeAll(() => {
    config = vercelConfig({ outDir: OUT, env: DEPLOY_ENV });
  });
  const cspAt = (pathname: string) => headersFor(config, pathname)["Content-Security-Policy"]!;

  test("the check catches a violation: Home with its hashes taken away reports its blocked inline scripts", async ({
    page,
  }) => {
    await underCsp(page, (pathname) => cspAt(pathname).replace(/ 'sha256-[^']+'/g, ""));
    await page.goto("/");
    await page.waitForLoadState("load");
    expect((await violations(page)).some((line) => line.startsWith("script-src-elem inline"))).toBe(
      true,
    );
  });

  test("an unknown path is served the not-found page under the default route's CSP, with no violation", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" && !/404 \(Not Found\)/.test(message.text()))
        errors.push(message.text());
    });
    await underCsp(page, cspAt);
    await page.route(/\/v1\/config$/, (api) =>
      api.fulfill({ json: defaultConfig(), headers: { "Access-Control-Allow-Origin": "*" } }),
    );
    await page.goto("/no-such-page/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  for (const route of ROUTES) {
    test(`${route.path} boots with no CSP violation (Vercel)`, async ({ page }) => {
      await underCsp(page, cspAt);
      await bootsWithNoViolation(page, route);
    });
  }
});

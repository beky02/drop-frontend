import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEMPLATE, hashSource, render } from "../deploy/nginx/render.mjs";
import {
  headersFor,
  routeFor,
  templateHeaders,
  vercelConfig,
  writeOutput,
} from "../deploy/vercel/render-vercel.mjs";

// F56: the mini-app's staging deploy on Vercel (deploy/vercel/README.md). Vercel's Build Output API carries the routes:
// each page's CSP with its own inline scripts' hashes on every path that serves it, the same four origins as the nginx
// kit, the security headers on every path, `/d/<code>` to the API's share page. The browser half (every route of a
// fresh live build under these headers) is `e2e/live-build.spec.ts`.

/** Staging's placeholders (the spec's Notes): Render's API and gateway, an image host, no framing. */
const STAGING = {
  DROP_API_ORIGIN: "https://drop-staging-api.onrender.com",
  DROP_WS_ORIGIN: "wss://drop-staging-gateway.onrender.com",
  DROP_IMAGE_ORIGINS: "https://img.drop.et",
  DROP_FRAME_ANCESTORS: "'none'",
};

const HOME = ["self.__next_f=[]", "self.__next_f.push([1,'home'])"];
const DROP = "self.__next_f.push([1,'drop'])";
const NOT_FOUND = "self.__next_f.push([1,'404'])";

let out;
/** A small export: Home with two inline scripts, a route folder, the 404 page (a file and a folder), a chunk, a payload. */
function exportAt(dir) {
  mkdirSync(join(dir, "drop"), { recursive: true });
  mkdirSync(join(dir, "404"), { recursive: true });
  mkdirSync(join(dir, "_next", "static", "chunks"), { recursive: true });
  writeFileSync(
    join(dir, "index.html"),
    `<html><head><script src="/_next/static/chunks/a.js" async=""></script><script>${HOME[0]}</script></head>` +
      `<body><script>${HOME[1]}</script></body></html>`,
  );
  writeFileSync(join(dir, "drop", "index.html"), `<script>${DROP}</script>`);
  writeFileSync(join(dir, "404.html"), `<script>${NOT_FOUND}</script>`);
  writeFileSync(join(dir, "404", "index.html"), `<script>${NOT_FOUND}</script>`);
  writeFileSync(join(dir, "_next", "static", "chunks", "a.js"), "console.log(1)");
  writeFileSync(join(dir, "index.txt"), "<script>not a page</script>");
}
beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), "vercel-config-"));
  exportAt(out);
});
afterAll(() => rmSync(out, { recursive: true, force: true }));

const config = (env = STAGING, outDir = out) => vercelConfig({ outDir, env });
const csp = (path, c = config()) => headersFor(c, path)["Content-Security-Policy"];
const without = (name) =>
  Object.fromEntries(Object.entries(STAGING).filter(([key]) => key !== name));

describe("each page's CSP: its own inline scripts by hash, on every path that serves it", () => {
  it.each(["/drop", "/drop/", "/drop/index.html"])(
    "%s carries the drop page's hash and no other page's",
    (path) => {
      const policy = csp(path);
      expect(policy).toContain(hashSource(DROP));
      for (const text of [...HOME, NOT_FOUND]) expect(policy).not.toContain(hashSource(text));
    },
  );

  it.each(["/", "/index.html"])("%s carries Home's two hashes", (path) => {
    for (const text of HOME) expect(csp(path)).toContain(hashSource(text));
    expect(csp(path)).not.toContain(hashSource(DROP));
  });

  it.each([
    "/no-such-page/",
    "/drop/nested/",
    "/_next/static/chunks/a.js",
    "/index.txt",
    "/404.html",
    "/404/",
  ])("%s (served the 404 page, or not a page) carries the 404 page's hash only", (path) => {
    expect(csp(path)).toContain(hashSource(NOT_FOUND));
    for (const text of [...HOME, DROP]) expect(csp(path)).not.toContain(hashSource(text));
  });

  it("is the nginx kit's CSP for the same origins and page (one policy, two hosts)", () => {
    const conf = render({ env: STAGING, outDir: out });
    const header = /add_header Content-Security-Policy "([^"]+)" always;/.exec(conf)[1];
    const map = Object.fromEntries(
      [...conf.matchAll(/^\s*"([^"]+)" "([^"]*)";$/gm)].map((m) => [m[1], m[2]]),
    );
    for (const [path, file] of [
      ["/", "/index.html"],
      ["/drop/", "/drop/index.html"],
      ["/404.html", "/404.html"],
    ])
      expect(csp(path)).toBe(header.replace("$drop_script_hashes", map[file]));
  });

  it("sends every header nginx's server block sends, with the same values (review Q1)", () => {
    const conf = render({ env: STAGING, outDir: out });
    const server = conf.slice(conf.indexOf("server {"), conf.indexOf("    location "));
    const nginx = Object.fromEntries(
      [...server.matchAll(/^\s*add_header ([A-Za-z-]+) "([^"]*)" always;/gm)].map((m) => [
        m[1],
        m[2],
      ]),
    );
    const vercel = { ...headersFor(config(), "/") };
    delete vercel["Cache-Control"];
    nginx["Content-Security-Policy"] = nginx["Content-Security-Policy"].replace(
      "$drop_script_hashes",
      [...new Set(HOME.map(hashSource))].join(" "),
    );
    expect(vercel).toEqual(nginx);
  });

  it("the template's headers: a commented-out line is no header, and a variable with no value is refused (review Q1)", () => {
    const template = readFileSync(TEMPLATE, "utf8");
    const commented = template.replace(
      '    add_header X-Content-Type-Options "nosniff" always;',
      '    # add_header X-Content-Type-Options "nosniff" always;',
    );
    expect(commented).not.toBe(template);
    expect(() => templateHeaders(commented)).toThrow(/X-Content-Type-Options/);
    const unknown = template.replace(
      "form-action 'none';",
      "form-action 'none'; report-uri ${DROP_REPORT_URI};",
    );
    expect(() => vercelConfig({ outDir: out, env: STAGING, template: unknown })).toThrow(
      /DROP_REPORT_URI/,
    );
  });

  it("never 'unsafe-inline' or 'unsafe-eval'; no inline style; the four origins where nginx puts them", () => {
    for (const path of ["/", "/drop/", "/no-such-page/", "/_next/static/chunks/a.js"]) {
      const policy = csp(path);
      expect(policy).not.toMatch(/unsafe-(inline|eval)/);
      expect(policy).toContain("style-src 'self'; style-src-attr 'none';");
      expect(policy).toContain("img-src 'self' https://img.drop.et;");
      expect(policy).toContain(
        "connect-src 'self' https://drop-staging-api.onrender.com wss://drop-staging-gateway.onrender.com;",
      );
      expect(policy).toMatch(/frame-ancestors 'none'$/);
    }
  });
});

describe("the headers on every path, one header route each", () => {
  const PATHS = [
    "/",
    "/index.html",
    "/drop",
    "/drop/",
    "/drop/index.html",
    "/404",
    "/404.html",
    "/no-such-page/",
    "/_next/static/chunks/a.js",
    "/index.txt",
    "/a\nb", // a decoded %0A: `.` stops at a newline (security review SEC2)
    "/_next/static/a\nb",
  ];

  it.each(PATHS)(
    "%s gets the CSP, nosniff, the referrer and permissions policies, and a Cache-Control",
    (path) => {
      const headers = headersFor(config(), path);
      expect(Object.keys(headers).sort()).toEqual([
        "Cache-Control",
        "Content-Security-Policy",
        "Permissions-Policy",
        "Referrer-Policy",
        "X-Content-Type-Options",
      ]);
      expect(headers["X-Content-Type-Options"]).toBe("nosniff");
      expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
      expect(headers["Permissions-Policy"]).toContain("camera=()");
    },
  );

  it.each(PATHS)(
    "%s matches exactly one header route (no header depends on which of two rules wins)",
    (path) => {
      const routes = config().routes;
      // Before the files: the 404's own route runs only after they miss.
      const before = routes.slice(
        0,
        routes.findIndex((route) => route.handle === "filesystem"),
      );
      const matching = before.filter((route) => route.headers && new RegExp(route.src).test(path));
      expect(matching).toHaveLength(1);
    },
  );

  it("the hashed build assets are cached for a year; the pages are asked again every time", () => {
    expect(headersFor(config(), "/_next/static/chunks/a.js")["Cache-Control"]).toBe(
      "public, max-age=31536000, immutable",
    );
    for (const path of ["/", "/drop/", "/index.txt", "/no-such-page/"])
      expect(headersFor(config(), path)["Cache-Control"]).toBe("no-cache");
  });

  it("after the filesystem, a miss is the 404 page with status 404", () => {
    const routes = config().routes;
    const filesystem = routes.findIndex((route) => route.handle === "filesystem");
    expect(filesystem).toBeGreaterThan(0);
    expect(routes.slice(filesystem + 1)).toEqual([
      {
        src: "^/",
        dest: "/404.html",
        status: 404,
        headers: headersFor(config(), "/no-such-page/"),
      },
    ]);
    // The 404 answer is asked again, whatever route ran before the files (a missing chunk: review Q3).
    expect(routes.at(-1).headers["Cache-Control"]).toBe("no-cache");
    expect(routes.at(-1).headers["Content-Security-Policy"]).toContain(hashSource(NOT_FOUND));
  });
});

describe("share links: /d/<code> to the API's share page (drop-backend B28: staging has no share server)", () => {
  it.each(["DR-7K2Q9", "DR7K2Q9", "7K2Q9", "dr-7k2q9"])(
    "/d/%s goes to the API's /v1/share/<code>, before any page header",
    (code) => {
      const route = routeFor(config(), `/d/${code}`);
      expect(route.dest).toBe(`https://drop-staging-api.onrender.com/v1/share/${code}`);
      expect(route.headers).toEqual({});
    },
  );

  it("only GET and HEAD go to the API (the contract's share host answers any other method itself; security review SEC3)", () => {
    expect(config().routes[0].methods).toEqual(["GET", "HEAD"]);
  });

  it.each(["/d/", "/d/DR-7K2Q9/x", "/d/..%2F..%2Fadmin", "/d/DR-7K2Q9X12", "/d/DR-7K"])(
    "%s isn't a code: never sent to the API, the 404 page instead",
    (path) => {
      expect(routeFor(config(), path).dest).toBeUndefined();
      expect(csp(path)).toContain(hashSource(NOT_FOUND)); // the 404 page's, which it is served (review Q8)
    },
  );
});

describe("refused, with nothing written", () => {
  it.each(Object.keys(STAGING))("%s unset", (name) => {
    expect(() => config(without(name))).toThrow(name);
  });

  it("an image wildcard right over a public suffix (*.onrender.com, *.vercel.app)", () => {
    for (const value of ["https://*.onrender.com", "https://*.vercel.app"])
      expect(() => config({ ...STAGING, DROP_IMAGE_ORIGINS: value })).toThrow("DROP_IMAGE_ORIGINS");
  });

  it("a build whose API base isn't DROP_API_ORIGIN (the CSP would block every call)", () => {
    expect(() =>
      config({ ...STAGING, NEXT_PUBLIC_API_BASE_URL: "https://api.drop.et/v1" }),
    ).toThrow(/NEXT_PUBLIC_API_BASE_URL/);
    expect(() =>
      config({ ...STAGING, NEXT_PUBLIC_API_BASE_URL: "https://drop-staging-api.onrender.com/v1" }),
    ).not.toThrow();
  });

  it("a mock build (its worker, or the mock's code in a chunk)", () => {
    const mock = mkdtempSync(join(tmpdir(), "vercel-config-mock-"));
    try {
      exportAt(mock);
      writeFileSync(join(mock, "mockServiceWorker.js"), "/* msw */");
      expect(() => config(STAGING, mock)).toThrow(/mock build/);
    } finally {
      rmSync(mock, { recursive: true, force: true });
    }
  });

  it("a page with an inline style (style-src-attr 'none' would block it)", () => {
    const styled = mkdtempSync(join(tmpdir(), "vercel-config-styled-"));
    try {
      exportAt(styled);
      writeFileSync(
        join(styled, "drop", "index.html"),
        `<p style="color:red"></p><script>${DROP}</script>`,
      );
      expect(() => config(STAGING, styled)).toThrow(/inline style/);
    } finally {
      rmSync(styled, { recursive: true, force: true });
    }
  });

  it("an export without the 404 page's scripts (every unknown path is served it)", () => {
    const bare = mkdtempSync(join(tmpdir(), "vercel-config-bare-"));
    try {
      exportAt(bare);
      writeFileSync(join(bare, "404.html"), "<p>Not found</p>");
      expect(() => config(STAGING, bare)).toThrow(/404\.html/);
    } finally {
      rmSync(bare, { recursive: true, force: true });
    }
  });
});

describe("the Build Output (writeOutput)", () => {
  it("writes the export under static/ and the routes into config.json (version 3)", () => {
    const dest = mkdtempSync(join(tmpdir(), "vercel-output-"));
    try {
      writeOutput({ outDir: out, dest, env: STAGING });
      expect(readFileSync(join(dest, "static", "drop", "index.html"), "utf8")).toContain(DROP);
      expect(existsSync(join(dest, "static", "_next", "static", "chunks", "a.js"))).toBe(true);
      const written = JSON.parse(readFileSync(join(dest, "config.json"), "utf8"));
      expect(written).toEqual(config());
      expect(written.version).toBe(3);
    } finally {
      rmSync(dest, { recursive: true, force: true });
    }
  });

  it("replaces a Build Output it wrote before; refuses a folder holding anything else (review Q4)", () => {
    const dest = mkdtempSync(join(tmpdir(), "vercel-output-"));
    try {
      mkdirSync(join(dest, "static", "old"), { recursive: true });
      writeFileSync(join(dest, "static", "old", "index.html"), "old");
      writeFileSync(join(dest, "config.json"), "{}");
      writeOutput({ outDir: out, dest, env: STAGING });
      expect(existsSync(join(dest, "static", "old"))).toBe(false);
      expect(JSON.parse(readFileSync(join(dest, "config.json"), "utf8"))).toEqual(config());
      mkdirSync(join(dest, "functions", "x.func"), { recursive: true });
      expect(() => writeOutput({ outDir: out, dest, env: STAGING })).toThrow(/functions/);
    } finally {
      rmSync(dest, { recursive: true, force: true });
    }
  });

  it("a refused config writes nothing", () => {
    const dest = mkdtempSync(join(tmpdir(), "vercel-output-"));
    try {
      expect(() => writeOutput({ outDir: out, dest, env: without("DROP_WS_ORIGIN") })).toThrow();
      expect(existsSync(join(dest, "config.json"))).toBe(false);
      expect(existsSync(join(dest, "static"))).toBe(false);
    } finally {
      rmSync(dest, { recursive: true, force: true });
    }
  });
});

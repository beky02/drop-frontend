import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  PUBLIC_SUFFIXES,
  TEMPLATE,
  checkEnv,
  hashSource,
  inlineScripts,
  inlineStyled,
  mapLines,
  render,
  scriptHashes,
} from "../deploy/nginx/render.mjs";

// F39 AC 2 (F36 SEC1): the static site's nginx conf sends a CSP that allows only what the mini-app loads, plus the usual
// security headers, on every location; it is rendered per deployment from four origins that have no default, and each
// page's inline scripts are allowed by their own hashes. The browser half (every route of a fresh live build loads
// under the rendered CSP with no violation) is `e2e/live-build.spec.ts`.

/** The README's example values: production's API host, its socket, the image host, and no framing. */
const EXAMPLE = {
  DROP_API_ORIGIN: "https://api.drop.et",
  DROP_WS_ORIGIN: "wss://api.drop.et",
  DROP_IMAGE_ORIGINS: "https://img.drop.et https://*.cdn.drop.et",
  DROP_FRAME_ANCESTORS: "'none'",
};

let out;
beforeAll(() => {
  // A small export: Home with two inline scripts and a chunk, a route folder with one, the 404 page with none.
  out = mkdtempSync(join(tmpdir(), "nginx-conf-"));
  mkdirSync(join(out, "drop"));
  mkdirSync(join(out, "_next", "static"), { recursive: true });
  writeFileSync(
    join(out, "index.html"),
    `<html><head><script src="/_next/static/a.js" async=""></script><script id="_R_">alert('Hello, world.');</script></head>` +
      `<body><script>self.__next_f=[]\r\n</script><script type="text/javascript" src="/b.js"></script></body></html>`,
  );
  writeFileSync(join(out, "drop", "index.html"), "<script>self.__next_f.push([1])</script>");
  writeFileSync(join(out, "404.html"), "<p>Not found</p>");
  writeFileSync(join(out, "index.txt"), "<script>not a page</script>");
});
afterAll(() => rmSync(out, { recursive: true, force: true }));

const conf = () => render({ env: EXAMPLE, outDir: out });
/** The examples without one of them. */
const without = (name) =>
  Object.fromEntries(Object.entries(EXAMPLE).filter(([key]) => key !== name));

/** The CSP's directives, each with its sources. */
const directives = (csp) =>
  Object.fromEntries(
    csp
      .split(";")
      .map((part) => part.trim().split(/\s+/))
      .filter((part) => part[0])
      .map(([name, ...sources]) => [name, sources]),
  );

/** The server block's own lines, and each location's body (no location nests a brace). */
function blocks(text) {
  const code = text.replace(/^\s*#.*$/gm, "");
  const server = code.slice(code.indexOf("server {"));
  const locations = [...server.matchAll(/location\s+([^{]+)\{([^}]*)\}/g)].map(([, at, body]) => ({
    at: at.trim(),
    body,
  }));
  return { own: server.replace(/location\s+[^{]+\{[^}]*\}/g, ""), locations };
}
const header = (body, name) =>
  [...body.matchAll(new RegExp(`add_header ${name} "([^"]*)" always;`, "g"))].map((m) => m[1]);

const HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()",
};

describe("the four origins (no defaults: the deploy fails if one is unset)", () => {
  it.each([...PUBLIC_SUFFIXES])(
    "an image wildcard right over %s is refused (each listed suffix; F56 review Q6)",
    (suffix) => {
      expect(suffix).toMatch(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/); // lower case, no port, no `*.`: as overPublicSuffix compares
      expect(() => checkEnv({ ...EXAMPLE, DROP_IMAGE_ORIGINS: `https://*.${suffix}` })).toThrow(
        "DROP_IMAGE_ORIGINS",
      );
    },
  );

  it("a wildcard under the owner's own name below a public suffix is kept (F56)", () => {
    for (const value of [
      "https://*.cdn.drop.et",
      "https://*.drop.com.et",
      "https://*.img.drop-staging.onrender.com",
    ])
      expect(() => checkEnv({ ...EXAMPLE, DROP_IMAGE_ORIGINS: value })).not.toThrow();
  });

  it("takes the README's examples, local http for a test run, and a wildcard image host", () => {
    expect(checkEnv(EXAMPLE)).toEqual(EXAMPLE);
    expect(() =>
      checkEnv({
        ...EXAMPLE,
        DROP_API_ORIGIN: "http://localhost:8000",
        DROP_WS_ORIGIN: "ws://127.0.0.1:8000",
        DROP_FRAME_ANCESTORS: "'self' https://h5.telebirr.example",
      }),
    ).not.toThrow();
  });

  it.each(Object.keys(EXAMPLE))("%s unset, or empty, fails naming it", (name) => {
    const rest = without(name);
    expect(() => checkEnv(rest)).toThrow(`${name} is not set (it has no default)`);
    expect(() => checkEnv({ ...EXAMPLE, [name]: " " })).toThrow(`${name} is not set`);
  });

  it.each([
    ["DROP_API_ORIGIN", "https://api.drop.et; script-src *"], // a smuggled directive
    ["DROP_API_ORIGIN", 'https://api.drop.et" always; add_header X "'], // a quote ends the header
    ["DROP_API_ORIGIN", "http://api.drop.et"], // plain http beyond this machine
    ["DROP_API_ORIGIN", "https://api.drop.et/v1"], // a path isn't an origin
    ["DROP_WS_ORIGIN", "https://api.drop.et"], // the socket is wss
    ["DROP_WS_ORIGIN", "ws://api.drop.et"],
    ["DROP_IMAGE_ORIGINS", "*"],
    ["DROP_IMAGE_ORIGINS", "https://img.drop.et data:"],
    ["DROP_FRAME_ANCESTORS", "'none' https://h5.telebirr.example"], // 'none' stands alone
    ["DROP_FRAME_ANCESTORS", "*"],
    ["DROP_FRAME_ANCESTORS", "$uri"],
    // A wildcard only for the image hosts, and only under a name of two labels (security review SEC1).
    ["DROP_FRAME_ANCESTORS", "https://*.ethiotelecom.et"],
    ["DROP_API_ORIGIN", "https://*.drop.et"],
    ["DROP_WS_ORIGIN", "wss://*.drop.et"],
    ["DROP_IMAGE_ORIGINS", "https://*.et"],
    // Nor over a public suffix of two labels, where anyone can own a name (F12f SEC-N1; F56: staging's hosts).
    ["DROP_IMAGE_ORIGINS", "https://*.com.et"],
    ["DROP_IMAGE_ORIGINS", "https://*.onrender.com"],
    ["DROP_IMAGE_ORIGINS", "https://img.drop.et https://*.vercel.app"],
    ["DROP_IMAGE_ORIGINS", "https://*.s3.amazonaws.com"],
    ["DROP_IMAGE_ORIGINS", "https://*.ONRENDER.COM"],
    // The image stores staging may meet (security review SEC1), every S3 region among them.
    ["DROP_IMAGE_ORIGINS", "https://*.s3.eu-west-1.amazonaws.com"],
    ["DROP_IMAGE_ORIGINS", "https://*.public.blob.vercel-storage.com"],
    ["DROP_IMAGE_ORIGINS", "https://*.supabase.co"],
    ["DROP_IMAGE_ORIGINS", "https://*.r2.cloudflarestorage.com"],
    ["DROP_IMAGE_ORIGINS", "https://*.digitaloceanspaces.com"],
    ["DROP_IMAGE_ORIGINS", "https://*.b-cdn.net"],
    ["DROP_IMAGE_ORIGINS", "https://*.storage.googleapis.com"],
    ["DROP_IMAGE_ORIGINS", "https://*.googleusercontent.com"],
    ["DROP_IMAGE_ORIGINS", "https://*.imgix.net"],
  ])("%s = %s is refused", (name, value) => {
    expect(() => checkEnv({ ...EXAMPLE, [name]: value })).toThrow(name);
  });
});

describe("each page's inline scripts as hashes", () => {
  it("reads only inline scripts, as the browser hashes them (CR LF as LF)", () => {
    const page = readFileSync(join(out, "index.html"), "utf8");
    expect(inlineScripts(page)).toEqual(["alert('Hello, world.');", "self.__next_f=[]\n"]);
    // The CSP specification's own example.
    expect(hashSource("alert('Hello, world.');")).toBe(
      "'sha256-qznLcsROx4GACP2dm0UCKCzCG+HiZ1guq6ZZDob/Tng='",
    );
  });

  it("keys each page by the file nginx serves; a page without inline scripts has no entry", () => {
    expect(scriptHashes(out)).toEqual({
      "/drop/index.html": [hashSource("self.__next_f.push([1])")],
      "/index.html": [hashSource("alert('Hello, world.');"), hashSource("self.__next_f=[]\n")],
    });
  });
});

describe("the rendered conf", () => {
  it("fills the four origins and the map, and keeps nginx's own variables", () => {
    const text = conf();
    expect(text).not.toMatch(/\$\{/);
    expect(text).toContain("try_files $uri $uri.html $uri/ =404;");
    expect(text).toContain("map $uri $drop_script_hashes {");
    expect(text).toContain(
      `    "/index.html" "${hashSource("alert('Hello, world.');")} ${hashSource("self.__next_f=[]\n")}";`,
    );
    expect(text).toContain(`    "/drop/index.html" "${hashSource("self.__next_f.push([1])")}";`);
    expect(text).not.toContain("@script-hashes@");
    // nginx's slash redirect stays relative: never http on port 80 behind the TLS load balancer.
    expect(text).toContain("absolute_redirect off;");
  });

  it("every location that sets headers sends all four, the same as the server's own (nginx drops inherited ones)", () => {
    const { own, locations } = blocks(conf());
    const setting = locations.filter((location) => location.body.includes("add_header"));
    expect(setting.map((location) => location.at)).toEqual(["/", "/_next/static/", "~* \\.html$"]);
    const csp = header(own, "Content-Security-Policy");
    expect(csp).toHaveLength(1);
    for (const body of [own, ...setting.map((location) => location.body)]) {
      expect(header(body, "Content-Security-Policy")).toEqual(csp);
      for (const [name, value] of Object.entries(HEADERS))
        expect(header(body, name)).toEqual([value]);
    }
    // F36's caching and the mock worker's refusal stay.
    expect(header(setting[1].body, "Cache-Control")).toEqual([
      "public, max-age=31536000, immutable",
    ]);
    expect(locations.find((location) => location.at === "= /mockServiceWorker.js")?.body).toContain(
      "return 404;",
    );
  });

  it("the CSP allows only what the app loads", () => {
    const [csp] = header(blocks(conf()).own, "Content-Security-Policy");
    expect(directives(csp)).toEqual({
      "default-src": ["'self'"],
      // Same-origin chunks, and the page's own inline scripts by hash (nginx fills the map's value): no 'unsafe-inline'.
      "script-src": ["'self'", "$drop_script_hashes"],
      // Its own stylesheets only: no <style>, no style attribute (F42: the grids are classes now).
      "style-src": ["'self'"],
      "style-src-attr": ["'none'"],
      "img-src": ["'self'", "https://img.drop.et", "https://*.cdn.drop.et"],
      "font-src": ["'self'"],
      "connect-src": ["'self'", "https://api.drop.et", "wss://api.drop.et"],
      "object-src": ["'none'"],
      "worker-src": ["'none'"], // the live build registers none
      "frame-src": ["'none'"],
      "base-uri": ["'none'"],
      "form-action": ["'none'"], // every form is React's: a native post would put its fields in a URL
      "frame-ancestors": ["'none'"],
    });
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval|strict-dynamic|\s\*(\s|;|$)/);
  });

  it("a mock build is refused: its worker, or a chunk with the mock's code (security review SEC4)", () => {
    for (const [file, text] of [
      ["mockServiceWorker.js", "self.addEventListener('fetch', () => {})"],
      [join("_next", "static", "mock.js"), "window.__dropMocks = {}"],
    ]) {
      writeFileSync(join(out, file), text);
      try {
        expect(() => conf(), file).toThrow("is a mock build");
      } finally {
        rmSync(join(out, file));
      }
    }
    expect(() => conf()).not.toThrow();
  });

  it("a page with an inline style (a style attribute or a <style>) is refused: the CSP would block it (F42 SEC1)", () => {
    for (const [file, html] of [
      [
        join("drop", "index.html"),
        '<div style="color:red"><script>self.__next_f.push([1])</script></div>',
      ],
      ["404.html", "<style>p{}</style><p>Not found</p>"],
    ]) {
      const before = readFileSync(join(out, file), "utf8");
      writeFileSync(join(out, file), html);
      try {
        expect(inlineStyled(out), file).toEqual([`/${file.split("\\").join("/")}`]);
        expect(() => conf(), file).toThrow("carry an inline style");
      } finally {
        writeFileSync(join(out, file), before);
      }
    }
    expect(inlineStyled(out)).toEqual([]);
  });

  it("a page name nginx can't key (a quote, a space or a `$`) is refused, never written into the map", () => {
    for (const uri of ['/a"b/index.html', "/a b/index.html", "/$uri/index.html"]) {
      expect(() => mapLines({ [uri]: ["'sha256-x'"] }), uri).toThrow("can't key");
    }
  });

  it("an export without Home's inline scripts, or a template without the map's line, is refused", () => {
    const empty = mkdtempSync(join(tmpdir(), "nginx-empty-"));
    try {
      expect(() => render({ env: EXAMPLE, outDir: empty })).toThrow("no index.html");
      expect(() =>
        render({
          env: EXAMPLE,
          outDir: out,
          template: readFileSync(TEMPLATE, "utf8").replace("# @script-hashes@", ""),
        }),
      ).toThrow("@script-hashes@");
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });
});

describe("the deploy's command", () => {
  const run = (env, dest) =>
    spawnSync(process.execPath, ["deploy/nginx/render.mjs", out, dest], {
      encoding: "utf8",
      env: { PATH: process.env.PATH, ...env },
    });

  it("fails without writing when an origin is unset, and writes the conf when all four are set", () => {
    const dir = mkdtempSync(join(tmpdir(), "nginx-cli-"));
    try {
      const dest = join(dir, "miniapp.conf");
      const three = without("DROP_FRAME_ANCESTORS");
      const failed = run(three, dest);
      expect(failed.status).toBe(1);
      expect(failed.stderr).toContain("DROP_FRAME_ANCESTORS is not set");
      expect(existsSync(dest)).toBe(false);
      const done = run(EXAMPLE, dest);
      expect(done.status, done.stderr).toBe(0);
      expect(readFileSync(dest, "utf8")).toBe(conf());
      // Without envsubst on the PATH it says what to install (review Q10).
      const missing = spawnSync(process.execPath, ["deploy/nginx/render.mjs", out, dest], {
        encoding: "utf8",
        env: { PATH: "", ...EXAMPLE },
      });
      expect(missing.status).toBe(1);
      expect(missing.stderr).toContain("envsubst isn't installed");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ROUTES } from "../apps/miniapp/src/routes.ts";
import { checkConfig, checkOut, checkSource, pageRoutes } from "./check-static-export.mjs";

const GOOD_CONFIG = `export default { output: "export", trailingSlash: true, images: { unoptimized: true } };\n`;
const dirs = [];

/** A throwaway app folder with the given files (path → contents). */
function app(files) {
  const dir = mkdtempSync(join(tmpdir(), "static-export-"));
  dirs.push(dir);
  for (const [file, text] of Object.entries({
    "next.config.mjs": GOOD_CONFIG,
    "app/page.tsx": "export default function Page() { return null; }\n",
    ...files,
  })) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text);
  }
  return dir;
}

const rules = (violations) => violations.map((v) => v.rule);

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("checkSource", () => {
  it("passes a client-only app", () => {
    expect(
      checkSource(
        app({
          "src/components/Thing.tsx": '"use client";\nexport function Thing() { return null; }\n',
        }),
      ),
    ).toEqual([]);
  });

  it.each([
    ["server-action", { "app/actions.ts": '"use server";\nexport async function join() {}\n' }],
    [
      "server-action",
      {
        "app/wallet/page.tsx":
          "export default function Page() {\n  async function go() {\n    'use server';\n  }\n  return null;\n}\n",
      },
    ],
    [
      "next-headers",
      {
        "app/page.tsx":
          'import { cookies } from "next/headers";\nexport default function Page() { cookies(); return null; }\n',
      },
    ],
    [
      "next-server",
      {
        "src/lib/x.ts":
          'import { NextResponse } from "next/server";\nexport const x = NextResponse;\n',
      },
    ],
    [
      "dynamic-rendering",
      {
        "app/page.tsx":
          'export const dynamic = "force-dynamic";\nexport default function Page() { return null; }\n',
      },
    ],
    [
      "dynamic-rendering",
      {
        "app/page.tsx":
          "export const revalidate = 60;\nexport default function Page() { return null; }\n",
      },
    ],
    ["proxy", { "proxy.ts": "export function proxy() {}\n" }],
    ["proxy", { "src/middleware.ts": "export function middleware() {}\n" }],
    ["route-handler", { "app/api/bids/route.ts": "export function POST() {}\n" }],
    [
      "dynamic-segment",
      { "app/drop/[id]/page.tsx": "export default function Page() { return null; }\n" },
    ],
    [
      "intercepting-route",
      { "app/(.)photo/page.tsx": "export default function Page() { return null; }\n" },
    ],
  ])("flags %s", (rule, files) => {
    expect(rules(checkSource(app(files)))).toContain(rule);
  });

  it("ignores 'use server' inside a comment", () => {
    expect(
      checkSource(app({ "src/lib/note.ts": '// never write "use server" here\nexport {};\n' })),
    ).toEqual([]);
  });
});

describe("checkConfig", () => {
  it("passes the export settings", async () => {
    expect(await checkConfig(app({}))).toEqual([]);
  });

  it.each([
    ["rewrites", "rewrites: async () => [],"],
    ["redirects", "redirects: async () => [],"],
    ["headers", "headers: async () => [],"],
  ])("flags %s", async (rule, extra) => {
    const config = `export default { output: "export", trailingSlash: true, images: { unoptimized: true }, ${extra} };\n`;
    expect(rules(await checkConfig(app({ "next.config.mjs": config })))).toEqual([rule]);
  });

  it("flags a config without output: 'export', trailingSlash or unoptimized images", async () => {
    const found = rules(
      await checkConfig(app({ "next.config.mjs": "export default { reactStrictMode: true };\n" })),
    );
    expect(found).toEqual(["output", "trailing-slash", "images"]);
  });

  it("reads a config exported as a function", async () => {
    const config = `export default () => ({ output: "export", trailingSlash: true, images: { unoptimized: true } });\n`;
    expect(await checkConfig(app({ "next.config.mjs": config }))).toEqual([]);
  });
});

describe("checkOut", () => {
  it("maps pages to routes, dropping route groups and parallel-route slots", () => {
    const dir = app({
      "app/drop/live/page.tsx": "",
      "app/(tabs)/wallet/page.tsx": "",
      "app/@modal/claim/page.tsx": "",
    });
    expect(pageRoutes(dir)).toEqual(["/", "/claim", "/drop/live", "/wallet"]);
  });

  it("ignores pages in private folders, which are not routes", () => {
    const dir = app({ "app/_parts/page.tsx": "", "app/wallet/_draft/page.tsx": "" });
    expect(pageRoutes(dir)).toEqual(["/"]);
  });

  it("passes when every route has its index.html", () => {
    const dir = app({
      "app/wallet/page.tsx": "",
      "out/index.html": "",
      "out/wallet/index.html": "",
    });
    expect(checkOut(dir)).toEqual([]);
  });

  it("flags a route the export didn't write", () => {
    const dir = app({ "app/wallet/page.tsx": "", "out/index.html": "" });
    expect(checkOut(dir)).toEqual([
      expect.objectContaining({ rule: "html-missing", file: "out/wallet/index.html" }),
    ]);
  });

  it("flags a missing out/ folder", () => {
    expect(rules(checkOut(app({})))).toEqual(["out-missing"]);
  });
});

describe("the real mini-app", () => {
  const dir = join(import.meta.dirname, "..", "apps", "miniapp");

  it("has no server-only features", async () => {
    expect([...checkSource(dir), ...(await checkConfig(dir))]).toEqual([]);
  });

  // e2e, axe and screenshots loop over ROUTES; the guard and the size budget read the page files.
  // A page missing from ROUTES would silently get no smoke, axe or screenshot coverage.
  it("lists every page in src/routes.ts, and nothing else", () => {
    expect(pageRoutes(dir)).toEqual(ROUTES.map((route) => route.path).sort());
  });
});

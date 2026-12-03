// Shared flat config: Next.js rules plus the architecture rules from CLAUDE.md ("Boundaries"), enforced
// in `pnpm check`. eslint.test.ts proves each rule fails where it should.
import { resolve } from "node:path";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import boundaries from "eslint-plugin-boundaries";

const ROOT = resolve(import.meta.dirname, "../..");

/** Every workspace folder is one element; its type is its name. */
const PACKAGES = ["api", "config", "core-ts", "i18n", "live", "practice", "telebirr", "ui"];
const APPS = ["miniapp", "admin"];

/** Who may import whom (besides itself and @drop/config's tooling). Anything else is an error. */
const ALLOWED = {
  miniapp: ["api", "core-ts", "i18n", "live", "practice", "telebirr", "ui"],
  // The back office is a server app: never the practice bots (ADR-F04) or the telebirr bridge.
  admin: ["api", "core-ts", "i18n", "live", "ui"],
  api: ["core-ts"],
  "core-ts": [],
  i18n: ["core-ts"],
  live: ["api", "core-ts"],
  // CLAUDE.md rule 6: practice may import core-ts, ui and i18n only.
  practice: ["core-ts", "i18n", "ui"],
  telebirr: [],
  ui: ["core-ts", "i18n"],
  config: [],
};

const rule6 =
  "packages/practice must never import @drop/api or @drop/live (CLAUDE.md rule 6): practice bots can never reach a real drop.";
const rule1 =
  "apps/miniapp is a static export (CLAUDE.md rule 1): no cookies(), headers(), proxy or route handlers.";
const MINIAPP_SERVER_ONLY = [
  { name: "next/headers", message: rule1 },
  { name: "next/server", message: rule1 },
];
const mocksOnlyLazily =
  "The mini-app loads the mocks only in mock mode: msw, @drop/api/mocks* and @drop/telebirr/mock belong in src/lib/mocks.ts, which src/lib/api.ts loads with import() (F01d, F02b). A static import would ship them in a live build.";

const liveDevToolsOnlyLazily =
  "The live client's dev tools stay out of a live build (F05b): @drop/live/testing (the fake server, scripts) only in tests; @drop/live/validate (ajv + the schema) only in tests, or with import() from src/lib/live.tsx behind the dev-tools constant.";
/** Every mini-app file: no import() of the mocks (except api.ts's ./mocks) or of the live dev tools (except live.tsx's validator). */
const MOCKS_IMPORT = {
  selector: "ImportExpression[source.value=/msw|mocks|telebirr.mock/]",
  message: mocksOnlyLazily,
};
const LIVE_TESTING_IMPORT = {
  selector: "ImportExpression[source.value=/^@drop\\/live\\/testing/]",
  message: liveDevToolsOnlyLazily,
};
const LIVE_VALIDATE_IMPORT = {
  selector: "ImportExpression[source.value=/^@drop\\/live\\/validate/]",
  message: liveDevToolsOnlyLazily,
};

const demoOnlyLazily =
  "The live room's demo panel (src/lib/live-demo, F06e) ships only in a mock build: only src/lib/api.ts's import() of ./live-demo/panel behind the mode (loadLiveDemo) and the mock-only src/lib/mocks.ts (itself loaded with import() in mock mode) reach it.";
/** Every shipping mini-app file: import() only of a literal path, so the rules above can see what it loads (F06e). */
const COMPUTED_IMPORT = {
  selector: 'ImportExpression[source.type!="Literal"]',
  message:
    "import() takes a literal path in the mini-app: lint must see what it loads (the mocks and the demo panel only in mock mode).",
};
/** Every mini-app file but src/lib/api.ts: no import() of the demo panel. */
const DEMO_IMPORT = {
  selector: "ImportExpression[source.value=/live-demo\\//]",
  message: demoOnlyLazily,
};

const persistOnlyThroughTheWrapper =
  "No zustand middleware in the mini-app: `persist` writes to localStorage itself, out of the lint's sight. A store persists only through apps/miniapp/src/state/storage.ts (ADR-F11 rule 3, F24b security review SEC2).";
const testHelpersOnlyInTests =
  "apps/miniapp/src/test holds test helpers that import the mocks: only tests may import them (F02b). Shipping code that did would carry the mock bridge into a live build.";

// Shared lists: a later, narrower block replaces a rule's options for its files (flat config doesn't
// merge them), so every block that sets one of these rules spreads the lists it must keep.
const noLocalStorage =
  "No localStorage: access tokens live in memory + sessionStorage only (F02b). The exceptions are the locale cache in packages/i18n/src/provider.tsx, the client stores' wrapper apps/miniapp/src/state/storage.ts (ADR-F11: versioned, nothing personal) and the kept refresh token, which only apps/miniapp/src/lib/api.ts hands to the session (F63: the owner's \"Stay signed in\").";
const STORAGE_GLOBALS = [{ name: "localStorage", message: noLocalStorage }];
const STORAGE_PROPERTIES = ["window", "globalThis", "self"].map((object) => ({
  object,
  property: "localStorage",
  message: noLocalStorage,
}));
const NETWORK = ["fetch", "XMLHttpRequest", "WebSocket", "EventSource"];
const noNetwork = (pkg, why) => NETWORK.map((name) => ({ name, message: `${pkg} ${why}` }));
const DATA_LIBRARIES = ["@tanstack/*", "openapi-fetch"];

export default defineConfig([
  globalIgnores([
    "**/node_modules/**",
    "**/.next/**",
    "**/out/**",
    "**/.turbo/**",
    "**/next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
    "e2e/screenshots/**",
    "contracts/**",
    "packages/api/src/schema.d.ts",
    "packages/live/src/ws-types.ts",
    "**/mockServiceWorker.js", // copied from msw in mock mode (scripts/api-mode.mjs)
  ]),

  ...nextVitals,
  ...nextTypescript,

  {
    settings: {
      // Not "detect": most packages don't install React, and every app is on React 19.
      react: { version: "19.3" },
      next: { rootDir: APPS.map((app) => `${ROOT}/apps/${app}/`) },
      "import/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: [`${ROOT}/apps/*/tsconfig.json`, `${ROOT}/packages/*/tsconfig.json`],
          // One tsconfig per workspace package is intended (each package typechecks on its own).
          noWarnOnMultipleProjects: true,
        },
      },
    },
  },

  // Architecture: apps → packages only, no app → app, no package → app, per-package allow lists.
  {
    files: ["apps/**/*.{ts,tsx,mts,js,mjs}", "packages/**/*.{ts,tsx,mts,js,mjs}"],
    plugins: { boundaries },
    settings: {
      "boundaries/root-path": ROOT,
      "boundaries/elements": [
        ...APPS.map((type) => ({ type, pattern: `apps/${type}` })),
        ...PACKAGES.map((type) => ({ type, pattern: `packages/${type}` })),
      ],
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          policies: Object.entries(ALLOWED).map(([from, to]) => ({
            from: { element: { type: from } },
            allow: { to: { element: { types: [from, "config", ...to] } } },
          })),
        },
      ],
    },
  },

  // No localStorage anywhere in the apps and packages (tokens never go there), except the locale cache and the client
  // stores' wrapper (below).
  {
    files: ["apps/**/*.{ts,tsx,mts,js,mjs}", "packages/**/*.{ts,tsx,mts,js,mjs}"],
    rules: {
      "no-restricted-globals": ["error", ...STORAGE_GLOBALS],
      "no-restricted-properties": ["error", ...STORAGE_PROPERTIES],
    },
  },
  {
    // The locale cache (ADR-F05) and the client stores' one persistence wrapper (ADR-F11 rule 3, F24b): nothing else.
    files: [
      "packages/i18n/src/provider.tsx",
      "packages/i18n/src/provider.test.tsx",
      "apps/miniapp/src/state/storage.ts",
      // F63 ("Stay signed in"): the app's one place that names localStorage, for the kept refresh token alone;
      // session.ts only gets it as an option (its tests: a memory storage).
      "apps/miniapp/src/lib/api.ts",
    ],
    rules: { "no-restricted-globals": "off", "no-restricted-properties": "off" },
  },

  // packages/ui is presentational: props in, no network and no data libraries.
  {
    files: ["packages/ui/**"],
    rules: {
      // A package can't use next/image (it never imports Next), and the mini-app is a static export with
      // `images.unoptimized`: a plain <img> is what both apps render anyway.
      "@next/next/no-img-element": "off",
      "no-restricted-globals": [
        "error",
        ...STORAGE_GLOBALS,
        ...noNetwork("packages/ui", "components never fetch: data comes in as props."),
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: DATA_LIBRARIES,
              message: "packages/ui components never fetch: data comes in as props.",
            },
          ],
        },
      ],
    },
  },

  // Rule 6, spelled out so the message names the rule; practice is client-only, with no network.
  {
    files: ["packages/practice/**"],
    rules: {
      "no-restricted-globals": [
        "error",
        ...STORAGE_GLOBALS,
        ...noNetwork("packages/practice", "is client-only: no network (CLAUDE.md rule 6)."),
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@drop/api", "@drop/api/*", "@drop/live", "@drop/live/*"], message: rule6 },
            {
              group: DATA_LIBRARIES,
              message: "packages/practice is client-only: no network (CLAUDE.md rule 6).",
            },
          ],
        },
      ],
    },
  },

  // core-ts is pure TypeScript: no React, no network, no clock (callers pass `now`).
  {
    files: ["packages/core-ts/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "react",
                "react/*",
                "react-dom",
                "react-dom/*",
                "next",
                "next/*",
                "@tanstack/*",
                "openapi-fetch",
                "use-intl",
              ],
              message:
                "packages/core-ts is pure TypeScript: no React, framework or network code (CLAUDE.md).",
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        ...[...NETWORK, "localStorage", "sessionStorage"].map((name) => ({
          name,
          message: "packages/core-ts does no I/O (CLAUDE.md).",
        })),
      ],
      "no-restricted-properties": [
        "error",
        ...STORAGE_PROPERTIES,
        {
          object: "Date",
          property: "now",
          message: "packages/core-ts takes `now` as an argument (CLAUDE.md).",
        },
        {
          object: "performance",
          property: "now",
          message: "packages/core-ts takes `now` as an argument (CLAUDE.md).",
        },
        {
          object: "Math",
          property: "random",
          message: "packages/core-ts is deterministic: callers pass any randomness in (CLAUDE.md).",
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: "packages/core-ts takes `now` as an argument (CLAUDE.md).",
        },
      ],
    },
  },
  // core-ts source imports nothing but its own modules (F02a): an allowlist, so no Node built-in, npm package or
  // test helper (test/golden.ts reads files) can slip in. Tests keep the list above (vitest, ../test/*).
  {
    files: ["packages/core-ts/src/**"],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!\\./)",
              message:
                "packages/core-ts/src imports only its own modules (./…): no packages, Node built-ins or test helpers (CLAUDE.md).",
            },
          ],
        },
      ],
    },
  },

  // Rule 1: nothing server-only in the mini-app (scripts/check-static-export.mjs checks the rest). And the mocks
  // only in mock mode (F01d): msw and @drop/api/mocks* only in src/lib/mocks.ts, which only src/lib/api.ts loads,
  // with import() (this rule checks declarations, not import()), behind a branch a live build drops.
  {
    files: ["apps/miniapp/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: MINIAPP_SERVER_ONLY,
          patterns: [
            {
              group: [
                "msw",
                "msw/*",
                "@drop/api/mocks",
                "@drop/api/mocks/*",
                "@drop/telebirr/mock",
              ],
              message: mocksOnlyLazily,
            },
            { group: ["**/lib/mocks", "./mocks", "@/lib/mocks"], message: mocksOnlyLazily },
            { group: ["**/test/*", "@/test/*"], message: testHelpersOnlyInTests },
            {
              group: ["@drop/live/testing", "@drop/live/testing/*", "@drop/live/validate"],
              message: liveDevToolsOnlyLazily,
            },
            {
              group: ["**/live-demo", "**/live-demo/*", "@/lib/live-demo", "@/lib/live-demo/*"],
              message: demoOnlyLazily,
            },
            {
              group: ["zustand/middleware", "zustand/middleware/*"],
              message: persistOnlyThroughTheWrapper,
            },
          ],
        },
      ],
    },
  },
  // src/lib/mocks.ts, and the mini-app's tests and test helpers (they never ship, F02b), may import the mocks; still
  // nothing server-only.
  // F06e: so may the live room's demo panel (src/lib/live-demo), which only src/lib/api.ts loads lazily and the
  // mock-only src/lib/mocks.ts imports — and it may import the live dev tools' room states (@drop/live/testing).
  {
    files: [
      "apps/miniapp/src/lib/mocks.ts",
      "apps/miniapp/src/lib/live-demo/**",
      "apps/miniapp/**/*.test.{ts,tsx}",
      "apps/miniapp/src/test/**",
    ],
    rules: { "no-restricted-imports": ["error", { paths: MINIAPP_SERVER_ONLY }] },
  },
  // …and no import() of them either, except src/lib/api.ts loading ./mocks behind the mode; nor of the live dev
  // tools, except src/lib/live.tsx loading the validator behind its dev-tools constant (F05b). Tests may.
  {
    files: ["apps/miniapp/**/*.{ts,tsx,mts,js,mjs}"],
    ignores: ["apps/miniapp/**/*.test.{ts,tsx}", "apps/miniapp/src/test/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        MOCKS_IMPORT,
        LIVE_TESTING_IMPORT,
        LIVE_VALIDATE_IMPORT,
        DEMO_IMPORT,
        COMPUTED_IMPORT,
      ],
    },
  },
  {
    files: ["apps/miniapp/**/*.test.{ts,tsx}", "apps/miniapp/src/test/**"],
    rules: { "no-restricted-syntax": ["error", MOCKS_IMPORT] },
  },
  {
    files: ["apps/miniapp/src/lib/api.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            'ImportExpression[source.value=/msw|mocks|telebirr.mock/]:not([source.value="./mocks"])',
          message: mocksOnlyLazily,
        },
        LIVE_TESTING_IMPORT,
        LIVE_VALIDATE_IMPORT,
        {
          selector:
            'ImportExpression[source.value=/live-demo\\//]:not([source.value="./live-demo/panel"])',
          message: demoOnlyLazily,
        },
        COMPUTED_IMPORT,
      ],
    },
  },
  {
    files: ["apps/miniapp/src/lib/live.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        MOCKS_IMPORT,
        LIVE_TESTING_IMPORT,
        DEMO_IMPORT,
        COMPUTED_IMPORT,
      ],
    },
  },
  // packages/live ships in the mini-app: its runtime code never reaches for the mocks (its tests may).
  {
    files: ["packages/live/src/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["msw", "msw/*", "@drop/api/mocks", "@drop/api/mocks/*"],
              message:
                "packages/live ships in the mini-app: the mocks and msw belong in its tests only (F01d).",
            },
          ],
        },
      ],
    },
  },

  // Named exports only, except where a framework needs a default export.
  {
    files: ["apps/**/*.{ts,tsx}", "packages/**/*.{ts,tsx}"],
    rules: { "import/no-default-export": "error" },
  },
  {
    files: [
      "apps/*/app/**/{page,layout,not-found,error,loading,template,default,global-error}.tsx",
      "**/*.config.{ts,mts,js,mjs}",
    ],
    rules: { "import/no-default-export": "off" },
  },
]);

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

export default defineConfig([
  globalIgnores([
    "**/node_modules/**",
    "**/.next/**",
    "**/out/**",
    "**/.turbo/**",
    "**/next-env.d.ts",
    "storybook-static/**",
    "playwright-report/**",
    "test-results/**",
    "e2e/screenshots/**",
    "contracts/**",
    "packages/api/src/schema.d.ts",
    "packages/live/src/ws-types.ts",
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

  // Rule 6, spelled out so the message names the rule.
  {
    files: ["packages/practice/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@drop/api", "@drop/api/*", "@drop/live", "@drop/live/*"], message: rule6 },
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
        ...["fetch", "XMLHttpRequest", "WebSocket", "localStorage", "sessionStorage"].map(
          (name) => ({
            name,
            message: "packages/core-ts does no I/O (CLAUDE.md).",
          }),
        ),
      ],
      "no-restricted-properties": [
        "error",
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

  // Rule 1: nothing server-only in the mini-app (scripts/check-static-export.mjs checks the rest).
  {
    files: ["apps/miniapp/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "next/headers", message: rule1 },
            { name: "next/server", message: rule1 },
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
      "**/.storybook/*.{ts,tsx}",
      "**/*.stories.{ts,tsx}",
    ],
    rules: { "import/no-default-export": "off" },
  },
]);

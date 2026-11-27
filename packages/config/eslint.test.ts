import { ESLint } from "eslint";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Lints snippets as if they lived at real paths in the repo, with the real root config, and checks
// which rule fires. Proves the CLAUDE.md boundaries are enforced, not just written down.
const ROOT = resolve(import.meta.dirname, "../..");
const eslint = new ESLint({ cwd: ROOT });

async function ruleIds(file: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: resolve(ROOT, file) });
  return (result?.messages ?? []).filter((m) => m.severity === 2).map((m) => m.ruleId ?? "fatal");
}

const use = (name: string) => `\nexport const used = ${name};\n`;

describe("package boundaries (CLAUDE.md)", () => {
  it("fails when packages/practice imports @drop/api (F01 AC-4, rule 6)", async () => {
    const ids = await ruleIds(
      "packages/practice/src/engine.ts",
      `import * as api from "@drop/api";${use("api")}`,
    );
    expect(ids).toContain("boundaries/dependencies");
    expect(ids).toContain("no-restricted-imports");
  });

  it("fails when packages/practice imports @drop/live (rule 6)", async () => {
    const ids = await ruleIds(
      "packages/practice/src/engine.ts",
      `import * as live from "@drop/live";${use("live")}`,
    );
    expect(ids).toContain("boundaries/dependencies");
  });

  it("lets packages/practice import core-ts, ui and i18n", async () => {
    const code = `import * as core from "@drop/core-ts";\nimport * as ui from "@drop/ui";\nimport * as i18n from "@drop/i18n";\nexport const used = [core, ui, i18n];\n`;
    expect(await ruleIds("packages/practice/src/engine.ts", code)).toEqual([]);
  });

  it("fails when one app imports the other", async () => {
    const ids = await ruleIds(
      "apps/miniapp/src/x.ts",
      `import * as admin from "../../admin/app/login/SignInPlaceholder";${use("admin")}`,
    );
    expect(ids).toContain("boundaries/dependencies");
  });

  it("fails when a package imports an app", async () => {
    const ids = await ruleIds(
      "packages/ui/src/x.ts",
      `import { ROUTES } from "../../../apps/miniapp/src/routes";${use("ROUTES")}`,
    );
    expect(ids).toContain("boundaries/dependencies");
  });

  it("fails when the admin imports the practice bots", async () => {
    const ids = await ruleIds(
      "apps/admin/app/x.ts",
      `import * as practice from "@drop/practice";${use("practice")}`,
    );
    expect(ids).toContain("boundaries/dependencies");
  });

  it("lets the mini-app import the packages", async () => {
    const code = `import * as api from "@drop/api";\nimport * as ui from "@drop/ui";\nimport { ROUTES } from "@/routes";\nexport const used = [api, ui, ROUTES];\n`;
    expect(await ruleIds("apps/miniapp/src/x.ts", code)).toEqual([]);
  });
});

describe("packages/core-ts is pure", () => {
  it("fails on a React import", async () => {
    expect(
      await ruleIds(
        "packages/core-ts/src/x.ts",
        `import { useState } from "react";${use("useState")}`,
      ),
    ).toContain("no-restricted-imports");
  });

  it("fails on Date.now() and new Date()", async () => {
    const ids = await ruleIds(
      "packages/core-ts/src/x.ts",
      "export const a = Date.now();\nexport const b = new Date();\n",
    );
    expect(ids).toEqual(
      expect.arrayContaining(["no-restricted-properties", "no-restricted-syntax"]),
    );
  });

  it("fails on fetch", async () => {
    expect(
      await ruleIds("packages/core-ts/src/x.ts", `export const get = () => fetch("/x");\n`),
    ).toContain("no-restricted-globals");
  });

  it("imports only its own modules in src: no Node built-in, npm package or test helper (F02a)", async () => {
    for (const source of ["node:fs", "fs", "axios", "dayjs", "../test/golden", "@drop/i18n"]) {
      expect(
        await ruleIds("packages/core-ts/src/x.ts", `import * as m from "${source}";${use("m")}`),
        source,
      ).toContain("no-restricted-imports");
    }
  });

  it("allows its own modules in src, and vitest and the golden reader in tests", async () => {
    expect(
      await ruleIds(
        "packages/core-ts/src/x.ts",
        `import { assertSafeInteger } from "./guards";${use("assertSafeInteger")}`,
      ),
    ).toEqual([]);
    expect(
      await ruleIds(
        "packages/core-ts/src/x.test.ts",
        `import { it } from "vitest";\nimport { readGolden } from "../test/golden";${use("[it, readGolden]")}`,
      ),
    ).toEqual([]);
  });

  it("fails on Math.random()", async () => {
    expect(
      await ruleIds("packages/core-ts/src/x.ts", "export const r = Math.random();\n"),
    ).toContain("no-restricted-properties");
  });

  it("allows a date passed in", async () => {
    expect(
      await ruleIds(
        "packages/core-ts/src/x.ts",
        "export const at = (now: number) => new Date(now);\n",
      ),
    ).toEqual([]);
  });
});

describe("no I/O where it doesn't belong", () => {
  it("fails on localStorage in an app or package (tokens never go there, F02)", async () => {
    expect(
      await ruleIds("packages/api/src/token.ts", `localStorage.setItem("token", "x");\n`),
    ).toContain("no-restricted-globals");
    expect(
      await ruleIds("apps/miniapp/src/lib/x.ts", `window.localStorage.setItem("token", "x");\n`),
    ).toContain("no-restricted-properties");
  });

  it("lets the i18n provider read the cached locale", async () => {
    const code = `export const read = () => window.localStorage.getItem("drop.locale.v2");\n`;
    expect(await ruleIds("packages/i18n/src/provider.tsx", code)).toEqual([]);
  });

  it("lets only the client stores' wrapper persist (ADR-F11), not the stores beside it", async () => {
    const code = `export const read = () => window.localStorage.getItem("drop.devicePrefs.v1");\n`;
    expect(await ruleIds("apps/miniapp/src/state/storage.ts", code)).toEqual([]);
    expect(await ruleIds("apps/miniapp/src/state/device-prefs.ts", code)).toContain(
      "no-restricted-properties",
    );
  });

  it("keeps zustand's persist middleware out of the mini-app: it would write localStorage out of sight", async () => {
    const code = `import { persist } from "zustand/middleware";\nexport const p = persist;\n`;
    expect(await ruleIds("apps/miniapp/src/state/device-prefs.ts", code)).toContain(
      "no-restricted-imports",
    );
    expect(
      await ruleIds(
        "apps/miniapp/src/state/toasts.ts",
        `import { create } from "zustand";\nexport const c = create;\n`,
      ),
    ).toEqual([]);
  });

  it("fails when packages/ui fetches or imports a data library", async () => {
    expect(
      await ruleIds("packages/ui/src/Card.tsx", `export const load = () => fetch("/drops");\n`),
    ).toContain("no-restricted-globals");
    expect(
      await ruleIds(
        "packages/ui/src/Card.tsx",
        `import { useQuery } from "@tanstack/react-query";${use("useQuery")}`,
      ),
    ).toContain("no-restricted-imports");
  });

  it("fails when packages/practice opens a socket, and still names rule 6 for @drop/api", async () => {
    expect(
      await ruleIds(
        "packages/practice/src/bots.ts",
        `export const s = new WebSocket("wss://x");\n`,
      ),
    ).toContain("no-restricted-globals");
    const [result] = await eslint.lintText(`import * as api from "@drop/api";${use("api")}`, {
      filePath: resolve(ROOT, "packages/practice/src/bots.ts"),
    });
    const messages = (result?.messages ?? []).map((m) => m.message).join("\n");
    expect(messages).toContain("CLAUDE.md rule 6");
  });
});

describe("the mocks only in mock mode (F01d)", () => {
  it.each([
    "msw",
    "msw/browser",
    "@drop/api/mocks",
    "@drop/api/mocks/browser",
    "@drop/telebirr/mock",
  ])("the mini-app imports %s only in src/lib/mocks.ts", async (specifier) => {
    const code = `import * as mocks from "${specifier}";${use("mocks")}`;
    expect(await ruleIds("apps/miniapp/app/page.tsx", code)).toContain("no-restricted-imports");
    expect(await ruleIds("apps/miniapp/src/lib/api.ts", code)).toContain("no-restricted-imports");
    expect(await ruleIds("apps/miniapp/src/lib/mocks.ts", code)).not.toContain(
      "no-restricted-imports",
    );
  });

  it.each(["./mocks", "../src/lib/mocks", "@/lib/mocks"])(
    "src/lib/mocks.ts is never imported statically (%s)",
    async (specifier) => {
      const file =
        specifier === "./mocks" ? "apps/miniapp/src/lib/api.ts" : "apps/miniapp/app/providers.tsx";
      const declaration = `import { startMocks } from "${specifier}";${use("startMocks")}`;
      expect(await ruleIds(file, declaration)).toContain("no-restricted-imports");
    },
  );

  it.each(["./mocks", "@/lib/mocks", "@drop/api/mocks/browser", "msw", "@drop/telebirr/mock"])(
    "the mocks are loaded with import() (%s) only from src/lib/api.ts",
    async (specifier) => {
      const lazy = `export const load = () => import("${specifier}");\n`;
      expect(await ruleIds("apps/miniapp/app/providers.tsx", lazy)).toContain(
        "no-restricted-syntax",
      );
      expect(await ruleIds("apps/miniapp/src/features/debug.ts", lazy)).toContain(
        "no-restricted-syntax",
      );
    },
  );

  it("src/lib/api.ts may load ./mocks with import(), and nothing else of the mocks", async () => {
    const ok = `export const load = () => import("./mocks");\n`;
    expect(await ruleIds("apps/miniapp/src/lib/api.ts", ok)).toEqual([]);
    const direct = `export const load = () => import("@drop/api/mocks/browser");\n`;
    expect(await ruleIds("apps/miniapp/src/lib/api.ts", direct)).toContain("no-restricted-syntax");
  });

  it.each(["@drop/api/mocks", "@drop/api/mocks/node", "msw"])(
    "packages/live never imports %s outside its tests (it ships in the mini-app)",
    async (specifier) => {
      const code = `import * as mocks from "${specifier}";${use("mocks")}`;
      expect(await ruleIds("packages/live/src/socket.ts", code)).toContain("no-restricted-imports");
      expect(await ruleIds("packages/live/src/socket.test.ts", code)).not.toContain(
        "no-restricted-imports",
      );
    },
  );

  it.each(["@drop/api/mocks/node", "@drop/telebirr/mock"])(
    "the mini-app's tests and src/test helpers may import %s (they never ship, F02b), still not next/headers",
    async (specifier) => {
      const code = `import * as mocks from "${specifier}";${use("mocks")}`;
      for (const file of [
        "apps/miniapp/src/lib/session.test.ts",
        "apps/miniapp/app/x.test.tsx",
        "apps/miniapp/src/test/app.ts",
      ]) {
        expect(await ruleIds(file, code)).not.toContain("no-restricted-imports");
        expect(
          await ruleIds(file, `import { cookies } from "next/headers";${use("cookies")}`),
        ).toContain("no-restricted-imports");
      }
    },
  );

  it.each(["../../test/app", "@/test/app", "../src/test/app"])(
    "shipping code never imports the test helpers (%s): they import the mocks",
    async (specifier) => {
      const code = `import { memoryStorage } from "${specifier}";${use("memoryStorage")}`;
      expect(await ruleIds("apps/miniapp/src/features/locale/x.ts", code)).toContain(
        "no-restricted-imports",
      );
      expect(await ruleIds("apps/miniapp/app/providers.tsx", code)).toContain(
        "no-restricted-imports",
      );
      expect(await ruleIds("apps/miniapp/src/features/locale/x.test.tsx", code)).not.toContain(
        "no-restricted-imports",
      );
    },
  );

  it("src/lib/mocks.ts still may not import next/headers", async () => {
    const ids = await ruleIds(
      "apps/miniapp/src/lib/mocks.ts",
      `import { cookies } from "next/headers";${use("cookies")}`,
    );
    expect(ids).toContain("no-restricted-imports");
  });
});

describe("static export and exports", () => {
  it("fails when the mini-app imports next/headers (rule 1)", async () => {
    const ids = await ruleIds(
      "apps/miniapp/app/x.tsx",
      `import { cookies } from "next/headers";${use("cookies")}`,
    );
    expect(ids).toContain("no-restricted-imports");
  });

  it("fails on a default export outside pages, layouts and config", async () => {
    expect(
      await ruleIds(
        "packages/ui/src/Button.tsx",
        "export default function Button() { return null; }\n",
      ),
    ).toContain("import/no-default-export");
  });

  it("allows a default export in a Next page", async () => {
    expect(
      await ruleIds(
        "apps/miniapp/app/wallet/page.tsx",
        "export default function Page() { return null; }\n",
      ),
    ).toEqual([]);
  });
});

describe("the live dev tools stay out of a live build (F05b)", () => {
  it.each(["@drop/live/testing", "@drop/live/validate"])(
    "the mini-app never imports %s statically outside its tests",
    async (specifier) => {
      const code = `import * as tools from "${specifier}";${use("tools")}`;
      for (const file of ["apps/miniapp/src/lib/live.tsx", "apps/miniapp/app/providers.tsx"]) {
        expect(await ruleIds(file, code)).toContain("no-restricted-imports");
      }
      expect(await ruleIds("apps/miniapp/src/lib/live.test.tsx", code)).not.toContain(
        "no-restricted-imports",
      );
    },
  );

  it("only src/lib/live.tsx may load @drop/live/validate with import(), and nothing loads the testing helpers", async () => {
    const validate = `export const load = () => import("@drop/live/validate");\n`;
    const testing = `export const load = () => import("@drop/live/testing");\n`;
    expect(await ruleIds("apps/miniapp/src/lib/live.tsx", validate)).toEqual([]);
    expect(await ruleIds("apps/miniapp/src/lib/live.tsx", testing)).toContain(
      "no-restricted-syntax",
    );
    for (const file of ["apps/miniapp/app/providers.tsx", "apps/miniapp/src/lib/api.ts"]) {
      expect(await ruleIds(file, validate)).toContain("no-restricted-syntax");
      expect(await ruleIds(file, testing)).toContain("no-restricted-syntax");
    }
    // The mocks rule still holds in live.tsx.
    expect(
      await ruleIds("apps/miniapp/src/lib/live.tsx", `export const load = () => import("msw");\n`),
    ).toContain("no-restricted-syntax");
  });
});

describe("the live room's demo panel only in mock mode (F06e)", () => {
  it.each(["@drop/api/mocks", "@drop/api/mocks/browser", "@drop/live/testing"])(
    "src/lib/live-demo may import %s (it ships only in a mock build); the rest of the app may not",
    async (specifier) => {
      const code = `import * as tools from "${specifier}";${use("tools")}`;
      expect(await ruleIds("apps/miniapp/src/lib/live-demo/demo.ts", code)).toEqual([]);
      expect(await ruleIds("apps/miniapp/src/lib/live-demo-slot.tsx", code)).toContain(
        "no-restricted-imports",
      );
    },
  );

  it.each([
    ["apps/miniapp/src/lib/api.ts", "./live-demo/panel"],
    ["apps/miniapp/src/lib/live-demo-slot.tsx", "./live-demo/panel"],
    ["apps/miniapp/app/drop/live/page.tsx", "@/lib/live-demo/panel"],
    ["apps/miniapp/app/drop/live/page.tsx", "../../../src/lib/live-demo/panel"],
  ])("%s never imports %s statically", async (file, specifier) => {
    const code = `import { LiveDemoPanel } from "${specifier}";${use("LiveDemoPanel")}`;
    expect(await ruleIds(file, code)).toContain("no-restricted-imports");
  });

  it("…nor from a sibling folder (../live-demo), and no import() with a computed path outside api.ts (review SEC1)", async () => {
    const code = `import { createLiveDemo } from "../live-demo/demo";${use("createLiveDemo")}`;
    expect(await ruleIds("apps/miniapp/src/lib/sub/probe.tsx", code)).toContain(
      "no-restricted-imports",
    );
    const computed = "export const load = () => import(`./live-demo/panel`);\n";
    expect(await ruleIds("apps/miniapp/src/lib/probe.ts", computed)).toContain(
      "no-restricted-syntax",
    );
    const fromName = "export const load = (name: string) => import(name);\n";
    expect(await ruleIds("apps/miniapp/src/features/probe.ts", fromName)).toContain(
      "no-restricted-syntax",
    );
  });

  it("only src/lib/api.ts loads it, with import() of ./live-demo/panel", async () => {
    const lazy = (specifier: string) => `export const load = () => import("${specifier}");\n`;
    expect(await ruleIds("apps/miniapp/src/lib/api.ts", lazy("./live-demo/panel"))).toEqual([]);
    expect(await ruleIds("apps/miniapp/src/lib/api.ts", lazy("./live-demo/demo"))).toContain(
      "no-restricted-syntax",
    );
    for (const file of [
      "apps/miniapp/src/lib/live-demo-slot.tsx",
      "apps/miniapp/app/drop/live/page.tsx",
      "apps/miniapp/src/lib/live.tsx",
    ]) {
      expect(await ruleIds(file, lazy("@/lib/live-demo/panel")), file).toContain(
        "no-restricted-syntax",
      );
    }
    // The mocks rule still holds in api.ts.
    expect(await ruleIds("apps/miniapp/src/lib/api.ts", lazy("msw"))).toContain(
      "no-restricted-syntax",
    );
  });

  it("src/lib/live-demo still may not import next/headers or load the mocks with import()", async () => {
    const file = "apps/miniapp/src/lib/live-demo/panel.tsx";
    expect(
      await ruleIds(file, `import { headers } from "next/headers";${use("headers")}`),
    ).toContain("no-restricted-imports");
    expect(await ruleIds(file, `export const load = () => import("msw");\n`)).toContain(
      "no-restricted-syntax",
    );
  });
});

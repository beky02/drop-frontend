import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, type ViteUserConfig } from "vitest/config";

const setup = fileURLToPath(new URL("./vitest-setup.ts", import.meta.url));

/**
 * Shared Vitest preset: jsdom, Testing Library matchers, React. Packages call it from their own
 * `vitest.config.ts` so tests stay co-located and each package runs on its own under Turbo.
 */
export function dropVitestConfig(overrides: ViteUserConfig = {}): ViteUserConfig {
  return defineConfig({
    plugins: [react()],
    ...overrides,
    test: {
      environment: "jsdom",
      // Lets Testing Library register its automatic cleanup between tests. Tests still import
      // describe/it/expect explicitly (no global types are configured).
      globals: true,
      setupFiles: [setup],
      include: ["src/**/*.test.{ts,tsx}", "app/**/*.test.{ts,tsx}", "*.test.{ts,mts}"],
      restoreMocks: true,
      ...overrides.test,
    },
  });
}

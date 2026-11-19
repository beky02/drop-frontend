import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["*.test.ts"],
    // Each test runs ESLint over the real config with type-aware resolution; the first run is slow.
    testTimeout: 60_000,
  },
});

import { defineConfig } from "vitest/config";

// Root tests: the repo scripts, and the fake live server in e2e/ (F05b). Each package runs its own tests through
// `turbo run test`.
export default defineConfig({
  test: {
    environment: "node",
    include: ["scripts/**/*.test.mjs", "e2e/**/*.test.ts"],
  },
});

import { defineConfig } from "vitest/config";

// Root tests: the repo scripts. Each package runs its own tests through `turbo run test`.
export default defineConfig({
  test: {
    environment: "node",
    include: ["scripts/**/*.test.mjs"],
  },
});

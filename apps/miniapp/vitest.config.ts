import { dropVitestConfig } from "@drop/config/vitest";
import { fileURLToPath } from "node:url";

const shared = fileURLToPath(new URL("../../packages/config/vitest-setup.ts", import.meta.url));
const local = fileURLToPath(new URL("./src/test/setup.ts", import.meta.url));

export default dropVitestConfig({ test: { setupFiles: [shared, local] } });

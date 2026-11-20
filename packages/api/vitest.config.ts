import { dropVitestConfig } from "@drop/config/vitest";

// The client's tests run MSW's Node interceptor against real fetch: no DOM needed.
export default dropVitestConfig({ test: { environment: "node" } });

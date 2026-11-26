// The public area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import * as publicReads from "./public";
import { describeQueries } from "./test-kit";

describeQueries("public", publicReads, {
  dailyRootQuery: (api) => publicReads.dailyRootQuery(api, "2026-11-17"),
});

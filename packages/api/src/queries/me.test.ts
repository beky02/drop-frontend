// The me area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import * as me from "./me";
import { describeQueries } from "./test-kit";

describeQueries("me", me, {
  meQuery: (api) => me.meQuery(api),
  myDropsQuery: (api) => me.myDropsQuery(api, "active"),
  myDropsPagesQuery: (api) => me.myDropsPagesQuery(api, "finished"),
});

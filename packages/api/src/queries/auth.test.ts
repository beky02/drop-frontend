// The auth area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import * as auth from "./auth";
import { describeQueries } from "./test-kit";

describeQueries("auth", auth, {
  checkHandleQuery: (api) => auth.checkHandleQuery(api, "Lidya_7"),
});

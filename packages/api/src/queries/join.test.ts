// The join area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import { FIXTURE_IDS } from "../mocks/fixtures";
import * as join from "./join";
import { describeQueries } from "./test-kit";

describeQueries("join", join, {
  dropMeQuery: (api) => join.dropMeQuery(api, FIXTURE_IDS.galaxy),
});

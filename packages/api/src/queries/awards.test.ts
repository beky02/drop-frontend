// The awards area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import { FIXTURE_IDS } from "../mocks/fixtures";
import * as awards from "./awards";
import { describeQueries } from "./test-kit";

describeQueries("awards", awards, {
  awardQuery: (api) => awards.awardQuery(api, FIXTURE_IDS.won),
});

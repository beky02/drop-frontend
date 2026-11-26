// The bids area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import { FIXTURE_IDS } from "../mocks/fixtures";
import * as bids from "./bids";
import { describeQueries } from "./test-kit";

describeQueries("bids", bids, {
  bidLogQuery: (api) => bids.bidLogQuery(api, FIXTURE_IDS.lost),
});

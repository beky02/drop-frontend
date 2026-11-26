// The drops area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import { FIXTURE_IDS } from "../mocks/fixtures";
import * as drops from "./drops";
import { describeQueries } from "./test-kit";

describeQueries("drops", drops, {
  dropsQuery: (api) => drops.dropsQuery(api, "live", true),
  dropQuery: (api) => drops.dropQuery(api, FIXTURE_IDS.lgTv, true),
  shareQuery: (api) => drops.shareQuery(api, FIXTURE_IDS.lgTv, "en"),
  resultQuery: (api) => drops.resultQuery(api, FIXTURE_IDS.lost, true),
});

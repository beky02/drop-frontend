// The winners area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import * as winners from "./winners";
import { describeQueries } from "./test-kit";

describeQueries("winners", winners, {
  winnersQuery: (api) => winners.winnersQuery(api),
});

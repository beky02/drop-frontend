// The wallet area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import * as wallet from "./wallet";
import { describeQueries } from "./test-kit";

describeQueries("wallet", wallet, {
  walletQuery: (api) => wallet.walletQuery(api),
  ledgerPagesQuery: (api) => wallet.ledgerPagesQuery(api, { group: "BID", q: "DRP" }),
});

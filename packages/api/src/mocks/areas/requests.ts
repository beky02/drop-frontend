// The request each operation's default answer is checked with in contract.test.ts: every area's REQUESTS, all 14
// listed, so a task adds its rows in its own area's requests.ts.
import type { UserOperation } from "../operations";
import * as auth from "./auth/requests";
import * as awards from "./awards/requests";
import * as bids from "./bids/requests";
import * as config from "./config/requests";
import * as drops from "./drops/requests";
import * as join from "./join/requests";
import * as live from "./live/requests";
import * as me from "./me/requests";
import * as notifications from "./notifications/requests";
import * as polls from "./polls/requests";
import * as publicReads from "./public/requests";
import type { Send } from "./request-kit";
import * as support from "./support/requests";
import * as wallet from "./wallet/requests";
import * as winners from "./winners/requests";

export const REQUESTS: Record<UserOperation, Send> = {
  ...auth.REQUESTS,
  ...me.REQUESTS,
  ...drops.REQUESTS,
  ...join.REQUESTS,
  ...bids.REQUESTS,
  ...wallet.REQUESTS,
  ...awards.REQUESTS,
  ...support.REQUESTS,
  ...live.REQUESTS,
  ...publicReads.REQUESTS,
  ...config.REQUESTS,
  ...winners.REQUESTS,
  ...notifications.REQUESTS,
  ...polls.REQUESTS,
};

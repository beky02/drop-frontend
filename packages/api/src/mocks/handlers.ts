// One typed MSW handler per user-facing operation (openapi-msw over the generated `paths`): the path, its
// params, query and body, and every `response(status).json(body)` are checked against the contract at compile
// time; contract.test.ts checks the answers again at runtime. The mock plays the server, but is not the engine:
// it decides only what a contract field or description implies (plan.md, decision 6); limits, breaks, late
// bids and flags come from scenarios. Each area's handlers are in mocks/areas/<area>/handlers.ts, all 14 listed.
import type { HttpHandler } from "msw";
import * as auth from "./areas/auth/handlers";
import * as awards from "./areas/awards/handlers";
import * as bids from "./areas/bids/handlers";
import * as config from "./areas/config/handlers";
import * as drops from "./areas/drops/handlers";
import { build } from "./areas/index";
import * as join from "./areas/join/handlers";
import { createHandlerKit } from "./areas/kit";
import * as live from "./areas/live/handlers";
import * as me from "./areas/me/handlers";
import * as notifications from "./areas/notifications/handlers";
import * as polls from "./areas/polls/handlers";
import * as publicReads from "./areas/public/handlers";
import * as support from "./areas/support/handlers";
import * as wallet from "./areas/wallet/handlers";
import * as winners from "./areas/winners/handlers";
import type { UserOperation } from "./operations";
import type { MockContext } from "./respond";

export function createHandlers(ctx: MockContext): Record<UserOperation, HttpHandler> {
  const kit = createHandlerKit(ctx);
  return {
    ...build(auth.createHandlers, kit),
    ...build(me.createHandlers, kit),
    ...build(drops.createHandlers, kit),
    ...build(join.createHandlers, kit),
    ...build(bids.createHandlers, kit),
    ...build(wallet.createHandlers, kit),
    ...build(awards.createHandlers, kit),
    ...build(support.createHandlers, kit),
    ...build(live.createHandlers, kit),
    ...build(publicReads.createHandlers, kit),
    ...build(config.createHandlers, kit),
    ...build(winners.createHandlers, kit),
    ...build(notifications.createHandlers, kit),
    ...build(polls.createHandlers, kit),
  };
}

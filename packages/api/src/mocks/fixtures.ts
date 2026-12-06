// The mock server's starting state: every area's part of the design's sample data (mocks/areas/<area>/fixtures.ts),
// all 14 listed, built from one shared story (areas/sample.ts) at an injected `now`, so every countdown is relative
// to the test's clock. A task adds its sample data in its own area's fixtures.ts.
import * as auth from "./areas/auth/fixtures";
import * as awards from "./areas/awards/fixtures";
import * as bids from "./areas/bids/fixtures";
import * as config from "./areas/config/fixtures";
import * as drops from "./areas/drops/fixtures";
import { build } from "./areas/index";
import * as join from "./areas/join/fixtures";
import * as live from "./areas/live/fixtures";
import * as me from "./areas/me/fixtures";
import * as notifications from "./areas/notifications/fixtures";
import * as polls from "./areas/polls/fixtures";
import * as publicReads from "./areas/public/fixtures";
import { createSample } from "./areas/sample";
import * as support from "./areas/support/fixtures";
import * as wallet from "./areas/wallet/fixtures";
import * as winners from "./areas/winners/fixtures";

export { FIXTURE_IDS, OWN_PHONE } from "./areas/sample";
export { CONSENT_VERSION, consentRequiredOf } from "./areas/me/fixtures";
export { PLACEHOLDER_IMAGE_BASE, placeholderImageSvg } from "./areas/drops/fixtures";
export { POLL_IDS } from "./areas/polls/fixtures";
export type { MyDrop } from "./areas/join/fixtures";
export type { LedgerRow } from "./areas/wallet/fixtures";

export function createFixtures(nowDate: Date) {
  const sample = createSample(nowDate);
  return {
    ...build(auth.createFixtures, sample),
    ...build(me.createFixtures, sample),
    ...build(drops.createFixtures, sample),
    ...build(join.createFixtures, sample),
    ...build(bids.createFixtures, sample),
    ...build(wallet.createFixtures, sample),
    ...build(awards.createFixtures, sample),
    ...build(support.createFixtures, sample),
    ...build(live.createFixtures, sample),
    ...build(publicReads.createFixtures, sample),
    ...build(config.createFixtures, sample),
    ...build(winners.createFixtures, sample),
    ...build(notifications.createFixtures, sample),
    ...build(polls.createFixtures, sample),
  };
}

export type Fixtures = ReturnType<typeof createFixtures>;

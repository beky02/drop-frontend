// The sample user, Selam_42: profile, consent, preferences and limits.
import type { components } from "../../../schema";
import { createFixtures as createAwardsFixtures } from "../awards/fixtures";
import { dropCode } from "../drops/fixtures";
import { createFixtures as createJoinFixtures } from "../join/fixtures";
import { ETB, FIXTURE_IDS, OWN_PHONE, sum, type Sample } from "../sample";

type S = components["schemas"];

/**
 * The rules version the mock server expects (`Me.currentConsentVersion`): the one the mini-app's consent screen
 * ships (contract 0.2.0). The sample user has accepted it; a first-time user (`consentVersion: null`) has not.
 */
export const CONSENT_VERSION = "2026-11-19";

/** `Me.consentRequired`, as the contract defines it: true while `consentVersion` ≠ `currentConsentVersion`. */
export const consentRequiredOf = (me: Pick<S["Me"], "consentVersion" | "currentConsentVersion">) =>
  me.consentVersion !== me.currentConsentVersion;

export function createFixtures(sample: Sample) {
  // Today's and this month's spend are what the user spent in the drops they joined (join's sample registrations).
  const { myDrops } = createJoinFixtures(sample);
  const claim = createAwardsFixtures(sample).claims[FIXTURE_IDS.won]!;
  const me: S["Me"] = {
    userId: FIXTURE_IDS.user,
    handle: "Selam_42",
    displayName: "Selam Tesfaye",
    phoneMasked: "+251 9•• ••• •42",
    kycLevel: 1,
    consentVersion: CONSENT_VERSION,
    consentRequired: false,
    currentConsentVersion: CONSENT_VERSION,
    preferences: {
      locale: "en",
      showMaskedPhone: false,
      remindersEnabled: true,
      smsReminders: false,
      newDropAlerts: false,
    },
    limits: {
      dailyLimitSantim: ETB(300),
      monthlyLimitSantim: ETB(2000),
      todaySpentSantim: myDrops[FIXTURE_IDS.galaxy]!.spentSantim,
      monthSpentSantim: sum(Object.values(myDrops).map((mine) => mine.spentSantim)),
      pendingDailyLimitSantim: null,
      pendingMonthlyLimitSantim: null,
      pendingEffectiveAt: null,
    },
    breakUntil: null,
    excludedUntil: null,
    // Paid bids only (ADR-F09): no tokens. The contract still requires the field (request 018).
    freeTokens: 0,
    // 0.13.0 (B20, B22): her own number's last three digits (her screens only, O15), a phone login, Home's numbers.
    phoneMaskedOwn: `+251 9•• ••• ${OWN_PHONE.slice(-3)}`,
    verification: "SMS",
    stats: { dropsJoined: Object.keys(myDrops).length, wins: 1, monthWins: 1 },
    onboarding: { dropJoined: true, checklistHidden: false },
    // D1's prize, not yet claimed (awards' sample claim). As served, GET /me derives it from the claims (handlers.ts
    // `pendingClaimOf`, 0.13.26); this is its starting value.
    pendingClaim: {
      dropId: claim.dropId,
      code: dropCode(claim.dropId),
      productName: "Galaxy A17",
      status: "UNCLAIMED",
      claimDeadline: claim.claimDeadline,
    },
    entryFeeAcknowledged: true,
    unreadNotifications: 0,
    // 0.13.26 (B22d): never renamed, so the 30 days don't run: allowed now (GET /me serves the later of this and now).
    handleChangeableAt: sample.at(0),
  };
  return { me };
}

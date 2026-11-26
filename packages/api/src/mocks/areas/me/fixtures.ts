// The sample user, Selam_42: profile, consent, preferences and limits.
import type { components } from "../../../schema";
import { createFixtures as createJoinFixtures } from "../join/fixtures";
import { ETB, FIXTURE_IDS, sum, type Sample } from "../sample";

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
  };
  return { me };
}

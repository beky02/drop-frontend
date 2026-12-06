// The sample user, Selam_42: profile, consent, preferences and limits.
import type { components } from "../../../schema";
import { createFixtures as createAwardsFixtures } from "../awards/fixtures";
import { createFixtures as createDropsFixtures, dropCode } from "../drops/fixtures";
import { createFixtures as createJoinFixtures } from "../join/fixtures";
import { ETB, FIXTURE_IDS, HOUR, OWN_PHONE, sum, type Sample } from "../sample";

type S = components["schemas"];

/**
 * The rules version the mock server expects (`Me.currentConsentVersion`): the one the mini-app's consent screen
 * ships (contract 0.2.0). The sample user has accepted it; a first-time user (`consentVersion: null`) has not.
 */
export const CONSENT_VERSION = "2026-11-19";

/** `Me.consentRequired`, as the contract defines it: true while `consentVersion` ≠ `currentConsentVersion`. */
export const consentRequiredOf = (me: Pick<S["Me"], "consentVersion" | "currentConsentVersion">) =>
  me.consentVersion !== me.currentConsentVersion;

/**
 * The user as the mock stores them: `Me` without what GET /me derives as it answers (the claim not ended; 0.13.44 the
 * vote in the poll shown now, from the polls area).
 */
export type StoredMe = Omit<S["Me"], "pendingClaim" | "openPollChoice">;

/** The calendar month in Addis Ababa (UTC+3, no daylight saving) of an instant: `2026-11`. */
const addisMonth = (iso: string) => new Date(Date.parse(iso) + 3 * HOUR).toISOString().slice(0, 7);

export function createFixtures(sample: Sample) {
  // Today's and this month's spend are what the user spent in the drops they joined (join's sample registrations).
  const { myDrops } = createJoinFixtures(sample);
  const claim = createAwardsFixtures(sample).claims[FIXTURE_IDS.won]!;
  // Her wins are the sample's won results; `monthWins` those closed in this Addis month by the sample's clock (B22e;
  // F47b, review C3): the won drop closed 3 days ago, so early in a month it counts for the last one.
  const won = Object.values(createDropsFixtures(sample).results).filter(
    (result) => result.mine?.won,
  );
  const thisMonth = addisMonth(sample.at(0));
  // `pendingClaim` isn't stored: GET /me derives it from the claims (handlers.ts `pendingClaimOf`, 0.13.26), so a test
  // clears a prize through the claims, never by writing it here (review Q4).
  const me: StoredMe = {
    userId: FIXTURE_IDS.user,
    handle: "Selam_42",
    // A phone account, as every phase-1 account is (the PM, 29 Nov 2026; 0.13.26: SMS, no KYC name). A phase-2 test
    // that needs telebirr's KYC name sets it (and `verification: "TELEBIRR_KYC"`).
    displayName: null,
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
      homeChecklistHidden: false, // 0.13.29 (B22e): required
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
    stats: {
      dropsJoined: Object.keys(myDrops).length,
      wins: won.length,
      monthWins: won.filter(
        (result) => result.closedAt && addisMonth(result.closedAt) === thisMonth,
      ).length,
    },
    onboarding: { dropJoined: true, checklistHidden: false },
    entryFeeAcknowledged: true,
    unreadNotifications: 0,
    // 0.13.26 (B22d): never renamed, so the 30 days don't run: allowed now (GET /me serves the later of this and now).
    handleChangeableAt: sample.at(0),
  };
  return { me };
}

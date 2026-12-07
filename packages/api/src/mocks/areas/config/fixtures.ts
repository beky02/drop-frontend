// `GET /config` (0.13.1, served from B18): the mock's default answer, phase 1 (phone login, demo money, safer play
// off). F25 reads it at boot and makes it switchable; here it only has to be the contract's shape.
import type { components } from "../../../schema";
import { CONSENT_VERSION } from "../me/fixtures";
import { ETB, LADDER, sum } from "../sample";

type S = components["schemas"];

// The mini-app's own pages (F61), in the shape drop-backend's render.yaml serves them: `<the app's host>/legal/<page>?lang=…`.
const URLS = (page: string) => ({
  am: `https://drop.test/legal/${page}?lang=am`,
  en: `https://drop.test/legal/${page}?lang=en`,
});

/** The mock's `/config` (F25): state, so a test (or the tab's preset) can flip a flag, `money.demo` or `minAppBuild`. */
export const createFixtures = () => ({ config: defaultConfig() });

/** A fresh copy each time: a test that changes the answer never changes the next one's. */
/**
 * drop-backend's text rules as `/config` serves them (app/core/text_rules.py, contract 0.13.4): Latin `A-Za-z`, and
 * the Ethiopic letters below; a handle is one script, starts with a letter, 3–16 long, at most 5 digits; a claim name
 * is 3–60 letters, spaces and . ' -, starting with a letter.
 */
export const ETHIOPIC =
  "ሀ-ቈቊ-ቍቐ-ቖቘቚ-ቝበ-ኈኊ-ኍነ-ኰኲ-ኵኸ-ኾዀዂ-ዅወ-ዖዘ-ጐጒ-ጕጘ-ፚᎀ-ᎏⶀ-ⶖⶠ-ⶦⶨ-ⶮⶰ-ⶶⶸ-ⶾⷀ-ⷆⷈ-ⷎⷐ-ⷖⷘ-ⷞꬁ-ꬆꬉ-ꬎꬑ-ꬖꬠ-ꬦꬨ-ꬮ";
export const LATIN = "A-Za-z";
const HANDLE_PATTERN = `^(?!(?:[^0-9]*[0-9]){6})(?:[${LATIN}][${LATIN}0-9_]{2,15}|[${ETHIOPIC}][${ETHIOPIC}0-9_]{2,15})$`;
const CLAIM_NAME_PATTERN = `^[${LATIN}${ETHIOPIC}][${LATIN}${ETHIOPIC} .'\\-]{2,59}$`;

export const defaultConfig = (): S["Config"] => ({
  flags: {
    otpLogin: true,
    telebirrLogin: false,
    topup: false,
    paidBidding: true,
    saferPlay: false,
  },
  money: { demo: true },
  consent: {
    currentVersion: CONSENT_VERSION,
    termsUrl: URLS("terms"),
    privacyUrl: URLS("privacy"),
  },
  phone: { countryCode: "+251", nationalLength: 9, leadingDigits: ["7", "9"] },
  otp: { codeLength: 6, ttlS: 300, resendAfterS: 60, maxTries: 3, lockoutS: 600, voice: false },
  handle: { minLength: 3, maxLength: 16, pattern: HANDLE_PATTERN },
  claimName: { minLength: 3, maxLength: 60, pattern: CLAIM_NAME_PATTERN },
  bid: { decisionCeilingMs: 3000 },
  live: { minPingIntervalMs: 2000 },
  // The owner, 7 Dec 2026 (request 027, F90): "use dummy support telegram link for now", to swap before real users.
  support: {
    phone: "+251 11 000 0000",
    callsFrom: "+251 11 000 0001",
    chatUrl: "https://t.me/drop_support_placeholder",
  },
  links: { webHost: "drop.test", shareHost: "drop.test" },
  defaultDrop: {
    entryFeeSantim: ETB(10),
    ladderSantim: [...LADDER],
    // The contract's five defaults (`Phase.kind`): "Last call" 0:10 from 60 min (B26, served as pending).
    phases: [
      { fromS: 0, resetS: 300, kind: "WARMUP" },
      { fromS: 1200, resetS: 180, kind: "HEATING" },
      { fromS: 2100, resetS: 60, kind: "HOT" },
      { fromS: 2700, resetS: 30, kind: "FINAL" },
      { fromS: 3600, resetS: 10, kind: "LAST" },
    ],
    maxSpendSantim: ETB(10) + sum(LADDER),
  },
  // 0.13.41 (B33): launch mode off by default, counts shown from 50 when it's on (the contract's defaults).
  display: { launchMode: false, minPlayersToShow: 50 },
  minAppBuild: 1,
});

// What the app assumes until `/config` answers, or when it can't be read (F25): phase 1 — phone login, demo money, no
// telebirr login, no top-ups, no safer play (the owner, 25 Nov 2026) — and the rest as the contract describes it.
// Never a reason to reload (`minAppBuild` 0). No `defaultDrop`: that is the admin console's starting point for a new
// drop, and the mini-app takes every fee, ladder and max spend from the drop itself.
import type { AppSettings } from "./use-config";

/**
 * drop-backend's text rules as `/config` serves them (app/core/text_rules.py, contract 0.13.4): Latin `A-Za-z`, and
 * the Ethiopic letters below; a handle is one script, starts with a letter, 3–16 long, at most 5 digits; a claim name
 * is 3–60 letters, spaces and . ' -, starting with a letter.
 */
const ETHIOPIC =
  "ሀ-ቈቊ-ቍቐ-ቖቘቚ-ቝበ-ኈኊ-ኍነ-ኰኲ-ኵኸ-ኾዀዂ-ዅወ-ዖዘ-ጐጒ-ጕጘ-ፚᎀ-ᎏⶀ-ⶖⶠ-ⶦⶨ-ⶮⶰ-ⶶⶸ-ⶾⷀ-ⷆⷈ-ⷎⷐ-ⷖⷘ-ⷞꬁ-ꬆꬉ-ꬎꬑ-ꬖꬠ-ꬦꬨ-ꬮ";
const LATIN = "A-Za-z";
const HANDLE_PATTERN = `^(?!(?:[^0-9]*[0-9]){6})(?:[${LATIN}][${LATIN}0-9_]{2,15}|[${ETHIOPIC}][${ETHIOPIC}0-9_]{2,15})$`;
const CLAIM_NAME_PATTERN = `^[${LATIN}${ETHIOPIC}][${LATIN}${ETHIOPIC} .'\\-]{2,59}$`;

export const FALLBACK_CONFIG: AppSettings = {
  flags: {
    otpLogin: true,
    telebirrLogin: false,
    topup: false,
    paidBidding: true,
    saferPlay: false,
  },
  money: { demo: true },
  consent: {
    currentVersion: "2026-11-19",
    // The app's own pages on whatever host serves it (F70, from F61), as drop-backend's config sends them.
    termsUrl: { am: "/legal/terms?lang=am", en: "/legal/terms?lang=en" },
    privacyUrl: { am: "/legal/privacy?lang=am", en: "/legal/privacy?lang=en" },
  },
  phone: { countryCode: "+251", nationalLength: 9, leadingDigits: ["7", "9"] },
  otp: { codeLength: 6, ttlS: 300, resendAfterS: 60, maxTries: 3, lockoutS: 600, voice: false },
  handle: { minLength: 3, maxLength: 16, pattern: HANDLE_PATTERN },
  claimName: { minLength: 3, maxLength: 60, pattern: CLAIM_NAME_PATTERN },
  bid: { decisionCeilingMs: 3000 },
  live: { minPingIntervalMs: 2000 },
  // No number until `/config` answers: a screen shows support numbers from the server only (`fromServer`).
  support: { phone: "", callsFrom: "", chatUrl: null },
  links: { webHost: "app.drop.et", shareHost: "s.drop.et" }, // the contract's examples
  // 0.13.41 (B33): the contract's defaults, launch mode off and counts from 50.
  display: { launchMode: false, minPlayersToShow: 50 },
  minAppBuild: 0,
};

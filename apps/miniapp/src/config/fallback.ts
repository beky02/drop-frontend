// What the app assumes until `/config` answers, or when it can't be read (F25): phase 1 — phone login, demo money, no
// telebirr login, no top-ups, no safer play (the owner, 25 Nov 2026) — and the rest as the contract describes it.
// Never a reason to reload (`minAppBuild` 0). No `defaultDrop`: that is the admin console's starting point for a new
// drop, and the mini-app takes every fee, ladder and max spend from the drop itself.
import type { AppSettings } from "./use-config";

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
    termsUrl: { am: "https://drop.et/am/terms", en: "https://drop.et/en/terms" },
    privacyUrl: { am: "https://drop.et/am/privacy", en: "https://drop.et/en/privacy" },
  },
  phone: { countryCode: "+251", nationalLength: 9, leadingDigits: ["7", "9"] },
  otp: { codeLength: 6, ttlS: 300, resendAfterS: 60, maxTries: 3, lockoutS: 600, voice: false },
  handle: {
    minLength: 3,
    maxLength: 16,
    pattern: "^[A-Za-z\\u1200-\\u137F][A-Za-z0-9_\\u1200-\\u137F]*$",
  },
  claimName: { minLength: 2, maxLength: 60, pattern: "^[^\\u0000-\\u001F]+$" },
  bid: { decisionCeilingMs: 3000 },
  live: { minPingIntervalMs: 2000 },
  support: { phone: "+251 11 000 0000", callsFrom: "08:00–20:00", chatUrl: null },
  links: { webHost: "drop.et", shareHost: "drop.et" },
  minAppBuild: 0,
};

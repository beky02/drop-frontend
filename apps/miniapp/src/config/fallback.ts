// What the app assumes until `/config` answers, or when it can't be read (F25): phase 1 — phone login, demo money, no
// telebirr login, no top-ups, no safer play (the owner, 25 Nov 2026) — and the rest as the contract's example. Never a
// reason to reload (`minAppBuild` 0).
import type { AppConfig } from "@drop/api";

export const FALLBACK_CONFIG: AppConfig = {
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
  defaultDrop: {
    entryFeeSantim: 1000,
    ladderSantim: [200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000],
    phases: [
      { fromS: 0, resetS: 300, kind: "WARMUP" },
      { fromS: 1200, resetS: 180, kind: "HEATING" },
      { fromS: 2100, resetS: 60, kind: "HOT" },
      { fromS: 2700, resetS: 30, kind: "FINAL" },
      { fromS: 3600, resetS: 10, kind: "LAST" },
    ],
    maxSpendSantim: 16800,
  },
  minAppBuild: 0,
};

// `GET /config` (0.13.1, served from B18): the mock's default answer, phase 1 (phone login, demo money, safer play
// off). F25 reads it at boot and makes it switchable; here it only has to be the contract's shape.
import type { components } from "../../../schema";
import { CONSENT_VERSION } from "../me/fixtures";
import { ETB, LADDER, sum } from "../sample";

type S = components["schemas"];

const URLS = (page: string) => ({
  am: `https://drop.test/am/${page}`,
  en: `https://drop.test/en/${page}`,
});

export const createFixtures = () => ({});

/** A fresh copy each time: a test that changes the answer never changes the next one's. */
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
  handle: {
    minLength: 3,
    maxLength: 20,
    pattern: "^[\\u0041-\\u005a\\u0061-\\u007a\\u0030-\\u0039_]+$",
  },
  claimName: { minLength: 2, maxLength: 60, pattern: "^[^\\u0000-\\u001f]+$" },
  bid: { decisionCeilingMs: 3000 },
  live: { minPingIntervalMs: 2000 },
  support: { phone: "+251 11 000 0000", callsFrom: "08:00–20:00", chatUrl: null },
  links: { webHost: "drop.test", shareHost: "drop.test" },
  defaultDrop: {
    entryFeeSantim: ETB(10),
    ladderSantim: [...LADDER],
    phases: [
      { fromS: 0, resetS: 300, kind: "WARMUP" },
      { fromS: 1200, resetS: 180, kind: "HEATING" },
      { fromS: 2100, resetS: 60, kind: "HOT" },
      { fromS: 2700, resetS: 30, kind: "FINAL" },
    ],
    maxSpendSantim: ETB(10) + sum(LADDER),
  },
  minAppBuild: 1,
});

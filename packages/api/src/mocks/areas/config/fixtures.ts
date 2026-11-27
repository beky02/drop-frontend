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

/** The mock's `/config` (F25): state, so a test (or the tab's preset) can flip a flag, `money.demo` or `minAppBuild`. */
export const createFixtures = () => ({ config: defaultConfig() });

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
  // 0.13.4's rule: 3–16, Latin or Ethiopic letters, digits and `_`, starting with a letter (the server checks the
  // rest: one script, at most 5 digits, the blocked list).
  handle: {
    minLength: 3,
    maxLength: 16,
    pattern: "^[A-Za-z\\u1200-\\u137F][A-Za-z0-9_\\u1200-\\u137F]*$",
  },
  claimName: { minLength: 2, maxLength: 60, pattern: "^[^\\u0000-\\u001f]+$" },
  bid: { decisionCeilingMs: 3000 },
  live: { minPingIntervalMs: 2000 },
  support: { phone: "+251 11 000 0000", callsFrom: "08:00–20:00", chatUrl: null },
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
  minAppBuild: 1,
});

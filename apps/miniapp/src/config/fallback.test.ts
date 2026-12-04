// F70 (from F61): when `/config` can't be read, the Terms and Privacy links still open the app's own pages, on whatever
// host serves it, in the form drop-backend's config sends (`/legal/<page>?lang=<locale>`).
import { describe, expect, it } from "vitest";
import { safeHttps } from "../features/me/safe-https";
import { FALLBACK_CONFIG } from "./fallback";

describe("the fallback config's legal links (F70)", () => {
  it("are this host's /legal pages, in each language", () => {
    expect(FALLBACK_CONFIG.consent.termsUrl).toEqual({
      am: "/legal/terms?lang=am",
      en: "/legal/terms?lang=en",
    });
    expect(FALLBACK_CONFIG.consent.privacyUrl).toEqual({
      am: "/legal/privacy?lang=am",
      en: "/legal/privacy?lang=en",
    });
  });

  it("are shown as links (a same-origin path passes the links' guard)", () => {
    for (const urls of [FALLBACK_CONFIG.consent.termsUrl, FALLBACK_CONFIG.consent.privacyUrl])
      for (const url of Object.values(urls)) expect(safeHttps(url)).toBe(url);
  });
});

// F02c review Q6: the version sent with POST /me/consent names the exact A1 text. A copy change (the native
// copywriter's Amharic review included) without a new version — agreed with drop-backend — fails here.
import { I18nProvider, LOCALES, useT, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { CONSENT_TEXT_KEYS, CONSENT_VERSION } from "./consent-version";

/** The fingerprint of the consent text each version names. A new version adds a row; rows are never edited. */
const TEXT_OF_VERSION: Record<string, string> = {
  "2026-11-19": "4805032d",
};

/** The consent messages as A1 renders them, in one language. */
function consentText(locale: Locale) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <I18nProvider messages={ALL_NAMESPACES} locale={locale}>
      {children}
    </I18nProvider>
  );
  const { result } = renderHook(
    () => {
      const t = useT("welcome");
      return CONSENT_TEXT_KEYS.map((key) => t(key));
    },
    { wrapper },
  );
  return result.current;
}

/** FNV-1a (32 bit) over the consent messages in every language, in key order. */
function fingerprint(texts: string[][]) {
  let hash = 0x811c9dc5;
  for (const char of JSON.stringify(texts)) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

describe("CONSENT_VERSION", () => {
  it("names the A1 text the user consents to: change the copy, the version and drop-backend's setting together", () => {
    const texts = LOCALES.map(consentText);
    for (const text of texts) {
      expect(text.every((message) => message.length > 0 && !message.startsWith("welcome."))).toBe(
        true,
      );
    }
    expect(fingerprint(texts)).toBe(TEXT_OF_VERSION[CONSENT_VERSION]);
  });
});

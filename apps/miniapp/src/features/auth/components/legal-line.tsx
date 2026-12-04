"use client";

import type { ApiClient } from "@drop/api";
import { useLocale, useT, type Locale } from "@drop/i18n";
import { useConfig } from "../../../config/use-config";
import { safeLinkHref } from "../../../lib/safe-link";

/**
 * The auth screens' legal line (the V2Auth boards): "18+ only. By continuing you accept the Terms · Privacy", the two
 * `/config` links for the locale, `https:` only (anything else is plain text), in a new tab, each a 48 px target.
 * `linksOnly`: just "Terms · Privacy", for sign up, whose 18+ checkbox already says what is accepted (F70b, the owner,
 * 4 Dec 2026: "Links only").
 */
export function LegalLine({ api, linksOnly = false }: { api: ApiClient; linksOnly?: boolean }) {
  const t = useT("auth");
  const locale = useLocale() as Locale;
  const config = useConfig(api);
  const link = (url: string | undefined, text: string) => {
    const href = safeLinkHref(url);
    return href ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="-mx-s-3 inline-flex min-h-tap-min items-center px-s-3 align-middle font-bold text-link focus-ring"
      >
        {text}
      </a>
    ) : (
      <span className="font-bold">{text}</span>
    );
  };
  return (
    <p className="text-center text-micro text-text-3">
      {linksOnly ? null : <>{t("legal")} </>}
      {/* The two links stay together: a line that wraps breaks before them, never between them. */}
      <span className="whitespace-nowrap">
        {/* The "·" keeps the links' 48 px boxes apart (each reaches 8 px past its word; F72, F70b D1). */}
        {link(config.consent.termsUrl[locale], t("terms"))}{" "}
        <span aria-hidden="true" className="mx-s-2">
          ·
        </span>{" "}
        {link(config.consent.privacyUrl[locale], t("privacy"))}
      </span>
    </p>
  );
}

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
  /**
   * Each link's 48 px box reaches 8 px past its word on the outside and 6 px toward the "·", so the two boxes don't meet
   * and the English line still fits 360 px on one line (F12i D1: F72's 12 px around the "·" wrapped it).
   */
  const reach = { start: "-ml-s-3 pl-s-3 -mr-s-2 pr-s-2", end: "-ml-s-2 pl-s-2 -mr-s-3 pr-s-3" };
  const link = (url: string | undefined, text: string, side: keyof typeof reach) => {
    const href = safeLinkHref(url);
    return href ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`${reach[side]} inline-flex min-h-tap-min items-center align-middle font-bold text-link focus-ring`}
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
        {/* The "·" and its 1 px keep the links' boxes apart (F72, F70b D1; F12i D1). */}
        {link(config.consent.termsUrl[locale], t("terms"), "start")}{" "}
        <span aria-hidden="true" className="mx-px">
          ·
        </span>{" "}
        {link(config.consent.privacyUrl[locale], t("privacy"), "end")}
      </span>
    </p>
  );
}

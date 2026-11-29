"use client";

import type { Locale } from "@drop/i18n";
import { useT } from "@drop/i18n";
import { ChevronLeftIcon } from "@drop/ui";
import Link from "next/link";
import { LanguageToggle } from "./language-toggle";

/**
 * The auth screens' top bar (the V2Auth boards): back where there is one (a 48 px link named "Back"), the language
 * toggle on the right. 56 px; the screen's own title follows below it.
 */
export function AuthTopBar({
  backTo,
  onLocale,
  disabled = false,
}: {
  backTo?: `/${string}`;
  onLocale: (locale: Locale) => void;
  disabled?: boolean;
}) {
  const common = useT("common");
  const t = useT("auth");
  return (
    <div className="flex h-14 items-center justify-between pr-s-7 pl-s-1">
      {backTo ? (
        <Link
          href={backTo}
          aria-label={common("back")}
          className="flex min-h-tap-min min-w-tap-min items-center justify-center rounded-pill text-indigo focus-ring"
        >
          <ChevronLeftIcon />
        </Link>
      ) : (
        <span aria-hidden="true" />
      )}
      <LanguageToggle label={t("language")} onChange={onLocale} disabled={disabled} />
    </div>
  );
}

"use client";

import { LOCALES, useLocale, type Locale } from "@drop/i18n";

/** Each language in its own script: the toggle names them the same in either locale (the board's አማ | EN). */
const SHORT: Record<Locale, string> = { am: "አማ", en: "EN" };

/**
 * The auth screens' language toggle (the boards V2Auth and V2AuthProfile): one radio per language on the segmented
 * track, the chosen one raised. Each radio is a 48 × 48 px hit area at least, around its 32 px pill (rule 10).
 */
export function LanguageToggle({
  label,
  onChange,
  disabled = false,
}: {
  label: string;
  onChange: (locale: Locale) => void;
  disabled?: boolean;
}) {
  const current = useLocale() as Locale;
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-chip bg-line-soft px-[3px]">
      {LOCALES.map((locale) => {
        const on = locale === current;
        return (
          <button
            key={locale}
            type="button"
            role="radio"
            aria-checked={on}
            aria-disabled={disabled || undefined}
            lang={locale}
            onClick={() => {
              if (!disabled && !on) onChange(locale);
            }}
            className="flex min-h-tap-min min-w-tap-min items-center justify-center rounded-chip focus-ring"
          >
            <span
              className={`flex h-8 items-center rounded-[10px] px-s-5 text-caption ${
                on
                  ? "bg-white font-bold text-text shadow-[0_1px_3px_rgba(27,26,58,0.12)]"
                  : "font-semibold text-text-3"
              }`}
            >
              {SHORT[locale]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

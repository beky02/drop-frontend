"use client";

import { lineIcon } from "../icons";
import { PlainLink, type KitLink } from "../link";

/** The chip's globe: here, not in the shared icons module, so only the guest Home loads it. */
const GlobeIcon = /*#__PURE__*/ lineIcon(
  "GlobeIcon",
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </>,
);

export type GuestHeader = {
  signInHref: `/${string}`;
  signInLabel: string;
  /** The chip's name before its short text: "Language". */
  languageLabel: string;
  /** The other language's short name the chip switches to ("አማ" in English, "EN" in Amharic), and its language. */
  languageShort: string;
  languageShortLang: "am" | "en";
  onLanguage: () => void;
};

/**
 * V3's guest actions in the AppHeader on Home (docs/drop-handoff-v3/FRONTEND.md §2 item 1; F77): the language chip
 * (white, the 1 px line, a globe and the other language's short name) and Sign in (indigo pill). Each drawn 40 px inside
 * a 48 px hit area (design-spec §2.2). Every string from the caller.
 */
export function GuestActions({ guest, Link = PlainLink }: { guest: GuestHeader; Link?: KitLink }) {
  return (
    <>
      <button
        type="button"
        onClick={guest.onLanguage}
        // "Language, አማ": the visible short text is in the name (WCAG 2.5.3), after the word that says what it is.
        aria-label={`${guest.languageLabel}, ${guest.languageShort}`}
        data-language
        className="flex min-h-tap-min items-center rounded-pill focus-ring"
      >
        <span className="flex h-10 items-center gap-s-2 rounded-pill bg-white px-s-5 text-body-s font-bold text-indigo inset-shadow-ring-1">
          <GlobeIcon />
          {/* Its own text style, so an Amharic short name takes Amharic's line-height (rule 8). */}
          <span lang={guest.languageShortLang} className="text-body-s">
            {guest.languageShort}
          </span>
        </span>
      </button>
      <Link
        href={guest.signInHref}
        className="flex min-h-tap-min items-center rounded-pill focus-ring"
      >
        <span className="flex h-10 items-center rounded-pill bg-indigo px-s-7 text-body-s font-bold whitespace-nowrap text-white">
          {guest.signInLabel}
        </span>
      </Link>
    </>
  );
}

"use client";

import { useT } from "@drop/i18n";
import { BellIcon } from "../../icons";
import { GlobeIcon } from "../icons";
import { PlainLink, type KitLink } from "../link";
import { WalletChip } from "../wallet-chip/WalletChip";

export type AppHeaderProps = {
  /** The tab's title (Drops, Winners, Me); the DROP wordmark when empty (Home). */
  title?: string;
  /** Where the bell goes. No bell without it (signed out: the shell passes it only with a session). */
  bellHref?: `/${string}`;
  /** Unread notifications: a red count on the bell when above 0, and in its name. */
  unread?: number;
  /**
   * The balance in santim for the WalletChip. `undefined`: no chip (signed out). `null`: signed in, not known yet
   * (loading, failed): the chip shows "ETB •••", never a made-up amount.
   */
  balanceSantim?: number | null;
  /** The "hide balance" preference. */
  balanceHidden?: boolean;
  /** Under the drop's entry fee: the chip's amber ring. */
  balanceLow?: boolean;
  /** Top-ups are on (`flags.topup`, F25): the chip's mint `+`. Off by default, as in phase 1 (rule 12). */
  topup?: boolean;
  /** The chip's link (the wallet by default). */
  walletHref?: `/${string}`;
  /**
   * V3's guest look on Home (docs/drop-handoff-v3/FRONTEND.md §2 item 1; F77): the language chip and the indigo Sign in
   * pill, in place of the bell and the chip. Every string comes from the caller's namespace.
   */
  guest?: GuestHeader;
  Link?: KitLink;
};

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

/** A count too wide for the badge. */
const BADGE_MAX = 99;

/**
 * The tab screens' top bar (05-design-system §4): the title or the DROP wordmark on the left; the bell, with a red
 * count badge, and the WalletChip on the right. 56 px, white; the bell's own box is the 48 px hit area. The badge is
 * hidden from screen readers: the bell's name already says the count ("Notifications, 2 new").
 */
export function AppHeader({
  title,
  bellHref,
  unread,
  balanceSantim,
  balanceHidden = false,
  balanceLow = false,
  topup = false,
  walletHref,
  guest,
  Link = PlainLink,
}: AppHeaderProps) {
  const t = useT("common");
  const count = unread !== undefined && unread > 0 ? unread : 0;
  return (
    <header className="sticky top-0 z-10 flex h-header-h items-center justify-between gap-s-3 bg-white px-page-x">
      {title ? (
        <h1 className="min-w-0 truncate text-h2 text-text">{title}</h1>
      ) : (
        // The logo (the boards' V2Home header; F24b D9): the mark, a mint drop with a clock hand on an indigo tile,
        // then the wordmark, the part a screen reader reads.
        <span data-logo className="flex items-center gap-s-3">
          <span
            aria-hidden="true"
            data-mark
            className="flex size-8.5 shrink-0 items-center justify-center rounded-md bg-indigo"
          >
            <svg viewBox="0 0 24 24" className="size-5" focusable="false">
              <path
                className="fill-mint"
                d="M12 2.5s7 7.4 7 12.5a7 7 0 0 1-14 0c0-5.1 7-12.5 7-12.5z"
              />
              <path
                d="M12 11v4.5l2.5 1.5"
                fill="none"
                className="stroke-indigo"
                strokeWidth={2}
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="text-v2-title font-bold tracking-wider text-indigo">DROP</span>
        </span>
      )}
      <div className="flex shrink-0 items-center gap-s-3">
        {guest ? <GuestActions guest={guest} Link={Link} /> : null}
        {bellHref ? (
          <Link
            href={bellHref}
            aria-label={t("bell", { count })}
            className="relative flex min-h-tap-min min-w-tap-min items-center justify-center rounded-pill text-indigo focus-ring"
          >
            {/* Drawn 40 px (the boards'), inside the link's 48 px hit area (design-spec §2.2), as the WalletChip. */}
            <span
              data-bell
              className="flex size-10 items-center justify-center rounded-pill bg-white inset-shadow-ring-1"
            >
              <BellIcon />
            </span>
            {count > 0 ? (
              <span
                data-badge
                aria-hidden="true"
                className="absolute top-s-1 right-s-1 flex h-s-7 min-w-s-7 items-center justify-center rounded-pill bg-red px-s-1 text-micro font-bold text-white tabular-nums outline-2 outline-white"
              >
                {count > BADGE_MAX ? `${BADGE_MAX}+` : count}
              </span>
            ) : null}
          </Link>
        ) : null}
        {balanceSantim !== undefined ? (
          <WalletChip
            balanceSantim={balanceSantim ?? 0}
            hidden={balanceHidden || balanceSantim === null}
            low={balanceLow && balanceSantim !== null}
            topup={topup}
            href={walletHref}
            Link={Link}
          />
        ) : null}
      </div>
    </header>
  );
}

/**
 * The guest's two actions: the language chip (white, the 1 px line, a globe and the other language's short name) and
 * Sign in (indigo pill). Each drawn 40 px inside a 48 px hit area (design-spec §2.2).
 */
function GuestActions({ guest, Link }: { guest: GuestHeader; Link: KitLink }) {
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
          <span lang={guest.languageShortLang}>{guest.languageShort}</span>
        </span>
      </button>
      <Link
        href={guest.signInHref}
        data-sign-in
        className="flex min-h-tap-min items-center rounded-pill focus-ring"
      >
        <span className="flex h-10 items-center rounded-pill bg-indigo px-s-7 text-body-s font-bold whitespace-nowrap text-white">
          {guest.signInLabel}
        </span>
      </Link>
    </>
  );
}

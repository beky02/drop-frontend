"use client";

// The desktop top bar (F93's guest bar; the shell's since F94 plan D1–D5), on every page with the desktop chrome
// (desktop-pages.ts) at 1024 px and wider, in place of the phone's header and BottomNav. 76 px, sticky. The DROP mark,
// then the nav pills, the current page's pill white:
// - a guest: Home · Drops · Winners · How it works · Fairness, the language button (to the other language) and the dark
//   Sign in, which opens the sign-in modal over this page (D4: `/drops?type=kit` stays where it is);
// - signed in: Home · Drops · Winners · My drops, the bell (the red dot while there are unread notices; a click opens the
//   notifications panel under it, F108), the wallet pill (the phone header's WalletChip and rules, `+` only with
//   `flags.topup`) and the avatar with the nickname, to Me (current on Me: F104).
// Drops carries the red dot while the live list the app holds has a drop live (the BottomNav's source, never a read).
// Before the session settles, the neutral bar (F98 plan D5: grey pills, neither a guest's links and Sign in nor a
// player's). On the guest Home the bar is transparent until the page scrolls (F93);
// elsewhere it keeps its hairline (`lined`, D6: the Drops board).
import { useLocale, useT } from "@drop/i18n";
import { Avatar, UserIcon, WalletChip } from "@drop/ui/kit";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useConfig } from "../../config/use-config";
import { DropLogo } from "../../features/auth/components/drop-logo";
import { openSignIn } from "../../features/auth/sign-in-url";
import { useChangeLocale } from "../../features/locale/use-change-locale";
import {
  NOTIFICATIONS_PAGE,
  useBellPanel,
} from "../../features/notifications/desktop/use-bell-panel";
import { session as appSession } from "../../lib/api";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../shell-link";
import { useAccountChrome, useLiveDropKnown, type ShellDeps } from "../use-shell-data";
import { BarSkeleton } from "./bar-skeleton";
import styles from "./chrome.module.css";
import { BellGlyph, GlobeGlyph } from "./icons";

/** Each language's short name in its own script, the same in either locale ("አማ", "EN"): not copy. */
const SHORT = { am: "አማ", en: "EN" } as const;

/** Whether the page has scrolled: a 1 px mark at its top has left the screen (no scroll listener). */
export function useScrolled(): [scrolled: boolean, mark: (element: HTMLElement | null) => void] {
  const [element, mark] = useState<HTMLElement | null>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    // Without IntersectionObserver the bar stays as it is at the top.
    if (element === null || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setScrolled(!entry.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [scrolled, mark];
}

/** A path without its trailing slash (the static export writes `/drops/`). */
const pathOf = (href: string) => (href === "/" ? href : href.replace(/\/+$/, ""));

/**
 * The section a page belongs to in the top bar (F95 plan D14: a drop's page is Drops'; F103: a Winner page Winners';
 * F106: the live room Drops'; F107 plan D14: the waiting room Drops', a result My drops').
 */
const SECTION_OF: Readonly<Record<string, string>> = {
  "/drop": "/drops",
  "/winner": "/winners",
  "/drop/live": "/drops",
  "/drop/wait": "/drops",
  "/drop/result": "/me/drops",
};

/**
 * The link's `aria-current`: "page" on its own page; on a page of its section (SECTION_OF) "true" (the boards), its
 * pill drawn as the page's.
 */
const currentOf = (here: string | null, href: string): "page" | "true" | undefined =>
  here === pathOf(href)
    ? "page"
    : here !== null && SECTION_OF[here] === pathOf(href)
      ? "true"
      : undefined;

type NavLink = { href: `/${string}`; label: string; dot?: boolean };

export function DesktopTopBar({ deps, lined }: { deps: ShellDeps; lined: boolean }) {
  const home = useT("home");
  const common = useT("common");
  const pathname = usePathname();
  const { settled, signedIn } = useSettledSession(deps.session ?? appSession);
  const live = useLiveDropKnown();
  const [scrolled, mark] = useScrolled();
  const here = pathname === null ? null : pathOf(pathname);
  if (!settled) return <BarSkeleton lined={lined} />;
  const links: NavLink[] = [
    { href: "/", label: common("navHome") },
    { href: "/drops/", label: common("navDrops"), dot: live },
    { href: "/winners/", label: common("navWinners") },
    ...(signedIn
      ? [{ href: "/me/drops/" as const, label: common("navMyDrops") }]
      : [
          { href: "/how-it-works/" as const, label: home("howT") },
          { href: "/fairness/" as const, label: home("fair") },
        ]),
  ];
  return (
    <>
      <span ref={mark} aria-hidden="true" className={styles.sentinel} />
      {/* `[data-shell]`: the chrome box checkScreen()'s best-practice pass reads, as the phone's header. */}
      <header
        data-shell="header"
        data-desktop-bar=""
        data-scrolled={scrolled || undefined}
        data-lined={lined || undefined}
        className={styles.topbar}
      >
        <div className={`${styles.wrap} ${styles.topbarInner}`}>
          <DropLogo />
          <nav aria-label={common("navLabel")} className={styles.nav}>
            {links.map((link) => (
              <ShellLink
                key={link.href}
                href={link.href}
                aria-current={currentOf(here, link.href)}
                className={`${styles.navLink} focus-ring`}
              >
                <span className={styles.pill}>
                  {link.label}
                  {link.dot ? (
                    <span aria-hidden="true" data-live-dot="" className={styles.liveDot} />
                  ) : null}
                </span>
              </ShellLink>
            ))}
          </nav>
          <div className={styles.right}>
            {signedIn ? <Account deps={deps} /> : <GuestActions deps={deps} />}
          </div>
        </div>
      </header>
    </>
  );
}

/** A guest's language button and Sign in (the sign-in modal over this page). */
function GuestActions({ deps }: { deps: ShellDeps }) {
  const home = useT("home");
  const locale = useLocale();
  const { changeLocale } = useChangeLocale(deps);
  const other = locale === "am" ? "en" : "am";
  return (
    <>
      <button
        type="button"
        onClick={() => changeLocale(other)}
        // "Language, አማ": the visible short text is in the name (WCAG 2.5.3), as the phone's guest header.
        aria-label={`${home("langL")}, ${SHORT[other]}`}
        data-language=""
        className={`${styles.langButton} focus-ring`}
      >
        <span className={styles.lang}>
          <GlobeGlyph />
          <span lang={other}>{SHORT[other]}</span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => openSignIn("general", null)}
        className={`${styles.signIn} focus-ring`}
      >
        <span className={styles.signInPill}>{home("signIn")}</span>
      </button>
    </>
  );
}

/** Signed in: the bell, the wallet pill and the account, from the shell's one account source (D20). */
function Account({ deps }: { deps: ShellDeps }) {
  const common = useT("common");
  const pathname = usePathname();
  // Your account (`/me`) is the avatar pill's page: drawn current there (F104, the board's ring).
  const onMe = pathname !== null && pathOf(pathname) === "/me";
  const { balanceSantim, unread, handle, hidden, low } = useAccountChrome(deps);
  // The cached `/config` only (a page every player opens needn't read it again): `+` while top-ups are on.
  const { flags } = useConfig(deps.api, { readOnMount: false });
  const count = unread !== undefined && unread > 0 ? unread : 0;
  // The bell opens the notifications panel under it; still a link to the page (F108 plan D5).
  const { wrap, trigger, panel } = useBellPanel(deps);
  return (
    <>
      <span ref={wrap} className={styles.bellWrap}>
        <Link
          href={NOTIFICATIONS_PAGE}
          prefetch={false}
          aria-label={common("bell", { count })}
          {...trigger}
          className={`${styles.bell} focus-ring`}
        >
          <span className={styles.bellCircle}>
            <BellGlyph />
            {count > 0 ? (
              <span aria-hidden="true" data-unread="" className={styles.unread} />
            ) : null}
          </span>
        </Link>
        {panel}
      </span>
      <WalletChip
        balanceSantim={balanceSantim ?? 0}
        // Masked while it loads or when its read failed: never a made-up amount.
        hidden={hidden || balanceSantim === undefined}
        low={low}
        topup={flags.topup}
        Link={ShellLink}
      />
      <ShellLink
        href="/me/"
        aria-current={onMe ? "page" : undefined}
        className={`${styles.me} focus-ring`}
      >
        <span className={styles.mePill}>
          {handle ? (
            <Avatar nickname={handle} size="md" />
          ) : (
            <span aria-hidden="true" className={styles.meIcon}>
              <UserIcon />
            </span>
          )}
          {/* "Your account, Selam_42": the visible nickname is in the name (WCAG 2.5.3). */}
          {/* The space between the spans (a flex item's own trailing space is dropped from the name). */}
          <span className="sr-only">{common("account")},</span>{" "}
          <span className={styles.nick}>{handle ?? common("navMe")}</span>
        </span>
      </ShellLink>
    </>
  );
}

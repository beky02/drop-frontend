"use client";

// The desktop Home's top bar (F93: the owner's board, 1024 px and wider), in place of the phone's guest header and its
// BottomNav (the shell hides the nav there): the DROP mark; the nav pills Home (this page) · Drops (the red dot while
// the live list the app holds has a drop live: the BottomNav's own source, never a read) · Winners · How it works ·
// Fairness; the language button (to the other language, the guest header's) and the dark Sign in (the sign-in modal
// over Home). 76 px, sticky; transparent on the page at the top, white with its hairline once the page has scrolled.
import { useLocale, useT } from "@drop/i18n";
import { useEffect, useState } from "react";
import { ShellLink } from "../../../shell/shell-link";
import { useLiveDropKnown } from "../../../shell/use-shell-data";
import { DropLogo } from "../../auth/components/drop-logo";
import { useChangeLocale } from "../../locale/use-change-locale";
import type { HomeDeps } from "../home-data";
import { signInHref } from "../sign-in-href";
import styles from "./desktop.module.css";
import { GlobeGlyph } from "./icons";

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

export function DesktopTopBar({ deps }: { deps: HomeDeps }) {
  const home = useT("home");
  const common = useT("common");
  const locale = useLocale();
  const { changeLocale } = useChangeLocale(deps);
  const other = locale === "am" ? "en" : "am";
  const live = useLiveDropKnown();
  const [scrolled, mark] = useScrolled();
  const links = [
    { href: "/", label: common("navHome"), current: true },
    { href: "/drops/", label: common("navDrops"), dot: live },
    { href: "/winners/", label: common("navWinners") },
    { href: "/how-it-works/", label: home("howT") },
    { href: "/fairness/", label: home("fair") },
  ] as const;
  return (
    <>
      <span ref={mark} aria-hidden="true" className={styles.sentinel} />
      {/* `[data-shell]`: the chrome box checkScreen()'s best-practice pass reads, as the phone's header. */}
      <header data-shell="header" data-scrolled={scrolled || undefined} className={styles.topbar}>
        <div className={`${styles.wrap} ${styles.topbarInner}`}>
          <DropLogo />
          <nav aria-label={common("navLabel")} className={styles.nav}>
            {links.map((link) => (
              <ShellLink
                key={link.href}
                href={link.href}
                aria-current={"current" in link ? "page" : undefined}
                className={`${styles.navLink} focus-ring`}
              >
                <span className={styles.pill}>
                  {link.label}
                  {"dot" in link && link.dot ? (
                    <span aria-hidden="true" data-live-dot="" className={styles.liveDot} />
                  ) : null}
                </span>
              </ShellLink>
            ))}
          </nav>
          <div className={styles.right}>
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
            <ShellLink href={signInHref()} className={`${styles.signIn} focus-ring`}>
              <span className={styles.signInPill}>{home("signIn")}</span>
            </ShellLink>
          </div>
        </div>
      </header>
    </>
  );
}

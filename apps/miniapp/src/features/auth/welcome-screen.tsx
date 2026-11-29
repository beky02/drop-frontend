"use client";

// A1 Welcome, phase 1 (the board V2Auth; F33a): the language toggle, the logo and hero, the title, the facts that
// aren't pending, then the pinned block — the phone login (→ /login, F33b) and, only with `flags.telebirrLogin`, the
// telebirr button with its note — and the legal line with `/config`'s Terms and Privacy for the locale (`https:`
// only). A failed telebirr sign-in shows its banner above the buttons; the session gate never replaces A1 with it.
// The practice link waits for the real practice screen (F35 gives `/practice` its `headingKey`).
import { type Locale, useLocale, useT } from "@drop/i18n";
import { CheckIcon } from "@drop/ui";
import { Banner, Button, type KitLinkProps } from "@drop/ui/kit";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSession } from "../../lib/session-gate";
import { safeHttps } from "../me/safe-https";
import { useChangeLocale, type LocaleDeps } from "../locale/use-change-locale";
import { LanguageToggle } from "./components/language-toggle";
import { DropLogo, WelcomeHero } from "./components/welcome-art";

/** The facts A1 shows: the board's "Join a drop from ETB 5" waits for its money-copy line (pending, not shipped). */
const FACTS = ["fact2", "fact3"] as const;

function AppLink({ href, ...props }: KitLinkProps) {
  return <Link href={href} {...props} />;
}

function Legal({ deps }: { deps: LocaleDeps }) {
  const t = useT("auth");
  const locale = useLocale() as Locale;
  const config = useConfig(deps.api ?? appApi);
  const link = (url: string | undefined, text: string) => {
    const href = safeHttps(url);
    return href ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-tap-min min-w-tap-min items-center justify-center font-bold text-link focus-ring"
      >
        {text}
      </a>
    ) : (
      <span className="font-bold">{text}</span>
    );
  };
  return (
    <p className="text-center text-micro text-text-3">
      {t("legal")}{" "}
      {/* The two links stay together: a line that wraps breaks before them, never between them. */}
      <span className="whitespace-nowrap">
        {link(config.consent.termsUrl[locale], t("terms"))} <span aria-hidden="true">·</span>{" "}
        {link(config.consent.privacyUrl[locale], t("privacy"))}
      </span>
    </p>
  );
}

export function WelcomeScreen(deps: LocaleDeps) {
  const session: Session = deps.session ?? appSession;
  const t = useT("auth");
  const tt = useT();
  const { flags } = useConfig(deps.api ?? appApi);
  const { status, error } = useSession(session);
  const { changeLocale } = useChangeLocale(deps);
  const signingIn = status === "signing-in";
  // A1 replaces the screen a gate sent the user from; every route has the same document title, so the route
  // announcer stays silent: move focus to the heading so a screen reader reads it.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-white">
      <div className="flex h-14 items-center justify-end px-s-7">
        <LanguageToggle label={t("language")} onChange={changeLocale} disabled={signingIn} />
      </div>
      <div className="flex flex-col px-page-x-auth">
        <DropLogo />
        <WelcomeHero />
        <h1
          ref={heading}
          tabIndex={-1}
          className="mt-[18px] text-h1 text-balance focus:outline-none"
        >
          {t("title")}
        </h1>
        <ul className="mt-s-4 flex flex-col gap-s-3">
          {FACTS.map((fact) => (
            <li key={fact} className="flex items-center gap-s-4 text-body-s text-text-2">
              <span className="flex size-6 flex-none items-center justify-center rounded-pill bg-green-tint text-green-text">
                <CheckIcon />
              </span>
              {t(fact)}
            </li>
          ))}
        </ul>
      </div>
      {/* The actions stay at the bottom; on a short screen they follow the facts. */}
      <div className="mt-auto flex flex-col gap-s-4 px-page-x-auth pt-s-8 pb-[18px]">
        {/* Always mounted, so a failure that appears is read out once (the Banner itself isn't a live region). */}
        <div role="status">
          {status === "error" ? (
            <Banner
              tone={error === "offline" ? "offline" : "error"}
              text={error === "offline" ? tt("states.offTitle") : tt("session.errorTitle")}
            />
          ) : null}
        </div>
        {flags.telebirrLogin ? (
          <>
            <Button
              onClick={() => void session.signInWithTelebirr()}
              loading={signingIn}
              icon={
                <span className="inline-flex h-6 items-center rounded-[6px] bg-indigo px-s-3 text-micro font-bold text-white">
                  telebirr
                </span>
              }
            >
              {t("telebirr")}
            </Button>
            <p className="text-center text-micro text-text-3">{t("telebirrNote")}</p>
          </>
        ) : null}
        {flags.otpLogin ? (
          signingIn ? (
            <Button variant={flags.telebirrLogin ? "secondary" : "primary"} disabled>
              {t("phone")}
            </Button>
          ) : (
            <Button
              href="/login"
              Link={AppLink}
              variant={flags.telebirrLogin ? "secondary" : "primary"}
            >
              {t("phone")}
            </Button>
          )
        ) : null}
        <Legal deps={deps} />
      </div>
    </main>
  );
}

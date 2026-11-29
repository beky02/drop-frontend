"use client";

// A1 Welcome, phase 1 (the board V2Auth; F33a): the language toggle, the logo and hero, the title, the facts that
// aren't pending, then the pinned block — the phone login (→ /login, F33b) and, only with `flags.telebirrLogin`, the
// telebirr button with its note — and the legal line with `/config`'s Terms and Privacy for the locale (`https:`
// only). A failed telebirr sign-in shows its banner above the buttons; the session gate never replaces A1 with it.
// "Try a free practice first ›" shows once `/practice` is built (F35 gives its row a `headingKey`), signed out too.
import { useT } from "@drop/i18n";
import { CheckIcon } from "@drop/ui";
import { Banner, Button, type KitLinkProps } from "@drop/ui/kit";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useConfig } from "../../config/use-config";
import { ROUTES } from "../../routes";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSession } from "../../lib/session-gate";
import { useChangeLocale, type LocaleDeps } from "../locale/use-change-locale";
import { AuthTopBar } from "./components/auth-top-bar";
import { LegalLine } from "./components/legal-line";
import { DropLogo, WelcomeHero } from "./components/welcome-art";
import { useWithNext } from "./use-with-next";

/** The facts A1 shows: the board's "Join a drop from ETB 5" waits for its money-copy line (pending, not shipped). */
const FACTS = ["fact2", "fact3"] as const;

/** The practice link waits for the real practice screen (its route row's heading), as Me's row. */
const PRACTICE_READY = ROUTES.some((route) => route.path === "/practice" && "headingKey" in route);

/** The board's play mark before the practice link (2 px line, 24 grid). */
function PlayMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-3.25 shrink-0"
    >
      <path d="M8 5.5v13l11-6.5z" />
    </svg>
  );
}

function AppLink({ href, ...props }: KitLinkProps) {
  return <Link href={href} {...props} />;
}

export function WelcomeScreen(deps: LocaleDeps) {
  const session: Session = deps.session ?? appSession;
  const t = useT("auth");
  const tt = useT();
  const { flags } = useConfig(deps.api ?? appApi);
  const { status, error } = useSession(session);
  const { changeLocale } = useChangeLocale(deps);
  const signingIn = status === "signing-in";
  const login = useWithNext("/login");
  // A1 replaces the screen a gate sent the user from; every route has the same document title, so the route
  // announcer stays silent: move focus to the heading so a screen reader reads it.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-white">
      <AuthTopBar onLocale={changeLocale} disabled={signingIn} />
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
        <div role="status" className="overflow-hidden rounded-box empty:hidden">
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
              href={login}
              Link={AppLink}
              variant={flags.telebirrLogin ? "secondary" : "primary"}
            >
              {t("phone")}
            </Button>
          )
        ) : null}
        {PRACTICE_READY ? (
          <Link
            href="/practice/"
            className="flex min-h-12 items-center justify-center gap-s-2 self-center rounded-sm px-s-3 text-body-s font-bold text-link focus-ring"
          >
            <PlayMark />
            {t("practice")}
            <span aria-hidden="true">&nbsp;›</span>
          </Link>
        ) : null}
        <LegalLine api={deps.api ?? appApi} />
      </div>
    </main>
  );
}

"use client";

// The sign-in sheet (the V3 boards "Sign in · start", "enter code", "wrong code", "New player · nickname & 18+" and
// "inside telebirr"; F79): over any page, opened by the URL (`?sheet=signin&step=…&reason=…&next=…`, sign-in-url.ts).
// It says why (a drop's "Sign in to join" with its line, or the general heading), shows the step the URL names, and,
// once the session is signed in and consented, goes on to `next` (or closes; a new player without one goes Home). Loaded
// lazily by the host (sign-in-host.tsx), with the `auth` copy in its own chunk. No Telegram and no voice code (Q7, Q8).
import type { ApiClient } from "@drop/api";
import { messages as auth } from "@drop/i18n/messages/auth";
import { useFormatEtb, useDateLine, useLocale, useT, WithMessages, type Locale } from "@drop/i18n";
import { CheckIcon, useNow } from "@drop/ui";
import { Button, CloseIcon, Photo, safePhoto } from "@drop/ui/kit";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import { closeSheet } from "../../lib/back";
import type { Session } from "../../lib/session";
import { useSession } from "../../lib/session-gate";
import { safeLinkHref } from "../../lib/safe-link";
import { DropLogo } from "./components/drop-logo";
import { INLINE_LINK } from "./components/inline-link";
import { SignInDialog } from "./components/sign-in-dialog";
import { useJoinDrop, type JoinDrop } from "./join-drop";
import { loginState, signupTokenHolder } from "./login-state";
import { setSheetParams, switchSheet } from "./sheet-entry";
import { readSignIn, type SignInStep } from "./sign-in-url";
import { CodeStep } from "./steps/code-step";
import { NicknameStep } from "./steps/nickname-step";
import { PhoneStep } from "./steps/phone-step";

export interface SignInDeps {
  api?: ApiClient;
  session?: Session;
}

export function SignInSheet(deps: SignInDeps) {
  return (
    <WithMessages add={{ auth }}>
      <SignInBody api={deps.api ?? appApi} session={deps.session ?? appSession} />
    </WithMessages>
  );
}

const pathOf = (path: string) => path.replace(/\/+$/, "") || "/";

/**
 * A new player has just signed up: in this page's memory, not the component's. Signing in starts a new identity, and the
 * session gate remounts everything under it (F02e), this sheet too: the sheet that goes on is a new instance.
 */
let signedUpNow = false;

/**
 * Signed in: on to `next`. A `next` on this same page that opens another sheet (the drop's join sheet) takes the sheet's
 * entry in place, never a second page under it; another page replaces the sheet's entry. Without one, a new player goes
 * Home and a returning one stays where they were (the sheet closes).
 */
function useGoOn(next: string | null) {
  const router = useRouter();
  return useCallback(
    (newPlayer: boolean) => {
      if (next === null) {
        if (newPlayer) router.replace("/");
        else closeSheet();
        return;
      }
      const target = new URL(next, window.location.href);
      if (
        pathOf(target.pathname) === pathOf(window.location.pathname) &&
        target.searchParams.has("sheet")
      ) {
        switchSheet(next);
      } else router.replace(next);
    },
    [next, router],
  );
}

function SignInBody({ api, session }: { api: ApiClient; session: Session }) {
  const t = useT("auth");
  const common = useT("common");
  const { step, reason, next, joinCode } = readSignIn(useSearchParams());
  const { status, consentRequired } = useSession(session);
  const signedIn = status === "signed-in";
  const config = useConfig(api);
  const titleId = useId();
  const goOn = useGoOn(next);
  /** A request is out: the sheet doesn't close under it (the old pages' back was off meanwhile). */
  const [busy, setBusy] = useState(false);
  /** Inside telebirr, "Use another phone number" was tapped. */
  const [byPhone, setByPhone] = useState(false);
  const left = useRef(false);

  // A sheet opened afresh (not the nickname step's own remount under the new identity) is nobody's sign-up: a mark an
  // abandoned one left (phone Back while Create was out) goes (review Q2).
  const [fresh] = useState(() => step !== "nickname"); // as it opened: its later steps are its own
  useEffect(() => {
    if (fresh) signedUpNow = false;
  }, [fresh]);

  // Signed in and consented (on arrival, by telebirr, by the code, by signing up): the tab forgets the number, and on.
  // Owing consent, the session gate shows the consent view first; it comes back here, and this goes on then.
  useEffect(() => {
    if (!signedIn || consentRequired || left.current) return;
    left.current = true;
    loginState.clear();
    signupTokenHolder.set(null);
    const newPlayer = signedUpNow;
    signedUpNow = false;
    goOn(newPlayer);
  }, [signedIn, consentRequired, goOn]);

  const go = useCallback((to: SignInStep) => setSheetParams({ step: to }), []);
  const toStart = useCallback(() => go("start"), [go]);
  const toCode = useCallback(() => go("code"), [go]);
  const toNickname = useCallback(() => go("nickname"), [go]);
  const markNew = useCallback((signingUp: boolean) => {
    signedUpNow = signingUp;
  }, []);
  const close = () => {
    if (!busy) closeSheet();
  };

  if (signedIn) return null;
  // The phone login only where it is served (`flags.otpLogin`, contract 0.13.4; A1 hid it the same way): elsewhere
  // its calls answer 404, so the form would never work.
  const phoneLogin = config.flags.otpLogin;
  const telebirr = config.flags.telebirrLogin && step === "start" && (!byPhone || !phoneLogin);

  return (
    <SignInDialog onClose={close} labelledBy={titleId}>
      <div className="mt-s-5 flex items-center justify-between">
        <DropLogo />
        <button
          type="button"
          aria-label={common("close")}
          onClick={close}
          className="-mr-s-1 flex size-tap-min shrink-0 items-center justify-center rounded-pill bg-paper text-text focus-ring"
        >
          <CloseIcon />
        </button>
      </div>
      {step === "nickname" ? (
        <Heading id={titleId} title={t("signIn.nickTitle")} sub={t("signIn.nickSub")} />
      ) : reason === "join" ? (
        <JoinHeading id={titleId} api={api} code={joinCode} />
      ) : (
        <Heading id={titleId} title={t("signIn.genTitle")} sub={t("signIn.genSub")} />
      )}
      {telebirr || (step === "start" && !phoneLogin) ? null : <Progress step={step} />}
      <div className="mt-s-7">
        {step === "code" ? (
          <CodeStep
            api={api}
            session={session}
            onChange={toStart}
            onNewPlayer={toNickname}
            onStartAgain={toStart}
            onBusy={setBusy}
          />
        ) : step === "nickname" ? (
          <NicknameStep
            api={api}
            session={session}
            onSigningUp={markNew}
            onStartAgain={toStart}
            onBusy={setBusy}
          />
        ) : telebirr ? (
          <TelebirrStart
            session={session}
            signingIn={status === "signing-in"}
            onBusy={setBusy}
            {...(phoneLogin ? { onPhone: () => setByPhone(true) } : {})}
          />
        ) : (
          phoneLogin && <PhoneStep api={api} onSent={toCode} onBusy={setBusy} />
        )}
      </div>
      {step === "start" ? <StartFooter api={api} /> : null}
    </SignInDialog>
  );
}

function Heading({ id, title, sub }: { id: string; title: string; sub: string }) {
  return (
    <div className="mt-s-6">
      <h2 id={id} tabIndex={-1} className="text-h1 outline-none">
        {title}
      </h2>
      <p className="mt-s-2 text-v2-body text-text-3">{sub}</p>
    </div>
  );
}

/** "Sign in to join" with the drop: its picture, then "LG 55" Smart TV · Today, 8:00 PM · ETB 10" (product, when, fee). */
function JoinHeading({ id, api, code }: { id: string; api: ApiClient; code: string | null }) {
  const t = useT("auth");
  const drop = useJoinDrop(api, code);
  const picture = drop ? safePhoto(drop.product.imageSmall ?? drop.product.image) : null;
  return (
    <div className="mt-s-6 flex items-center gap-s-5">
      <div className="relative size-14 shrink-0 overflow-hidden rounded-box bg-stage">
        {picture ? (
          <Photo src={picture} className="size-full object-contain p-s-2" loading="lazy" />
        ) : null}
      </div>
      <div className="min-w-0">
        <h2 id={id} tabIndex={-1} className="text-h1 outline-none">
          {t("signIn.joinTitle")}
        </h2>
        {drop ? <JoinLine drop={drop} /> : null}
      </div>
    </div>
  );
}

function JoinLine({ drop }: { drop: JoinDrop }) {
  const common = useT("common");
  const dateLine = useDateLine();
  const etb = useFormatEtb();
  const now = useNow(60_000);
  const running = drop.status === "LIVE" || drop.status === "PAUSED";
  const when = running
    ? common("statusLive")
    : dateLine(drop.startAt, now ?? Date.parse(drop.startAt));
  return (
    <p className="mt-s-1 text-v2-body text-text-3">
      {[drop.product.name, when, etb(drop.entryFeeSantim)].join(" · ")}
    </p>
  );
}

/** Number · Code · Ready: the steps done (green), the one on now (bold), the rest (muted). */
function Progress({ step }: { step: SignInStep }) {
  const t = useT("auth");
  const at = step === "start" ? 0 : step === "code" ? 1 : 2;
  const labels = [t("signIn.s1"), t("signIn.s2"), t("signIn.s3")];
  return (
    <ol aria-label={t("signIn.progress")} className="mt-s-6 grid grid-cols-3 gap-s-3">
      {labels.map((label, index) => (
        <li
          key={label}
          aria-current={index === at ? "step" : undefined}
          className="flex flex-col gap-s-3"
        >
          <span
            aria-hidden="true"
            className={`h-1 rounded-pill ${index <= at ? "bg-indigo" : "bg-line"}`}
          />
          <span
            className={`text-caption font-bold ${
              index < at ? "text-green-text" : index === at ? "text-text" : "text-muted-strong"
            }`}
          >
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Inside telebirr (`flags.telebirrLogin`, phase 2): one tap with telebirr, or the phone form. */
function TelebirrStart({
  session,
  signingIn,
  onBusy,
  onPhone,
}: {
  session: Session;
  signingIn: boolean;
  /** While telebirr signs in: the sheet doesn't close under it (review Q3). */
  onBusy: (busy: boolean) => void;
  /** "Use another phone number": only where the phone login is served. */
  onPhone?: () => void;
}) {
  const t = useT("auth");
  useEffect(() => onBusy(signingIn), [signingIn, onBusy]);
  return (
    <div className="flex flex-col">
      <Button
        onClick={() => void session.signInWithTelebirr()}
        loading={signingIn}
        icon={
          <span className="inline-flex h-6 items-center rounded-[6px] bg-indigo px-s-3 text-micro font-bold text-white">
            telebirr
          </span>
        }
      >
        {t("signIn.tb")}
      </Button>
      <p className="mt-s-3 text-center text-caption text-text-2">{t("signIn.tbHelp")}</p>
      {onPhone ? (
        <button
          type="button"
          onClick={onPhone}
          disabled={signingIn}
          className="mt-s-5 inline-flex min-h-tap-min items-center self-center px-s-3 text-v2-body font-bold text-link focus-ring disabled:opacity-60"
        >
          {t("signIn.otherNum")}
        </button>
      ) : null}
    </div>
  );
}

/**
 * Under the start step: the chips (Pay with telebirr only while top-ups are on: phase 1 pays with demo money, rule 12),
 * the legal line with `/config`'s Terms for the locale, and "Not sure yet?" with How it works and the practice.
 */
function StartFooter({ api }: { api: ApiClient }) {
  const t = useT("auth");
  const locale = useLocale() as Locale;
  const config = useConfig(api);
  const chips = config.flags.topup
    ? (["chip1", "chip2", "chip3"] as const)
    : (["chip1", "chip3"] as const);
  const terms = safeLinkHref(config.consent.termsUrl[locale]);
  return (
    <div className="mt-s-6 flex flex-col items-center">
      <ul className="flex flex-wrap justify-center gap-s-3">
        {chips.map((chip) => (
          <li
            key={chip}
            className="inline-flex h-9 items-center gap-s-2 rounded-pill bg-white px-s-5 text-caption font-bold text-text shadow-[inset_0_0_0_1px_var(--c-line)]"
          >
            <CheckIcon className="size-4 text-green-text" />
            {t(`signIn.${chip}`)}
          </li>
        ))}
      </ul>
      {/* Each line wraps whole words and whole 48 px links, never a link split across lines (Amharic is longer). */}
      <p className="mt-s-3 flex flex-wrap items-center justify-center gap-x-s-2 text-center text-caption text-text-2">
        <span>{t("signIn.legal")}</span>
        {terms ? (
          <a href={terms} target="_blank" rel="noopener noreferrer" className={INLINE_LINK}>
            {t("signIn.terms")}
          </a>
        ) : (
          <span className="font-bold">{t("signIn.terms")}</span>
        )}
      </p>
      <p className="flex flex-wrap items-center justify-center gap-x-s-2 text-center text-caption text-text-2">
        <span>{t("signIn.notSure")}</span>
        {/* The "·" stays with the link before it: a wrapped line never starts with it. */}
        <span className="inline-flex items-center gap-x-s-2">
          <Link href="/how-it-works/" prefetch={false} className={INLINE_LINK}>
            {t("signIn.seeHow")}
          </Link>
          <span aria-hidden="true">·</span>
        </span>
        <Link href="/practice/" prefetch={false} className={INLINE_LINK}>
          {t("signIn.practice")}
        </Link>
      </p>
    </div>
  );
}

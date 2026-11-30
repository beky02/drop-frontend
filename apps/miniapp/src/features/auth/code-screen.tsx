"use client";

// A3 Enter the code (the boards V2AuthCode, V2AuthCodeError, V2AuthCodeResend; F33): the number from A2 (the tab
// store; none → back to A2), the OtpInput, Verify. `POST /auth/otp/verify` with one Idempotency-Key per code (v4): the
// same key when the same code goes again after a lost answer (or a 429's wait), a new one after a definitive answer or
// a new code, and resent by itself after a busy 503's wait. SIGNED_IN → `signIn`, and the session gate takes the user
// to `next` or Home; PROFILE_REQUIRED → the sign-up token in memory → A4. A wrong code empties the boxes and keeps
// focus; an expired one (the answer, or its `expiresAt` passing on screen) empties them and offers a new code;
// OTP_LOCKED counts down to `lockedUntil` on the server's clock, then goes back to A2; a 429 or the resend's 503 waits
// out `Retry-After`. Resend only after `resendAvailableAt`; Call me only with `config.otp.voice`.
import {
  busyDelayMs,
  idempotencyHeader,
  newIdempotencyKey,
  toProblem,
  type IdempotencyKey,
} from "@drop/api";
import { useLocale, useT, type Locale } from "@drop/i18n";
import { Button } from "@drop/ui/kit";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import { withNext } from "../../lib/session-gate";
import { useChangeLocale, type LocaleDeps } from "../locale/use-change-locale";
import { AuthTopBar } from "./components/auth-top-bar";
import { CallIcon, LockIcon, MailIcon } from "./components/auth-icons";
import { OtpInput } from "./components/otp-input";
import {
  afterSeconds,
  instantOf,
  loginState,
  signupTokenHolder,
  useLoginState,
  type ServerInstant,
  signInWait,
} from "./login-state";
import { offsetOf, timed } from "./timed";
import { useCountdown } from "./use-countdown";
import { useWithNext } from "./use-with-next";

/** `+251911234142` → `+251 911 234 142`: the user's own number, as A3 shows it (rule 9 allows it here). */
const spaced = (phone: string) =>
  `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7, 10)} ${phone.slice(10)}`;

type Outcome =
  | { kind: "wrong"; triesLeft: number }
  | { kind: "expired" }
  | { kind: "locked"; until: ServerInstant }
  /** A 429 RATE_LIMITED, or the resend's busy 503: nothing was done; the same request may go after the wait. */
  | { kind: "limited"; until: ServerInstant }
  | { kind: "offline" }
  | { kind: "error" };

function outcomeOf(error: unknown): Outcome {
  const problem = toProblem(error);
  switch (problem.code) {
    case "INVALID_CODE":
      return { kind: "wrong", triesLeft: problem.triesLeft ?? 0 };
    case "CODE_EXPIRED":
      return { kind: "expired" };
    case "OTP_LOCKED":
      return {
        kind: "locked",
        until: problem.lockedUntil
          ? instantOf(problem.lockedUntil, offsetOf(error))
          : afterSeconds(problem.retryAfterS ?? 1, 0),
      };
    case "RATE_LIMITED":
      return { kind: "limited", until: afterSeconds(problem.retryAfterS ?? 1, 0) };
    case "NETWORK":
      return { kind: "offline" };
    case "UNKNOWN":
      return problem.retryAfterS !== undefined
        ? { kind: "limited", until: afterSeconds(problem.retryAfterS, 0) }
        : { kind: "error" };
    default:
      return { kind: "error" };
  }
}

/** A definitive answer about this code: the next send of it is a new action, with a new key. */
const definitive = (outcome: Outcome) =>
  outcome.kind === "wrong" || outcome.kind === "expired" || outcome.kind === "locked";

export function CodeScreen(deps: LocaleDeps) {
  const api = deps.api ?? appApi;
  const session = deps.session ?? appSession;
  const t = useT("auth");
  /** A sign-in wait's line (F48b): in minutes from a minute up, rounded up; under a minute, the countdown. */
  const waitLine = (
    key: "phRateLimited" | "otpLocked" | "resendIn",
    left: { ms: number | null; text: string },
  ) => {
    const reads = signInWait(left.ms ?? 0);
    return "minutes" in reads && left.ms !== null
      ? t(key, { minutes: reads.minutes })
      : // reads "auth.phRateLimitedSeconds", "auth.otpLockedSeconds", "auth.resendInSeconds"
        t(`${key}Seconds`, { time: left.text });
  };
  const tt = useT();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { otp } = useConfig(api);
  const { changeLocale } = useChangeLocale(deps);
  const back = useWithNext("/login");
  const helpId = useId();
  // The state is the tab's (none in the exported HTML, which shows the screen's frame). Without one: back to A2,
  // unless this screen just cleared it on its way on (signed in, or to A4).
  const state = useLoginState();
  const leaving = useRef(false);
  useEffect(() => {
    if (state === null && !leaving.current) router.replace(withNext("/login"));
  }, [state, router]);

  const [code, setCode] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const input = useRef<HTMLInputElement>(null);
  /** One key per code: the same code sent again (a lost answer, a 429's wait) reuses it. */
  const keyFor = useRef<{ code: string; key: IdempotencyKey } | null>(null);
  const resend = useCountdown(state?.resend ?? null);
  const expiry = useCountdown(state?.expires ?? null);
  const lock = useCountdown(outcome?.kind === "locked" ? outcome.until : null);
  const wait = useCountdown(outcome?.kind === "limited" ? outcome.until : null);
  const locked = outcome?.kind === "locked" && lock.ms !== null && lock.ms > 0;
  const limited = outcome?.kind === "limited" && wait.ms !== null && wait.ms > 0;
  // Expired: the server said so, or the code's lifetime ran out on screen (its `expiresAt`, on the server's clock).
  const expired = outcome?.kind === "expired" || (!!state && expiry.ms === 0 && !locked);

  // The lock ran out: back to A2 for a new code.
  useEffect(() => {
    if (outcome?.kind === "locked" && lock.ms === 0) router.replace(withNext("/login"));
  }, [outcome, lock.ms, router]);

  const verify = useMutation({
    mutationFn: ({ phone, code, key }: { phone: string; code: string; key: IdempotencyKey }) =>
      timed(
        api.POST("/auth/otp/verify", {
          params: { header: idempotencyHeader(key) },
          body: { phone, code },
        }),
      ),
    // A busy 503 (INTERNAL + Retry-After, matched on those, never `detail`) changed nothing: the same key after the
    // wait. Never two sends at once (`submit`'s guard, Verify's `loading`): a same-key repeat after the first's answer
    // mints a fresh session or sign-up token and revokes the one held (0.13.25).
    retry: (failures, error) => failures < 3 && busyDelayMs(error) !== null,
    retryDelay: (_failures, error) => busyDelayMs(error) ?? 0,
    onSuccess: ({ data }) => {
      if (data.result === "SIGNED_IN") {
        session.signIn(data.session); // throws on an answer without a session: the error line, nothing cleared
        leaving.current = true;
        loginState.clear();
        signupTokenHolder.set(null); // an older sign-up's token is nobody's now
        return; // the gate takes the user on
      }
      signupTokenHolder.set(data.signupToken);
      leaving.current = true;
      loginState.clear();
      router.replace(withNext("/signup"));
    },
    onError: (error) => {
      const next = outcomeOf(error);
      setOutcome(next);
      if (definitive(next)) keyFor.current = null;
      if (next.kind === "wrong" || next.kind === "expired") {
        setCode("");
        input.current?.focus();
      }
    },
  });

  const request = useMutation({
    mutationFn: ({ phone, channel }: { phone: string; channel: "sms" | "voice" }) =>
      timed(api.POST("/auth/otp/request", { body: { phone, channel, locale } })),
    onSuccess: ({ data, offsetMs }, { phone }) => {
      loginState.write({
        phone,
        expires: instantOf(data.expiresAt, offsetMs),
        resend: instantOf(data.resendAvailableAt, offsetMs),
      });
      keyFor.current = null; // a new code voids the last one
      setOutcome(null);
      setCode("");
      input.current?.focus();
    },
    onError: (error) => setOutcome(outcomeOf(error)),
  });

  const submit = (value: string) => {
    if (
      !state ||
      value.length !== otp.codeLength ||
      verify.isPending ||
      locked ||
      limited ||
      expired
    )
      return;
    if (keyFor.current?.code !== value) keyFor.current = { code: value, key: newIdempotencyKey() };
    setOutcome(null);
    verify.mutate({ phone: state.phone, code: value, key: keyFor.current.key });
  };

  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const red =
    outcome?.kind === "wrong" ||
    locked ||
    limited ||
    outcome?.kind === "offline" ||
    outcome?.kind === "error";
  const line =
    outcome?.kind === "wrong"
      ? t("cdHelpBad", { triesLeft: outcome.triesLeft })
      : locked
        ? waitLine("otpLocked", lock)
        : limited
          ? waitLine("phRateLimited", wait)
          : expired
            ? t("cdHelpResend")
            : outcome?.kind === "offline"
              ? tt("states.offTitle")
              : outcome?.kind === "error"
                ? tt("common.errorTitle")
                : code.length === otp.codeLength && !verify.isPending
                  ? t("cdHelpType")
                  : "";
  const canResend = (resend.ms === 0 || expired) && !locked && !limited;
  const shownCode = expired ? "" : code;

  if (state === null) return null; // on the way on, or back to A2

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-white">
      <AuthTopBar backTo={back} onLocale={changeLocale} disabled={verify.isPending} />
      <div className="flex flex-col px-page-x-auth pt-s-1">
        <h1 ref={heading} tabIndex={-1} className="text-h1 focus:outline-none">
          {t("cdTitle")}
        </h1>
        {state ? (
          <p className="mt-s-2 text-v2-body text-text-3">
            {t("cdSub")}{" "}
            {/* The number and Change stay together: a line that wraps breaks before them. */}
            <span className="whitespace-nowrap">
              <b className="text-text tabular-nums" dir="ltr">
                {spaced(state.phone)}
              </b>{" "}
              ·{" "}
              <Link
                href={back}
                className="-mx-s-3 inline-flex min-h-tap-min items-center px-s-3 align-middle font-bold text-link focus-ring"
              >
                {t("change")}
              </Link>
            </span>
          </p>
        ) : null}
        <div className="mt-s-9">
          <OtpInput
            ref={input}
            length={otp.codeLength}
            value={shownCode}
            onChange={(value) => {
              setCode(value);
              if (outcome?.kind === "wrong") setOutcome(null);
            }}
            onComplete={submit}
            label={t("cdLabel")}
            describedBy={helpId}
            invalid={outcome?.kind === "wrong"}
            disabled={locked || limited || expired || !state}
            readOnly={verify.isPending}
          />
        </div>
        <p
          id={helpId}
          role="status"
          className={`mt-s-3 text-caption ${red ? "font-bold text-red-text" : "text-text-3"}`}
        >
          {line}
        </p>
        <div className="mt-[18px] flex flex-col gap-s-3">
          {canResend ? (
            <>
              <p className="text-body-s font-bold">{t("noCode")}</p>
              <div className={otp.voice ? "grid grid-cols-2 gap-s-3" : "flex"}>
                <Button
                  variant="secondary"
                  icon={<MailIcon />}
                  onClick={() => state && request.mutate({ phone: state.phone, channel: "sms" })}
                  loading={request.isPending}
                >
                  {t("resendSms")}
                </Button>
                {otp.voice ? (
                  <Button
                    variant="quiet"
                    icon={<CallIcon />}
                    onClick={() =>
                      state && request.mutate({ phone: state.phone, channel: "voice" })
                    }
                    disabled={request.isPending}
                  >
                    {t("callMe")}
                  </Button>
                ) : null}
              </div>
              <p className="text-micro text-text-3">
                {t("expiry", {
                  ttlMinutes: Math.round(otp.ttlS / 60),
                  maxTries: otp.maxTries,
                  lockoutMinutes: Math.round(otp.lockoutS / 60),
                })}
              </p>
            </>
          ) : !locked && !limited && resend.ms !== null ? (
            <p className="text-body-s text-text-3 tabular-nums">{waitLine("resendIn", resend)}</p>
          ) : null}
        </div>
      </div>
      <div className="mt-auto flex flex-col gap-s-4 px-page-x-auth pt-s-8 pb-[18px]">
        <Button
          onClick={() => submit(code)}
          disabled={code.length !== otp.codeLength || locked || limited || expired || !state}
          loading={verify.isPending}
        >
          {t("verify")}
        </Button>
        <p className="flex items-center justify-center gap-s-2 text-center text-micro text-text-3">
          <LockIcon />
          {t("safe")}
        </p>
      </div>
    </main>
  );
}

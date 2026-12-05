"use client";

// The sign-in sheet's code step (the boards "V3 Sign in · enter code" and "wrong code"; F79, A3's logic from F33): the
// number from the start step (the tab store; none → back to start), the OtpInput, Verify. `POST /auth/otp/verify` with
// one Idempotency-Key per code (v4): the same key when the same code goes again after a lost answer (or a 429's wait),
// a new one after a definitive answer or a new code, and resent by itself after a busy 503's wait. SIGNED_IN → `signIn`,
// and the sheet goes on; PROFILE_REQUIRED → the sign-up token in memory → the nickname step. A wrong code empties the
// boxes, keeps focus and says only what the server said (its `triesLeft`, or no count at all: F79 AC 3); an expired one
// (the answer, or its `expiresAt` passing on screen) empties them and offers a new code; OTP_LOCKED counts down to
// `lockedUntil` on the server's clock, then goes back to start; a 429 or the resend's 503 waits out `Retry-After`. A new
// code only after `resendAvailableAt`. The number shows masked (`+251 9•• ••• 142`): in full only while typed (rule 9).
// No voice code (Q7).
import {
  busyDelayMs,
  idempotencyHeader,
  newIdempotencyKey,
  toProblem,
  type ApiClient,
  type IdempotencyKey,
} from "@drop/api";
import { maskOwnMsisdn } from "@drop/core-ts";
import { useLocale, useT, type Locale } from "@drop/i18n";
import { Button } from "@drop/ui/kit";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { useConfig } from "../../../config/use-config";
import type { Session } from "../../../lib/session";
import { LockIcon } from "../components/auth-icons";
import { OtpInput } from "../components/otp-input";
import {
  afterSeconds,
  instantOf,
  loginState,
  signInWait,
  signupTokenHolder,
  useLoginState,
  useSignInWaitLine,
  type ServerInstant,
} from "../login-state";
import { offsetOf, timed } from "../timed";
import { useCountdown } from "../use-countdown";

type Outcome =
  /** `triesLeft` only when the server sent it: never a count made up (F79 AC 3). */
  | { kind: "wrong"; triesLeft: number | undefined }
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
      return { kind: "wrong", triesLeft: problem.triesLeft };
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

export function CodeStep({
  api,
  session,
  onChange,
  onNewPlayer,
  onStartAgain,
  onBusy,
}: {
  api: ApiClient;
  session: Session;
  /** Change: back to the start step, the number kept. */
  onChange: () => void;
  /** PROFILE_REQUIRED: the nickname step. */
  onNewPlayer: () => void;
  /** No number in the tab, or the lock ran out: back to start for a new code. */
  onStartAgain: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const t = useT("auth");
  const waitLine = useSignInWaitLine();
  const tt = useT();
  const locale = useLocale() as Locale;
  const { otp } = useConfig(api);
  const helpId = useId();
  // The state is the tab's (none in the exported HTML). Without one: back to start, unless this step just went on.
  const state = useLoginState();
  const leaving = useRef(false);
  useEffect(() => {
    if (state === null && !leaving.current) onStartAgain();
  }, [state, onStartAgain]);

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

  // The lock ran out: back to start for a new code.
  useEffect(() => {
    if (outcome?.kind === "locked" && lock.ms === 0) onStartAgain();
  }, [outcome, lock.ms, onStartAgain]);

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
    onSuccess: async ({ data }) => {
      if (data.result === "SIGNED_IN") {
        // Adopted under the cross-tab lock (F70): Verify stays busy until it lands. An answer without a session, or a
        // sign-in that fails, is the error line, with nothing cleared. Signed in, the tab forgets the number here too,
        // even if the sheet has gone meanwhile (review Q3: the sheet clears it as well).
        await session.signIn(data.session);
        leaving.current = true;
        loginState.clear();
        signupTokenHolder.set(null); // an older sign-up's token is nobody's now
        return;
      }
      // The number stays in the tab: the nickname step names it (masked).
      signupTokenHolder.set(data.signupToken);
      leaving.current = true;
      onNewPlayer();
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
    mutationFn: (phone: string) =>
      timed(api.POST("/auth/otp/request", { body: { phone, channel: "sms", locale } })),
    onSuccess: ({ data, offsetMs }, phone) => {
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
  const busy = verify.isPending || request.isPending;
  useEffect(() => onBusy(busy), [busy, onBusy]);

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
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  const red =
    outcome?.kind === "wrong" ||
    locked ||
    limited ||
    outcome?.kind === "offline" ||
    outcome?.kind === "error";
  const line =
    outcome?.kind === "wrong"
      ? outcome.triesLeft === undefined
        ? t("signIn.cdBad")
        : t("signIn.cdBadTries", { triesLeft: outcome.triesLeft })
      : locked
        ? waitLine("otpLocked", lock.ms)
        : limited
          ? waitLine("phRateLimited", wait.ms)
          : expired
            ? t("cdHelpResend")
            : outcome?.kind === "offline"
              ? tt("states.offTitle")
              : outcome?.kind === "error"
                ? tt("common.errorTitle")
                : code.length === otp.codeLength && !verify.isPending
                  ? t("signIn.cdOk")
                  : "";
  const canResend = (resend.ms === 0 || expired) && !locked && !limited;
  const shownCode = expired ? "" : code;
  const own = state ? maskOwnMsisdn(state.phone) : null;
  // "New code in 0:42" under a minute; a longer wait in minutes (F48b: "1:00:00" reads as a time of day in Amharic).
  const resendWait = (ms: number) => {
    const reads = signInWait(ms);
    return "minutes" in reads
      ? t("resendIn", { minutes: reads.minutes })
      : t("signIn.newIn", { time: reads.time });
  };

  if (state === null) return null; // on the way on, or back to start

  return (
    <div className="flex flex-col">
      <h3 ref={heading} tabIndex={-1} className="text-h2 focus:outline-none">
        {t("signIn.cdTitle")}
      </h3>
      {own ? (
        <p className="mt-s-2 text-v2-body text-text-3">
          {t("signIn.cdSent")}{" "}
          {/* The number and Change stay together: a line that wraps breaks before them. */}
          <span className="whitespace-nowrap">
            <b className="text-text tabular-nums" dir="ltr" lang="en" translate="no">
              {own}
            </b>{" "}
            ·{" "}
            <button
              type="button"
              onClick={onChange}
              disabled={busy}
              className="-mx-s-3 inline-flex min-h-tap-min items-center px-s-3 align-middle font-bold text-link focus-ring disabled:opacity-60"
            >
              {t("signIn.change")}
            </button>
          </span>
        </p>
      ) : null}
      <div className="mt-s-5">
        <OtpInput
          ref={input}
          length={otp.codeLength}
          value={shownCode}
          onChange={(value) => {
            setCode(value);
            if (outcome?.kind === "wrong") setOutcome(null);
          }}
          onComplete={submit}
          label={t("signIn.cdLabel")}
          describedBy={helpId}
          invalid={outcome?.kind === "wrong"}
          disabled={locked || limited || expired || !state}
          readOnly={verify.isPending}
        />
      </div>
      <p
        id={helpId}
        role="status"
        className={`mt-s-3 min-h-5 text-caption font-bold ${red ? "text-red-text" : "text-green-text"}`}
      >
        {line}
      </p>
      <div className="mt-s-5">
        <Button
          onClick={() => submit(code)}
          disabled={code.length !== otp.codeLength || locked || limited || expired || !state}
          loading={verify.isPending}
        >
          {t("signIn.verify")}
        </Button>
      </div>
      <div className="mt-s-3 flex min-h-tap-min items-center justify-between gap-s-4 text-body-s">
        {canResend ? (
          <button
            type="button"
            onClick={() => state && request.mutate(state.phone)}
            disabled={request.isPending}
            aria-busy={request.isPending || undefined}
            className="-mx-s-3 ml-auto inline-flex min-h-tap-min items-center px-s-3 font-bold text-link focus-ring disabled:opacity-60"
          >
            {t("signIn.sendNew")}
          </button>
        ) : !locked && !limited && resend.ms !== null ? (
          <span className="text-text-3 tabular-nums">{resendWait(resend.ms)}</span>
        ) : null}
      </div>
      <p className="mt-s-4 flex items-center gap-s-3 rounded-box bg-paper px-s-5 py-s-4 text-caption text-text-2">
        <LockIcon />
        {t("signIn.pin")}
      </p>
    </div>
  );
}

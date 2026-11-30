"use client";

// A2 Log in or sign up (the boards V2AuthPhone, V2AuthPhoneError; F33): the user's own number in the kit's PhoneField,
// read as typed or pasted (`phone.ts`), and Send code → `POST /auth/otp/request` → the code's times in the tab store →
// A3. The same screens whether or not the number has an account (the contract). The number goes in the request body
// and the tab store only, never the URL. 422 VALIDATION is the number (the only field the user writes); 429 shows its
// wait: RATE_LIMITED from `Retry-After`, OTP_LOCKED until `lockedUntil` on the server's clock; a 503 with `Retry-After`
// (the SMS couldn't be handed over, F48) the same wait as RATE_LIMITED, never a resend by itself.
import { toProblem } from "@drop/api";
import { useLocale, useT, type Locale } from "@drop/i18n";
import { noBreak } from "@drop/ui";
import { Button, PhoneField } from "@drop/ui/kit";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useConfig } from "../../config/use-config";
import { api as appApi } from "../../lib/api";
import { withNext } from "../../lib/session-gate";
import { useChangeLocale, type LocaleDeps } from "../locale/use-change-locale";
import { AuthTopBar } from "./components/auth-top-bar";
import { LegalLine } from "./components/legal-line";
import {
  afterSeconds,
  instantOf,
  loginNotice,
  loginState,
  signupTokenHolder,
  useLoginState,
  type ServerInstant,
  signInWait,
} from "./login-state";
import { readPhone } from "./phone";
import { offsetOf, timed } from "./timed";
import { useCountdown } from "./use-countdown";
import { useWithNext } from "./use-with-next";

/** Why the code can't be asked for now, from the server's answer. */
type Refusal = { kind: "number" } | { kind: "limited" | "locked"; until: ServerInstant };

/** The wait a 429 or the 503 carries, as an instant on the server's clock (null when it says none). */
function waitOf(error: unknown): Refusal | null {
  const problem = toProblem(error);
  // The number line only for PHONE_INVALID; a VALIDATION without it (a body that isn't exact) is the generic error.
  if (problem.code === "VALIDATION" && problem.reason === "PHONE_INVALID")
    return { kind: "number" };
  if (problem.code === "RATE_LIMITED") {
    return { kind: "limited", until: afterSeconds(problem.retryAfterS ?? 1, 0) };
  }
  if (problem.code === "OTP_LOCKED") {
    const until = problem.lockedUntil
      ? instantOf(problem.lockedUntil, offsetOf(error))
      : afterSeconds(problem.retryAfterS ?? 1, 0);
    return { kind: "locked", until };
  }
  // The 503 with Retry-After (INTERNAL: the SMS couldn't be handed over; toProblem reads the status and the header,
  // never `detail`): the same wait, short or long (F48, drop-backend B16b: a spent SMS budget waits up to an hour). The
  // code request has no key and a short one may follow an SMS that went out, so it's never sent again by itself.
  if (problem.code === "UNKNOWN" && problem.retryAfterS !== undefined) {
    return { kind: "limited", until: afterSeconds(problem.retryAfterS, 0) };
  }
  return null;
}

export function LoginScreen(deps: LocaleDeps) {
  const api = deps.api ?? appApi;
  const t = useT("auth");
  /** A sign-in wait's line (F48b): in minutes from a minute up, rounded up; under a minute, the countdown. */
  const waitLine = (
    key: "phRateLimited" | "otpLocked",
    left: { ms: number | null; text: string },
  ) => {
    const reads = signInWait(left.ms ?? 0);
    return "minutes" in reads && left.ms !== null
      ? t(key, { minutes: reads.minutes })
      : // reads "auth.phRateLimitedSeconds", "auth.otpLockedSeconds"
        t(`${key}Seconds`, { time: left.text });
  };
  const tt = useT();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { phone: rule } = useConfig(api);
  const { changeLocale } = useChangeLocale(deps);
  // "Change" on A3 comes back with the number kept: the tab's number until the user types (read without a mismatch
  // when the exported HTML hydrates: none there, the tab's once mounted).
  const saved = useLoginState();
  const [typed, setTyped] = useState<string | null>(null);
  const read = readPhone(typed ?? saved?.phone.slice(4) ?? "", rule.leadingDigits);
  /** The user has left the field: a number still too short says so (the board's `91234`). */
  const [left, setLeft] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  // A4's refusal sent the user here with a line to show once: read as the screen mounts, then forgotten.
  const [notice, setNotice] = useState<"signupExpired" | null>(() => loginNotice.peek());
  useEffect(() => void loginNotice.take(), []);
  const wait = useCountdown(refusal && refusal.kind !== "number" ? refusal.until : null);
  const waiting = refusal !== null && refusal.kind !== "number" && wait.ms !== null && wait.ms > 0;
  const back = useWithNext("/welcome");

  const send = useMutation({
    mutationFn: (phone: string) =>
      timed(api.POST("/auth/otp/request", { body: { phone, channel: "sms", locale } })),
    onSuccess: ({ data, offsetMs }, phone) => {
      signupTokenHolder.set(null); // a new code: an older sign-up's token is nobody's now
      loginState.write({
        phone,
        expires: instantOf(data.expiresAt, offsetMs),
        resend: instantOf(data.resendAvailableAt, offsetMs),
      });
      router.push(withNext("/login/code"));
    },
    onError: (error) => setRefusal(waitOf(error)),
  });

  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const short = left && read.shown !== "" && !read.phone;
  const numberWrong = read.wrong || short || refusal?.kind === "number";
  // The board's example number stays on one line.
  const badLine = t("phHelpBad").replace(/\d{3} \d{3} \d{3}/, (example) => noBreak(example));
  const line = waiting
    ? waitLine(refusal!.kind === "locked" ? "otpLocked" : "phRateLimited", wait)
    : send.isError && !refusal
      ? toProblem(send.error).code === "NETWORK"
        ? tt("states.offTitle")
        : tt("common.errorTitle")
      : notice === "signupExpired"
        ? t("signupExpired")
        : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-white">
      <AuthTopBar backTo={back} onLocale={changeLocale} disabled={send.isPending} />
      <div className="flex flex-col px-page-x-auth pt-s-1">
        <h1 ref={heading} tabIndex={-1} className="text-h1 focus:outline-none">
          {t("phone")}
        </h1>
        <p className="mt-s-2 text-v2-body text-text-3">{t("phSub")}</p>
        <label className="mt-s-9 mb-s-2 text-caption font-bold" htmlFor="login-phone">
          {t("phLabel")}
        </label>
        <fieldset disabled={send.isPending} className="contents" onBlur={() => setLeft(true)}>
          <PhoneField
            id="login-phone"
            label={t("phLabel")}
            value={read.shown}
            onChange={(value) => {
              setTyped(value);
              setLeft(false);
              if (refusal?.kind === "number") setRefusal(null);
              setNotice(null);
            }}
            placeholder="9•• ••• •••"
            {...(numberWrong ? { error: badLine } : { help: t("phHelpOk") })}
          />
        </fieldset>
      </div>
      <div className="mt-auto flex flex-col gap-s-4 px-page-x-auth pt-s-8 pb-[18px]">
        {/* Always mounted: a refusal or its wait is read out as it appears. */}
        <p role="status" className="text-center text-caption text-red-text empty:hidden">
          {line ?? ""}
        </p>
        <Button
          onClick={() => {
            if (read.phone) {
              setRefusal(null);
              send.mutate(read.phone);
            }
          }}
          disabled={!read.phone || waiting}
          loading={send.isPending}
        >
          {t("send")}
        </Button>
        <p className="text-center text-caption text-text-2">{t("newHere")}</p>
        <LegalLine api={api} />
      </div>
    </main>
  );
}

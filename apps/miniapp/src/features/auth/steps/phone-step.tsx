"use client";

// The sign-in sheet's start, by phone (the board "V3 Sign in · start"; F79, A2's logic from F33): the user's own number
// in the kit's PhoneField, read as typed or pasted (`phone.ts`), and Send code → `POST /auth/otp/request` → the code's
// times in the tab store → the code step. The same step whether or not the number has an account (the contract). The
// number goes in the request body and the tab store only, never the URL, and shows in full only in the field (rule 9):
// the trust line names what other players may see, its public mask. 422 VALIDATION is the number (the only field the
// user writes); 429 shows its wait: RATE_LIMITED from `Retry-After`, OTP_LOCKED until `lockedUntil` on the server's
// clock; a 503 with `Retry-After` (the SMS couldn't be handed over, F48) the same wait as RATE_LIMITED, never a resend by
// itself.
import { toProblem, type ApiClient } from "@drop/api";
import { maskMsisdn } from "@drop/core-ts";
import { useLocale, useT, type Locale } from "@drop/i18n";
import { ChevronRightIcon, noBreak } from "@drop/ui";
import { Button, PhoneField } from "@drop/ui/kit";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useId, useState, type ReactNode } from "react";
import { useConfig } from "../../../config/use-config";
import { safeLinkHref } from "../../../lib/safe-link";
import { ShieldIcon } from "../components/auth-icons";
import { INLINE_LINK } from "../components/inline-link";
import {
  afterSeconds,
  instantOf,
  loginNotice,
  loginState,
  signupTokenHolder,
  useLoginState,
  useSignInWaitLine,
  type ServerInstant,
} from "../login-state";
import { readPhone } from "../phone";
import { offsetOf, timed } from "../timed";
import { useCountdown } from "../use-countdown";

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

/** What other players may see of a number not typed in full yet: the mask's shape, never a sample's digits (D1). */
const NO_NUMBER_MASK = "+251 ••• ••• •••";

export function PhoneStep({
  api,
  above,
  onSent,
  onBusy,
}: {
  api: ApiClient;
  /**
   * Above the number: where Continue with Telegram and its "or use your phone number" divider go once drop-backend has
   * a Telegram login (the owner wants it, 5 Dec 2026; F82). Nothing until then: never a button that can't work.
   */
  above?: ReactNode;
  /** The code is on its way: the code step. */
  onSent: () => void;
  /** While the request is out: the sheet doesn't close under it. */
  onBusy: (busy: boolean) => void;
}) {
  const t = useT("auth");
  const waitLine = useSignInWaitLine();
  const tt = useT();
  const locale = useLocale() as Locale;
  const config = useConfig(api);
  const fieldId = useId();
  // "Change" on the code step comes back with the number kept: the tab's number until the user types (read without a
  // mismatch when the exported HTML hydrates: none there, the tab's once mounted).
  const saved = useLoginState();
  const [typed, setTyped] = useState<string | null>(null);
  const read = readPhone(typed ?? saved?.phone.slice(4) ?? "", config.phone.leadingDigits);
  /** The user has left the field: a number still too short says so (the board's `91234`). */
  const [left, setLeft] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  // The nickname step's refusal sent the user here with a line to show once: read as the step mounts, then forgotten.
  const [notice, setNotice] = useState<"signupExpired" | null>(() => loginNotice.peek());
  useEffect(() => void loginNotice.take(), []);
  const wait = useCountdown(refusal && refusal.kind !== "number" ? refusal.until : null);
  const waiting = refusal !== null && refusal.kind !== "number" && wait.ms !== null && wait.ms > 0;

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
      onSent();
    },
    onError: (error) => setRefusal(waitOf(error)),
  });
  useEffect(() => onBusy(send.isPending), [send.isPending, onBusy]);

  const short = left && read.shown !== "" && !read.phone;
  const numberWrong = read.wrong || short || refusal?.kind === "number";
  // The example number in the line stays on one line.
  const badLine = t("phHelpBad").replace(/\d{3} \d{3} \d{3}/, (example) => noBreak(example));
  const line = waiting
    ? waitLine(refusal!.kind === "locked" ? "otpLocked" : "phRateLimited", wait.ms)
    : send.isError && !refusal
      ? toProblem(send.error).code === "NETWORK"
        ? tt("states.offTitle")
        : tt("common.errorTitle")
      : notice === "signupExpired"
        ? t("signupExpired")
        : null;
  const privacy = safeLinkHref(config.consent.privacyUrl[locale]);
  // What other players may see: the typed number's public mask once it is whole (`+251 9•• ••• •42`).
  const mask = (read.phone && maskMsisdn(read.phone)) || NO_NUMBER_MASK;

  return (
    <div className="flex flex-col">
      {above}
      <label className="mb-s-3 text-body-s font-bold" htmlFor={fieldId}>
        {t("signIn.phoneL")}
      </label>
      <fieldset disabled={send.isPending} className="contents" onBlur={() => setLeft(true)}>
        <PhoneField
          id={fieldId}
          label={t("signIn.phoneL")}
          value={read.shown}
          onChange={(value) => {
            setTyped(value);
            setLeft(false);
            if (refusal?.kind === "number") setRefusal(null);
            setNotice(null);
          }}
          placeholder="9•• ••• •••"
          {...(numberWrong ? { error: badLine } : {})}
        />
      </fieldset>
      <div className="mt-s-4 flex gap-s-3 text-caption text-text-2">
        <span className="mt-px text-green-text">
          <ShieldIcon />
        </span>
        <div className="min-w-0">
          <p>{t("signIn.trust", { mask: noBreak(mask) })}</p>
          {/* The links on their own row, each a 48 px box that wraps whole (never mid-line in Amharic). */}
          <p className="flex flex-wrap items-center gap-x-s-2">
            {privacy ? (
              <a href={privacy} target="_blank" rel="noopener noreferrer" className={INLINE_LINK}>
                {t("signIn.privacy")}
              </a>
            ) : (
              <span className="font-bold">{t("signIn.privacy")}</span>
            )}
            <span aria-hidden="true">·</span>
            <Link href="/winners/" prefetch={false} className={INLINE_LINK}>
              {t("signIn.past")}
            </Link>
          </p>
        </div>
      </div>
      {/* Always mounted: a refusal or its wait is read out as it appears. */}
      <p role="status" className="mt-s-5 text-center text-caption text-red-text empty:hidden">
        {line ?? ""}
      </p>
      <div className="mt-s-5">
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
          <span className="inline-flex items-center gap-s-2">
            {t("signIn.send")}
            <ChevronRightIcon className="size-5" />
          </span>
        </Button>
      </div>
    </div>
  );
}

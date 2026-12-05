"use client";

// The sign-in sheet's new player step (the board "V3 New player · nickname & 18+"; F79, A4's logic from F33): the
// number verified (its own mask), a nickname checked as typed with the Signup-Token, the server's suggestions as chips
// (read once on arrival, the first one filled in), the 18+ and Terms tick, and Create account → `POST /auth/signup` with
// one key for this sign-up (v4), the same key after no answer (a refused sign-up stores nothing, so the next body is
// judged afresh). SMS reminders go on (A4's default) and the language is the app's. 201 → `signIn`, and the sheet goes
// on. The token is in memory only: none → back to start.
import {
  busyDelayMs,
  configQuery,
  idempotencyHeader,
  newIdempotencyKey,
  rateLimitDelayMs,
  toProblem,
  unwrap,
  type ApiClient,
  type HandleRuleReason,
} from "@drop/api";
import { maskOwnMsisdn } from "@drop/core-ts";
import { useLocale, useT, type Locale } from "@drop/i18n";
import { CheckIcon } from "@drop/ui";
import { Button } from "@drop/ui/kit";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useConfig } from "../../../config/use-config";
import type { Session } from "../../../lib/session";
import { reasonLine } from "../../handle/handle-lines";
import { NicknameField } from "../../handle/nickname-field";
import { useHandleCheck } from "../../handle/use-handle-check";
import { ArrowRightIcon } from "../components/auth-icons";
import { CheckCard } from "../components/check-card";
import { LegalLine } from "../components/legal-line";
import {
  loginNotice,
  loginState,
  signupTokenHolder,
  useLoginState,
  useSignupToken,
} from "../login-state";
import { timed } from "../timed";

/** A 429's or the busy 503's wait (nothing was stored), when short enough to wait through. */
const resendDelayMs = (error: unknown) => rateLimitDelayMs(error) ?? busyDelayMs(error);

type Refusal =
  | { kind: "taken" }
  | { kind: "invalid"; reason: HandleRuleReason | undefined }
  | { kind: "consent" }
  | { kind: "offline" }
  | { kind: "error" };

export function NicknameStep({
  api,
  session,
  onSigningUp,
  onStartAgain,
  onBusy,
}: {
  api: ApiClient;
  session: Session;
  /**
   * True just before the new account's session is adopted, so the sheet goes on as a new player's (Home without `next`);
   * false again if that sign-in fails (a later sign-in is a returning player's).
   */
  onSigningUp: (signingUp: boolean) => void;
  /** No token, or the token refused: back to start (with its line when refused). */
  onStartAgain: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const t = useT("auth");
  const tt = useT();
  const locale = useLocale() as Locale;
  const queryClient = useQueryClient();
  const config = useConfig(api);
  const phone = useLoginState()?.phone;
  const own = phone ? maskOwnMsisdn(phone) : null;
  // The token is this page's memory: none after a reload. Without one: back to start, unless this step just used it up.
  const token = useSignupToken();
  const leaving = useRef(false);
  useEffect(() => {
    if (token === null && !leaving.current) onStartAgain();
  }, [token, onStartAgain]);

  const [handle, setHandle] = useState("");
  const [adult, setAdult] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const check = useHandleCheck(api, handle, {
    own: "",
    rule: config.handle,
    ...(token ? { signupToken: token } : {}),
  });
  /** One key for this sign-up: the same after no answer, and for a corrected body after a refusal (the contract). */
  const key = useRef(newIdempotencyKey());

  /** The token was refused (401 on a check or the suggestions, SIGNUP_TOKEN_INVALID on Create): start, with its line. */
  const startAgain = useCallback(() => {
    leaving.current = true;
    signupTokenHolder.set(null);
    loginNotice.set("signupExpired");
    onStartAgain();
  }, [onStartAgain]);
  const expiredOnCheck = check.kind === "signupExpired";
  useEffect(() => {
    if (expiredOnCheck) startAgain();
  }, [expiredOnCheck, startAgain]);

  // The server's suggestions, once on arrival: the first fills the field if the user hasn't typed. A failure shows no
  // chips (the field still works); a refused token starts again. Once per step (a ref, so StrictMode's second effect run
  // sends nothing); an answer after the step has gone is dropped.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const suggested = useRef(false);
  useEffect(() => {
    if (!token || suggested.current) return;
    suggested.current = true;
    unwrap(api.GET("/handles/suggest", { headers: { "Signup-Token": token } })).then(
      ({ handles }) => {
        if (!alive.current) return;
        setSuggestions(handles);
        setHandle((typed) => (typed === "" ? (handles[0] ?? "") : typed));
      },
      (error: unknown) => {
        if (alive.current && toProblem(error).code === "UNAUTHENTICATED") startAgain();
      },
    );
  }, [api, token, startAgain]);

  const create = useMutation({
    mutationFn: (body: {
      signupToken: string;
      handle: string;
      locale: Locale;
      smsReminders: boolean;
      consentVersion: string;
    }) =>
      timed(
        api.POST("/auth/signup", {
          params: { header: idempotencyHeader(key.current) },
          body: { ...body, isAdult: true },
        }),
      ),
    // A busy 503 (INTERNAL + Retry-After, never `detail`) changed nothing: the same key and body after the wait. Never
    // two sends at once (Create's tap latch and `loading`): a same-key repeat after the 201 mints a fresh session and
    // revokes the one held (0.13.25).
    retry: (failures, error) => failures < 3 && resendDelayMs(error) !== null,
    retryDelay: (_failures, error) => resendDelayMs(error) ?? 0,
    onSuccess: async ({ data }) => {
      // Adopted under the cross-tab lock (F70): Create stays busy until it lands. An answer without a session, or a
      // sign-in that fails, is the error line, with the token kept.
      onSigningUp(true);
      try {
        await session.signIn(data);
      } catch (error) {
        onSigningUp(false);
        throw error;
      }
      leaving.current = true;
      loginState.clear(); // even if the sheet has gone meanwhile (review Q3)
      signupTokenHolder.set(null); // the sheet goes on
    },
    onError: (error, variables) => {
      const problem = toProblem(error);
      if (problem.code === "SIGNUP_TOKEN_INVALID") {
        startAgain();
        return;
      }
      if (problem.code === "VALIDATION") {
        // An older consent version is the only field the user can't correct: read /config again, and ask for the tick
        // again only if its version moved on. Any other VALIDATION (a body that isn't exact) is the generic error.
        void queryClient.fetchQuery({ ...configQuery(api), staleTime: 0 }).then(
          (fresh) => {
            if (fresh.consent.currentVersion !== variables.consentVersion) {
              setAdult(false);
              setRefusal({ kind: "consent" });
            } else setRefusal({ kind: "error" });
          },
          () => setRefusal({ kind: "error" }),
        );
        return;
      }
      setRefusal(
        problem.code === "HANDLE_TAKEN"
          ? { kind: "taken" }
          : problem.code === "HANDLE_INVALID"
            ? { kind: "invalid", reason: problem.reason }
            : problem.code === "NETWORK"
              ? { kind: "offline" }
              : { kind: "error" },
      );
    },
  });
  useEffect(() => onBusy(create.isPending), [create.isPending, onBusy]);

  if (token === null) return null; // on the way back to start

  const fieldError =
    refusal?.kind === "taken"
      ? t("nickTaken")
      : refusal?.kind === "invalid"
        ? refusal.reason
          ? reasonLine(t, refusal.reason, config.handle)
          : t("nickNotAllowed")
        : undefined;
  const line =
    refusal?.kind === "consent"
      ? t("consentChanged")
      : refusal?.kind === "offline"
        ? tt("states.offTitle")
        : refusal?.kind === "error"
          ? tt("common.errorTitle")
          : "";
  // A check that didn't answer (offline, busy) doesn't block: `POST /auth/signup` decides.
  const ready =
    adult && (check.kind === "free" || check.kind === "unknown") && !fieldError && !!token;
  const pick = (value: string) => {
    setHandle(value);
    setRefusal(null);
  };

  return (
    <div className="flex flex-col">
      {own ? (
        <p className="mb-s-6 flex items-center gap-s-4 rounded-box bg-green-tint px-s-5 py-s-4 text-body-s font-bold text-green-text">
          <span className="flex size-7 flex-none items-center justify-center rounded-pill bg-green-text text-white">
            <CheckIcon className="size-4" />
          </span>
          <span dir="ltr" lang="en" translate="no" className="tabular-nums">
            {own}
          </span>
        </p>
      ) : null}
      <NicknameField
        value={handle}
        onChange={pick}
        check={check}
        rule={config.handle}
        help={t("signIn.nickHelp")}
        {...(fieldError ? { error: fieldError } : {})}
        disabled={create.isPending}
      />
      {suggestions.length > 0 ? (
        <ul className="mt-s-3 flex flex-wrap gap-s-3">
          {suggestions.map((suggestion) => (
            <li key={suggestion}>
              <button
                type="button"
                onClick={() => pick(suggestion)}
                aria-pressed={handle === suggestion}
                disabled={create.isPending}
                className={`min-h-tap-min rounded-pill px-s-5 text-body-s font-bold focus-ring ${
                  handle === suggestion
                    ? "bg-indigo text-white"
                    : "bg-paper text-text shadow-[inset_0_0_0_1px_var(--c-line)]"
                }`}
              >
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-s-6">
        <CheckCard checked={adult} onChange={setAdult} disabled={create.isPending}>
          {t("signIn.age")}
        </CheckCard>
        {/* What the box accepts, readable (F70, F70b: "Links only"), outside the label: a tap opens the page. */}
        <LegalLine api={api} linksOnly />
      </div>
      <p role="status" className="mt-s-2 text-center text-caption text-red-text empty:hidden">
        {line}
      </p>
      <div className="mt-s-4">
        <Button
          onClick={() =>
            token &&
            create.mutate({
              signupToken: token,
              handle,
              locale,
              smsReminders: true,
              consentVersion: config.consent.currentVersion,
            })
          }
          disabled={!ready}
          loading={create.isPending}
        >
          <span className="inline-flex items-center gap-s-3">
            {t("signIn.create")}
            <ArrowRightIcon />
          </span>
        </Button>
      </div>
    </div>
  );
}

"use client";

// A4 Welcome! One last step (the board V2AuthProfile; F33): a new number picks a nickname (checked as typed with the
// Signup-Token, Suggest offers the server's three), the language, the SMS notices (`smsReminders`, on by default;
// `newDropAlerts` isn't asked here), and ticks 18+ and the Terms. Create account → `POST /auth/signup` with one key for
// this sign-up (v4), the same key after no answer (a refused sign-up stores nothing, so the next body is judged
// afresh). 201 → `signIn`, and the session gate takes the user on. The token is in memory only: none → back to A2.
import {
  busyDelayMs,
  idempotencyHeader,
  newIdempotencyKey,
  configQuery,
  rateLimitDelayMs,
  toProblem,
  unwrap,
  type HandleRuleReason,
} from "@drop/api";
import { useLocale, useT, type Locale } from "@drop/i18n";
import { Button } from "@drop/ui/kit";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import { withNext } from "../../lib/session-gate";
import { reasonLine } from "../handle/handle-lines";
import { NicknameField } from "../handle/nickname-field";
import { useHandleCheck } from "../handle/use-handle-check";
import { useChangeLocale, type LocaleDeps } from "../locale/use-change-locale";
import { AuthTopBar } from "./components/auth-top-bar";
import { SwapIcon } from "./components/auth-icons";
import { CheckCard } from "./components/check-card";
import { LegalLine } from "./components/legal-line";
import { LanguageToggle } from "./components/language-toggle";
import { Switch } from "./components/switch";
import { loginNotice, signupTokenHolder, useSignupToken } from "./login-state";
import { timed } from "./timed";

/** A 429's or the busy 503's wait (nothing was stored), when short enough to wait through. */
const resendDelayMs = (error: unknown) => rateLimitDelayMs(error) ?? busyDelayMs(error);

type Refusal =
  | { kind: "taken" }
  | { kind: "invalid"; reason: HandleRuleReason | undefined }
  | { kind: "consent" }
  | { kind: "offline" }
  | { kind: "error" };

export function SignupScreen(deps: LocaleDeps) {
  const api = deps.api ?? appApi;
  const session = deps.session ?? appSession;
  const t = useT("auth");
  const tt = useT();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const queryClient = useQueryClient();
  const config = useConfig(api);
  const { changeLocale } = useChangeLocale(deps);
  const ids = { sms: useId(), smsSub: useId() };
  // The token is this page's memory: none after a reload (the exported HTML shows the frame). Without one: back to
  // A2, unless this screen just used it up (signed up, or refused).
  const token = useSignupToken();
  const leaving = useRef(false);
  useEffect(() => {
    if (token === null && !leaving.current) router.replace(withNext("/login"));
  }, [token, router]);

  const [handle, setHandle] = useState("");
  const [sms, setSms] = useState(true);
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

  /** The token was refused (401 on a check or Suggest, SIGNUP_TOKEN_INVALID on Create): back to A2 with its line. */
  const startAgain = useCallback(() => {
    leaving.current = true;
    signupTokenHolder.set(null);
    loginNotice.set("signupExpired");
    router.replace(withNext("/login"));
  }, [router]);
  const expiredOnCheck = check.kind === "signupExpired";
  useEffect(() => {
    if (expiredOnCheck) startAgain();
  }, [expiredOnCheck, startAgain]);

  const suggest = useMutation({
    mutationFn: () =>
      unwrap(api.GET("/handles/suggest", { headers: { "Signup-Token": token ?? "" } })),
    onSuccess: ({ handles }) => {
      const [first, ...rest] = handles;
      if (first) setHandle(first);
      setSuggestions(rest);
      setRefusal(null);
    },
    onError: (error) => {
      const code = toProblem(error).code;
      if (code === "UNAUTHENTICATED") startAgain();
      else setRefusal({ kind: code === "NETWORK" ? "offline" : "error" });
    },
  });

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
      await session.signIn(data);
      leaving.current = true;
      signupTokenHolder.set(null); // the gate takes the user on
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

  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  if (token === null) return null; // on the way back to A2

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

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-white">
      <AuthTopBar onLocale={changeLocale} disabled={create.isPending} />
      <div className="flex flex-col px-page-x-auth pt-s-1">
        <h1 ref={heading} tabIndex={-1} className="text-h1 focus:outline-none">
          {t("pfTitle")}
        </h1>
        <p className="mt-s-2 text-v2-body text-text-3">{t("pfSub")}</p>
        <div className="mt-s-8">
          <NicknameField
            value={handle}
            onChange={(value) => {
              setHandle(value);
              setRefusal(null);
            }}
            check={check}
            rule={config.handle}
            help={t("nickHelp")}
            {...(fieldError ? { error: fieldError } : {})}
            disabled={create.isPending}
            trailing={
              <button
                type="button"
                onClick={() => {
                  const [next, ...rest] = suggestions;
                  if (next) {
                    setHandle(next);
                    setSuggestions(rest);
                    setRefusal(null);
                  } else if (token) suggest.mutate();
                }}
                aria-busy={suggest.isPending || undefined}
                className="mr-s-3 flex min-h-tap-min items-center gap-s-2 rounded-md bg-paper px-s-4 text-caption font-bold text-text focus-ring"
              >
                <SwapIcon />
                {t("suggest")}
              </button>
            }
          />
        </div>
        <div className="mt-s-7 rounded-v2-card bg-paper px-s-6 py-s-1">
          <div className="flex min-h-13 items-center justify-between gap-s-4 border-b border-line">
            <span className="text-body-s font-bold">{t("language")}</span>
            <LanguageToggle
              label={t("language")}
              onChange={changeLocale}
              disabled={create.isPending}
            />
          </div>
          <div className="flex min-h-13 items-center justify-between gap-s-4 py-s-2">
            <span className="min-w-0">
              <span id={ids.sms} className="block text-body-s font-bold">
                {t("smsLabel")}
              </span>
              <span id={ids.smsSub} className="block text-micro text-text-3">
                {t("smsSub")}
              </span>
            </span>
            <Switch
              checked={sms}
              onChange={setSms}
              labelledBy={ids.sms}
              describedBy={ids.smsSub}
              disabled={create.isPending}
            />
          </div>
        </div>
        <div className="mt-s-6">
          <CheckCard checked={adult} onChange={setAdult} disabled={create.isPending}>
            {t("ageText")}
          </CheckCard>
          {/* What the box accepts, readable (F70, the PM): the linked Terms · Privacy alone (F70b, the owner: "Links
              only"), outside the label, so a tap on a link opens the page and never ticks the box. Its 48 px links give
              the gap under the card. */}
          <LegalLine api={api} linksOnly />
        </div>
      </div>
      <div className="mt-auto flex flex-col gap-s-3 px-page-x-auth pt-s-8 pb-[18px]">
        <p role="status" className="text-center text-caption text-red-text empty:hidden">
          {line}
        </p>
        <Button
          onClick={() =>
            token &&
            create.mutate({
              signupToken: token,
              handle,
              locale,
              smsReminders: sms,
              consentVersion: config.consent.currentVersion,
            })
          }
          disabled={!ready}
          loading={create.isPending}
        >
          {t("create")}
        </Button>
        <p className="text-center text-micro text-text-3">{t("pfFoot")}</p>
      </div>
    </main>
  );
}

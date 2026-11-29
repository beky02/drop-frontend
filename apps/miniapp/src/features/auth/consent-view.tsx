"use client";

// The consent view (F33a, on the V2 kit; F02c's A1 before it): a signed-in user the server wants consent from sees it
// at `/welcome` — the rules they accept (`welcome.*`, versioned by CONSENT_VERSION), the privacy note, the 18+ tick
// and "Get started" → `POST /me/consent` (useAcceptConsent: one key per acceptance, the same key on a resend). The
// button is locked until the tick, and busy — the tick and the language too — until the server answers; a failure
// shows its line above the button and the next tap retries. The session gate takes the user on once it is recorded.
import { toProblem } from "@drop/api";
import { useT } from "@drop/i18n";
import { InfoIcon, WifiOffIcon } from "@drop/ui";
import { Button } from "@drop/ui/kit";
import { useEffect, useRef, useState } from "react";
import { useChangeLocale, type LocaleDeps } from "../locale/use-change-locale";
import { useAcceptConsent } from "../welcome/use-accept-consent";
import { CheckCard } from "./components/check-card";
import { LanguageToggle } from "./components/language-toggle";

/** The six rules (`welcome.rules.0–5`): the text a user consents to, versioned by CONSENT_VERSION. */
const RULES = ["0", "1", "2", "3", "4", "5"] as const;

export function ConsentView(deps: LocaleDeps) {
  const t = useT("welcome");
  const [adult, setAdult] = useState(false);
  const { changeLocale } = useChangeLocale(deps);
  const { accept, isPending, error } = useAcceptConsent(deps);
  // It replaces whatever was on screen (a CONSENT_REQUIRED mid-session too): focus the heading so it is read.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  // A new tap starts a new attempt, which clears `error`: the line empties while it sends.
  const failure = !error ? null : toProblem(error).code === "NETWORK" ? "offline" : "error";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-white">
      <div className="flex h-14 items-center justify-end px-s-7">
        <LanguageToggle label={t("language")} onChange={changeLocale} disabled={isPending} />
      </div>
      <div className="flex flex-col px-page-x-auth">
        <h1 ref={heading} tabIndex={-1} className="text-h1 text-balance focus:outline-none">
          {t("title")}
        </h1>
        <p className="mt-s-2 text-v2-body text-text-3">{t("subtitle")}</p>
        <section aria-labelledby="consent-rules" className="mt-s-8 rounded-v2-card bg-paper p-s-7">
          <h2 id="consent-rules" className="text-v2-title">
            {t("rulesTitle")}
          </h2>
          {/* role="list": Safari drops a list's role when list-style is none (VoiceOver would hear no list). */}
          <ol role="list" className="mt-s-5 flex flex-col gap-s-5">
            {RULES.map((rule, index) => (
              <li key={rule} className="flex items-start gap-s-5">
                <span
                  aria-hidden="true"
                  className="flex size-6 flex-none items-center justify-center rounded-pill bg-indigo text-micro font-bold text-white"
                >
                  {index + 1}
                </span>
                <span className="text-body-s text-text-2">{t(`rules.${rule}`)}</span>
              </li>
            ))}
          </ol>
        </section>
        <p className="mt-s-7 flex items-start gap-s-3 text-caption text-text-3">
          <InfoIcon className="mt-px flex-none" />
          <span>{t("privacy")}</span>
        </p>
      </div>
      {/* The action stays on screen: at the bottom when everything fits, pinned over the rules when it doesn't. */}
      <div className="sticky bottom-0 mt-auto flex flex-col gap-s-3 bg-white px-page-x-auth pt-s-7 pb-[18px]">
        <CheckCard checked={adult} onChange={setAdult} disabled={isPending}>
          {t("adult")}
        </CheckCard>
        {/* Before the button, so a screen reader hears what the tap means before reaching it. */}
        <p className="text-caption text-text-3">{t("accept")}</p>
        {/* Always mounted and never display:none, so a screen reader reads a failure as it appears. */}
        <p
          role="alert"
          className="flex items-start gap-s-3 text-caption text-red-text empty:hidden"
        >
          {failure === "offline" ? (
            <>
              <WifiOffIcon className="mt-px flex-none" />
              <span>{t("errorOffline")}</span>
            </>
          ) : failure === "error" ? (
            <>
              <InfoIcon className="mt-px flex-none" />
              <span>{t("error")}</span>
            </>
          ) : null}
        </p>
        <Button
          onClick={() => accept(adult)}
          disabled={!adult}
          loading={isPending}
          busyLabel={t("sending")}
        >
          {t("cta")}
        </Button>
      </div>
    </main>
  );
}

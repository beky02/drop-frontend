"use client";

// The consent view (F33a, on the V2 kit; F02c's A1 before it): a signed-in user the server wants consent from sees it
// at `/welcome` — V2's approved lines only (the owner, 29 Nov 2026, F35): A1's title and its two facts, A4's 18+ tick,
// and "Get started" → `POST /me/consent` with the server's `config.consent.currentVersion` (useAcceptConsent: one key
// per acceptance, the same key on a resend). V1's rules list, subtitle, privacy note and "you accept these rules" are
// gone (two of the rules had become false). The
// button is locked until the tick, and busy — the tick and the language too — until the server answers; a failure
// shows its line above the button and the next tap retries. The session gate takes the user on once it is recorded.
import { toProblem } from "@drop/api";
import { useT } from "@drop/i18n";
import { CheckIcon, InfoIcon, WifiOffIcon } from "@drop/ui";
import { Button } from "@drop/ui/kit";
import { useEffect, useRef, useState } from "react";
import { useChangeLocale, type LocaleDeps } from "../locale/use-change-locale";
import { useAcceptConsent } from "../welcome/use-accept-consent";
import { CheckCard } from "./components/check-card";
import { LanguageToggle } from "./components/language-toggle";

/** A1's facts that aren't pending (as Welcome shows them): its "Join a drop from ETB 5" waits for its money line. */
const FACTS = ["fact2", "fact3"] as const;

export function ConsentView(deps: LocaleDeps) {
  const t = useT("welcome");
  const auth = useT("auth");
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
          {auth("title")}
        </h1>
        <ul className="mt-s-4 flex flex-col gap-s-3">
          {FACTS.map((fact) => (
            <li key={fact} className="flex items-center gap-s-4 text-body-s text-text-2">
              <span className="flex size-6 flex-none items-center justify-center rounded-pill bg-green-tint text-green-text">
                <CheckIcon />
              </span>
              {auth(fact)}
            </li>
          ))}
        </ul>
      </div>
      {/* The action stays on screen: at the bottom when everything fits, pinned over the facts when it doesn't. */}
      <div className="sticky bottom-0 mt-auto flex flex-col gap-s-3 bg-white px-page-x-auth pt-s-7 pb-[18px]">
        <CheckCard checked={adult} onChange={setAdult} disabled={isPending}>
          {auth("ageText")}
        </CheckCard>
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

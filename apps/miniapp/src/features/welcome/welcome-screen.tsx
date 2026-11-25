"use client";

import { toProblem } from "@drop/api";
import { LOCALES, LOCALE_NAMES, useLocale, useT } from "@drop/i18n";
import { Button, Checkbox, InfoIcon, ToggleGroup, WifiOffIcon } from "@drop/ui";
import { useEffect, useRef, useState } from "react";
import { useChangeLocale, type LocaleDeps } from "../locale/use-change-locale";
import { useAcceptConsent } from "./use-accept-consent";

/** A1's six rules (`welcome.rules.0–5`): the text a user consents to, versioned by CONSENT_VERSION. */
const RULES = ["0", "1", "2", "3", "4", "5"] as const;

const LANGUAGES = LOCALES.map((locale) => ({
  value: locale,
  label: LOCALE_NAMES[locale],
  lang: locale,
}));

/**
 * A1 Welcome (design-spec §4; no exported frame, F02c plan decision 10): the rules, the privacy note, the 18+ box and
 * "Get started" → `POST /me/consent`, with the language switch before consent. The button is locked until the box is
 * ticked, and busy — the box and the switch locked too — until the server answers; a failure shows an alert above it
 * and the next tap retries. Shown only to a signed-in user who hasn't consented (`SessionGate`).
 */
export function WelcomeScreen(deps: LocaleDeps) {
  const t = useT("welcome");
  const locale = useLocale();
  const [adult, setAdult] = useState(false);
  const { changeLocale } = useChangeLocale(deps);
  const { accept, isPending, error } = useAcceptConsent(deps);
  // A1 replaces whatever was on screen (first launch, or a CONSENT_REQUIRED mid-session), and every route has the same
  // document title, so the route announcer stays silent: move focus to the heading so a screen reader reads it.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  // A new tap starts a new attempt, which clears `error`: the alert empties while it sends.
  const failure = !error ? null : toProblem(error).code === "NETWORK" ? "offline" : "error";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper px-4 pt-3">
      <div className="flex justify-end">
        <ToggleGroup
          label={t("language")}
          options={LANGUAGES}
          value={locale}
          onChange={changeLocale}
          disabled={isPending}
        />
      </div>

      <h1
        ref={heading}
        tabIndex={-1}
        className="mt-2 text-display text-balance text-indigo focus:outline-none"
      >
        {t("title")}
      </h1>
      <p className="mt-1 text-body text-v1-secondary">{t("subtitle")}</p>

      <section aria-labelledby="welcome-rules" className="mt-5 rounded-card bg-white p-4">
        <h2 id="welcome-rules" className="text-title text-indigo">
          {t("rulesTitle")}
        </h2>
        {/* role="list": Safari drops a list's role when list-style is none (VoiceOver would hear no list). */}
        <ol role="list" className="mt-3 flex flex-col gap-3">
          {RULES.map((rule, index) => (
            <li key={rule} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-indigo text-small font-bold text-white"
              >
                {index + 1}
              </span>
              <span className="text-body text-v1-body">{t(`rules.${rule}`)}</span>
            </li>
          ))}
        </ol>
      </section>

      <p className="mt-4 flex items-start gap-2 text-small text-v1-secondary">
        <InfoIcon className="mt-px" />
        <span>{t("privacy")}</span>
      </p>

      {/* The action stays on screen: at the bottom when everything fits, pinned over the rules when a longer text
          (Amharic with an alert) needs a scroll (plan decision 10). */}
      <div className="sticky bottom-0 -mx-4 mt-auto bg-paper px-4 pt-4 pb-6">
        <Checkbox label={t("adult")} checked={adult} onChange={setAdult} disabled={isPending} />
        {/* Before the button, so a screen reader hears what the tap means before reaching it. */}
        <p className="mt-1 text-small text-v1-secondary">{t("accept")}</p>
        {/* Always mounted and never display:none, so a screen reader reads a failure as it appears. */}
        <p role="alert" className="mt-2 flex items-start gap-2 text-small text-outbid empty:mt-0">
          {failure === "offline" ? (
            <>
              <WifiOffIcon className="mt-px" />
              <span>{t("errorOffline")}</span>
            </>
          ) : failure === "error" ? (
            <>
              <InfoIcon className="mt-px" />
              <span>{t("error")}</span>
            </>
          ) : null}
        </p>
        <Button
          onClick={() => accept(adult)}
          disabled={!adult}
          busy={isPending}
          busyLabel={t("sending")}
          className="mt-3"
        >
          {t("cta")}
        </Button>
      </div>
    </main>
  );
}

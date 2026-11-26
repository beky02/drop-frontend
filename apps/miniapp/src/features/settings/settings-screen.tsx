"use client";

import { meQuery, toProblem, type ApiClient, type Schemas } from "@drop/api";
import { LOCALES, LOCALE_NAMES, useFormatEtb, useLocale, useT, type Locale } from "@drop/i18n";
import {
  BOTTOM_NAV_SPACE,
  BottomNav,
  SettingsRow,
  States,
  Switch,
  ToggleGroup,
  noBreak,
  type NavItem,
  type NavLinkProps,
  type RowLinkProps,
} from "@drop/ui";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { useChangeLocale } from "../locale/use-change-locale";
import { useSavePreference } from "./use-save-preference";

export interface SettingsDeps {
  api?: ApiClient;
  session?: Session;
}

/** The bottom nav's routes (trailing slash: the static export's own paths). */
const NAV: Record<NavItem, `/${string}`> = {
  drops: "/",
  wallet: "/wallet/",
  settings: "/settings/",
};

/** The language switch's options, each named in its own language (as A1's). */
const LANGUAGES = LOCALES.map((locale) => ({
  value: locale,
  label: LOCALE_NAMES[locale],
  lang: locale,
}));

/** No prefetch: on 3G a route's payload would compete with the page's own data (CLAUDE.md rule 10). */
function AppLink({ href, ...props }: NavLinkProps | RowLinkProps) {
  return <Link href={href} prefetch={false} {...props} />;
}

/**
 * F2 Settings (design-spec §4, §8.3; F10a plan): the user's profile from `/me` (handle, their own masked number from
 * the API), the Play rows (How it works, Fairness, My limits) and the App rows (Language, Drop reminders, Show my
 * number to bidders, Help). Each switch shows the server's value and saves through `PATCH /me/preferences`; no switch
 * shows before `/me` has answered, so none starts from a value the app made up. Outside telebirr (no session): the
 * rows that need no account and the language, kept on this phone.
 */
export function SettingsScreen({ api = appApi, session = appSession }: SettingsDeps) {
  const t = useT();
  const { settled, signedIn } = useSettledSession(session);
  const me = useQuery({ ...meQuery(api), enabled: signedIn });

  let body: ReactNode;
  if (!settled || (signedIn && me.isPending)) {
    body = <States state="loading" count={1} />;
  } else if (!signedIn || me.data) {
    // The data first: a failed re-read (after a save, on focus) keeps the page and the save's alert (review Q1).
    body = <Groups me={signedIn ? me.data : undefined} api={api} session={session} />;
  } else {
    const retry = () => void me.refetch();
    body =
      toProblem(me.error).code === "NETWORK" ? (
        <States state="offline" onRetry={retry} retryBusy={me.isFetching} />
      ) : (
        <GenericError onRetry={retry} busy={me.isFetching} />
      );
  }

  return (
    <main
      className={`mx-auto flex min-h-dvh max-w-md flex-col gap-4 bg-paper px-4 pt-4 ${BOTTOM_NAV_SPACE}`}
    >
      <h1 className="text-display text-indigo">{t("settings.title")}</h1>
      {body}
      <BottomNav current="settings" hrefs={NAV} Link={AppLink} />
    </main>
  );
}

/** The profile and both groups: with `me` the user's own, without it (no session) only what needs no account. */
function Groups({
  me,
  api,
  session,
}: {
  me: Schemas["Me"] | undefined;
  api: ApiClient;
  session: Session;
}) {
  const t = useT("settings");
  const etb = useFormatEtb();
  const playId = useId();
  const appId = useId();
  const locale = useLocale() as Locale;
  const language = useChangeLocale({ api, session });
  const reminders = useSavePreference("remindersEnabled", { api, session });
  const phone = useSavePreference("showMaskedPhone", { api, session });
  const failed = reminders.failed || phone.failed || language.error !== null;
  // A failure is said under the switches; on a short screen (Amharic's taller rows) that can be under the floating
  // nav, so it scrolls into view above it (the scroll margin is the nav's space; review D1).
  const alertRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (failed) alertRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [failed]);
  const prefs = me?.preferences;

  return (
    <>
      {me ? (
        <section className="flex items-center gap-3 rounded-card bg-white p-4">
          <span
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-indigo text-title text-white"
          >
            {me.handle.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="text-title text-indigo">{me.handle}</p>
            {/* The user's own number, masked by the server (rule 9, design-spec §8.4), then how they signed in: two
                lines, so neither is split at 360 px and no separator is joined to a translation (review A4, D7). */}
            <p className="text-small text-v1-secondary">{noBreak(me.phoneMasked)}</p>
            <p className="text-small text-v1-secondary">{t("viaTelebirr")}</p>
          </div>
        </section>
      ) : (
        <p className="rounded-card bg-white p-4 text-body text-v1-secondary">{t("signedOut")}</p>
      )}

      <section aria-labelledby={playId}>
        <h2 id={playId} className="px-1 text-small font-bold text-v1-secondary">
          {t("groupPlay")}
        </h2>
        <ul className="mt-2 rounded-card bg-white px-4">
          <SettingsRow
            href="/settings/how/"
            label={t("how")}
            description={t("howSub")}
            Link={AppLink}
          />
          <SettingsRow
            href="/settings/fairness/"
            label={t("fair")}
            description={t("fairSub")}
            Link={AppLink}
          />
          <SettingsRow
            href="/settings/limits/"
            label={t("limits")}
            description={
              me
                ? t("limitsSub", {
                    daily: noBreak(etb(me.limits.dailyLimitSantim)),
                    monthly: noBreak(etb(me.limits.monthlyLimitSantim)),
                  })
                : undefined
            }
            Link={AppLink}
          />
        </ul>
      </section>

      <section aria-labelledby={appId}>
        <h2 id={appId} className="px-1 text-small font-bold text-v1-secondary">
          {t("groupApp")}
        </h2>
        <div className="mt-2 rounded-card bg-white px-4">
          <div className="flex min-h-12 flex-wrap items-center justify-between gap-3 border-b border-line py-3">
            <p className="text-body text-indigo">{t("lang")}</p>
            <ToggleGroup
              label={t("lang")}
              options={LANGUAGES}
              value={locale}
              onChange={(next) => language.changeLocale(next)}
              disabled={language.isPending}
            />
          </div>
          {me && prefs ? (
            <>
              <div className="border-b border-line">
                <Switch
                  label={t("alerts")}
                  description={t("alertsSub")}
                  checked={prefs.remindersEnabled}
                  onChange={reminders.save}
                  busy={reminders.busy}
                />
              </div>
              <div className="border-b border-line">
                <Switch
                  label={t("showPhone")}
                  description={
                    prefs.showMaskedPhone
                      ? t("showPhoneSub", { mask: noBreak(me.phoneMasked) })
                      : t("showPhoneSubOff")
                  }
                  checked={prefs.showMaskedPhone}
                  onChange={phone.save}
                  busy={phone.busy}
                />
              </div>
            </>
          ) : null}
          {/* Under the switches it is about, never below the page where the bottom nav covers it (review D1); always in
              the tree, so a failure is read when its text arrives. */}
          <p
            ref={alertRef}
            role="alert"
            className="scroll-mb-[calc(6rem+env(safe-area-inset-bottom))] text-small text-outbid"
          >
            {/* Empty, it takes no height; the spacing comes with the message. */}
            {failed ? <span className="block pb-3">{t("saveFailed")}</span> : null}
          </p>
          <ul>
            <SettingsRow
              href="/settings/help/"
              label={t("help")}
              description={t("helpSub")}
              Link={AppLink}
            />
          </ul>
        </div>
      </section>
    </>
  );
}

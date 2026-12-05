"use client";

// V3's guest header on Home (docs/drop-handoff-v3/FRONTEND.md §2 item 1; F77): the shell's AppHeader with the logo, the
// language chip (to the other language; a guest's choice stays on the device, use-change-locale.ts) and Sign in (A1,
// F79's sheet once it merges). Home draws it, not the shell (app-shell.tsx), so no other page's first load carries it.
import { useLocale, useT } from "@drop/i18n";
import { AppHeader, GuestActions } from "@drop/ui/kit";
import { ShellLink } from "../../shell/shell-link";
import { useChangeLocale } from "../locale/use-change-locale";
import type { HomeDeps } from "./home-data";
import { signInHref } from "./sign-in-href";

/** Each language's short name in its own script, the same in either locale (as A1's toggle: "አማ | EN"). */
const SHORT = { am: "አማ", en: "EN" } as const;

export function GuestHeader({ deps }: { deps: HomeDeps }) {
  const home = useT("home");
  const locale = useLocale();
  const { changeLocale } = useChangeLocale(deps);
  const other = locale === "am" ? "en" : "am";
  return (
    // The shell's header box (sticky, `[data-shell]` for checkScreen's axe pass), full width above the page.
    <div data-shell="header" className="sticky top-0 z-20">
      <AppHeader
        actions={
          <GuestActions
            guest={{
              signInHref: signInHref(),
              signInLabel: home("signIn"),
              languageLabel: home("langL"),
              languageShort: SHORT[other],
              languageShortLang: other,
              onLanguage: () => changeLocale(other),
            }}
            Link={ShellLink}
          />
        }
        Link={ShellLink}
      />
    </div>
  );
}

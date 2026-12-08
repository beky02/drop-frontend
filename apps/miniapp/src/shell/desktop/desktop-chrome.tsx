"use client";

// The shell's desktop chrome (F94 plan D1–D3): the top bar and the footer band, one lazy chunk loaded only on a desktop
// page (desktop-pages.ts) at 1024 px and wider. The chrome sits outside each page's `WithMessages`, so it brings its own
// copy: the footer's and the guest bar's lines (Home's, picked) come with this chunk, never in a route's first load,
// and `/drop` (F95) needs no page messages for it.
import { WithMessages, type Locale } from "@drop/i18n";
import { messages as home } from "@drop/i18n/messages/home";
import { HomeFooter } from "../../features/home/home-footer";
import type { ShellDeps } from "../use-shell-data";
import styles from "./chrome.module.css";
import { DesktopTopBar } from "./top-bar";

type HomeLines = (typeof home)["en"];
/** The lines of Home's the chrome shows: the guest bar's and the footer's. */
const KEYS = [
  "howT",
  "fair",
  "help",
  "terms",
  "privacy",
  "foot",
  "signIn",
  "langL",
] as const satisfies readonly (keyof HomeLines)[];

// Typed as the whole namespace (what `WithMessages` takes): a line of Home's outside KEYS is a missing message here.
const pick = (lines: HomeLines) =>
  Object.fromEntries(KEYS.map((key) => [key, lines[key]])) as unknown as HomeLines;

const COPY = { home: { en: pick(home.en), am: pick(home.am) } as Record<Locale, HomeLines> };

export function DesktopBar({ deps, lined }: { deps: ShellDeps; lined: boolean }) {
  return (
    <WithMessages add={COPY}>
      <DesktopTopBar deps={deps} lined={lined} />
    </WithMessages>
  );
}

/** The footer band, outside the page's <main>: the page's contentinfo landmark. */
export function DesktopFooter() {
  return (
    <WithMessages add={COPY}>
      <div data-desktop-footer="" className={styles.footer}>
        <div className={styles.wrap}>
          <HomeFooter />
        </div>
      </div>
    </WithMessages>
  );
}

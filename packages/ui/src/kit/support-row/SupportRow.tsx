"use client";

import { useT } from "@drop/i18n";
import { useRef, type MouseEvent } from "react";
import { ChevronRightIcon } from "../../icons";
import { HelpIcon } from "../icons";

/** How long a copy may take before help opens anyway: a WebView can leave the clipboard's promise pending. */
export const COPY_TIMEOUT_MS = 1000;

/**
 * Put `text` on the clipboard if the WebView lets us: `true` when it did. Never throws and never waits past
 * {@link COPY_TIMEOUT_MS}: the clipboard may be missing (an insecure context, an old WebView), refuse or hang.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    const write = navigator.clipboard?.writeText(text);
    if (!write) return false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), COPY_TIMEOUT_MS);
    });
    try {
      return await Promise.race([write.then(() => true), timeout]);
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return false;
  }
}

const HELP = "/help/";

/**
 * Help's route, only ever an internal path (`/…`, never `//host` or `/\host`), so neither a `javascript:` URL nor an
 * outside site can reach `navigate` (F24a security review SEC1): anything else falls back to `/help/`.
 */
export function internalPath(href: string): `/${string}` {
  return /^\/(?![/\\])/.test(href) ? (href as `/${string}`) : HELP;
}

type SupportRowProps = {
  /** The drop's code ("DR-4P7ZK"), copied for the user to paste into support. */
  code: string;
  /** The line under the title ("We copy the drop code for you and open support."): the screen's copy. */
  sub?: string;
  /** Help's route, an internal path (default `/help/`). */
  helpHref?: `/${string}`;
  /**
   * Opens help once the copy has settled: the app's router (`router.push`). Required: a full page load would drop the
   * app's cache and live socket inside telebirr (quality review Q4).
   */
  navigate: (href: `/${string}`) => void;
};

/**
 * "Problem with this drop?" (V2Detail, the result; F24 spec): a link to help that first copies the drop's code, then
 * opens help, whether or not the copy worked. A real link (`href`), so it reads and focuses as one; the tap is taken
 * over only to copy first. A second tap while the first is copying does nothing.
 */
export function SupportRow({ code, sub, helpHref = HELP, navigate }: SupportRowProps) {
  const t = useT("common");
  const href = internalPath(helpHref);
  const busy = useRef(false);

  async function open(event: MouseEvent<HTMLAnchorElement>) {
    // A modified click (new tab, download) is the browser's: no copy, no navigation of ours.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    try {
      await copyText(code);
      navigate(href);
    } finally {
      busy.current = false;
    }
  }

  return (
    <a
      href={href}
      onClick={open}
      className="flex min-h-tap-min items-center gap-s-5 rounded-v2-card bg-paper px-s-6 py-s-5 text-text focus-ring"
    >
      <HelpIcon className="size-4.5 text-text" />
      <span className="min-w-0 flex-1">
        <span className="block text-body-s font-bold">{t("problem")}</span>
        {sub ? <span className="block text-caption text-text-3">{sub}</span> : null}
      </span>
      <ChevronRightIcon className="size-4.5 text-muted" />
    </a>
  );
}

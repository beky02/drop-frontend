"use client";

import { shareQuery, type ApiClient } from "@drop/api";
import { useLocale } from "@drop/i18n";
import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";

const isHttps = (url: string) => {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
};

/** How a tap on Share ended: the toast says "Link copied" or that it failed; a share or a cancel says nothing. */
export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

/**
 * A3's Share (`GET /drops/{dropId}/share`, a session only). The link and text are fetched once Detail has loaded, so a
 * tap can share at once — the Web Share API needs the tap's user activation, which a slow fetch would use up. Web Share
 * when the WebView has it (Android's WebView usually doesn't), else the text and link are copied. The server's `url`
 * is only ever handed to the share sheet or the clipboard, never rendered as a link.
 */
export function useShareDrop(
  dropId: string,
  { api, enabled }: { api: ApiClient; enabled: boolean },
) {
  const locale = useLocale();
  const query = useQuery({ ...shareQuery(api, dropId, locale), enabled });
  const { data, refetch } = query;
  const share = useCallback(async (): Promise<ShareOutcome> => {
    const link = data ?? (await refetch()).data;
    // Only an https link is passed on as the drop's link (review SEC1): a misconfigured deep-link setting must never
    // reach the share sheet or the clipboard as a `javascript:` or `data:` URL. telebirr's own scheme joins once confirmed.
    if (!link || !isHttps(link.url)) return "failed";
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: link.text, url: link.url });
        return "shared";
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
        // The sheet couldn't open (no activation left, not allowed): copy instead.
      }
    }
    try {
      await navigator.clipboard.writeText(`${link.text} ${link.url}`);
      return "copied";
    } catch {
      return "failed";
    }
  }, [data, refetch]);
  return share;
}

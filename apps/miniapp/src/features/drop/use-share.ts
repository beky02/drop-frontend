"use client";

import type { ApiClient, Schemas } from "@drop/api";
import { useCallback } from "react";
import { useConfig } from "../../config/use-config";
import { copyDropLink, dropShareUrl } from "../share/share-link";

/** How a tap on Share ended: the toast says "Link copied" or that it failed; a share or a cancel says nothing. */
export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

/**
 * V1's A3 Share (the unrouted `detail-screen.tsx`, until F36): the drop's share page from F31b's one builder
 * (`share-link.ts`: `https://<links.shareHost>/d/<code>`, nothing calls the deprecated `GET /drops/{id}/share`). Web
 * Share when the WebView has it (Android's usually doesn't), else the link is copied. No link (no code, a host that
 * isn't bare): the share failed, nothing reaches the sheet or the clipboard.
 */
export function useShareDrop(
  drop: Pick<Schemas["DropDetail"], "code">,
  { api }: { api: ApiClient },
) {
  const config = useConfig(api);
  // Only the server's host, never the fallback's example (review C1).
  const shareHost = config.fromServer ? config.links.shareHost : "";
  return useCallback(async (): Promise<ShareOutcome> => {
    const url = dropShareUrl(shareHost, drop.code);
    if (!url) return "failed";
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ url });
        return "shared";
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
        // The sheet couldn't open (no activation left, not allowed): copy instead.
      }
    }
    return (await copyDropLink(url)) === "copied" ? "copied" : "failed";
  }, [shareHost, drop.code]);
}

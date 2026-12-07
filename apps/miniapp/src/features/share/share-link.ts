// G6's one link builder (F31b; F31's spec): the drop's share page `https://<config.links.shareHost>/d/<code>`, built on
// the client (contract 0.13.14: `GET /drops/{id}/share` is deprecated and needs a session), so signed-out visitors can
// share too. Only an https link from a bare host ever reaches a target or the clipboard (F29a review SEC1). The three
// message targets carry the link (and the message), each `encodeURIComponent`'d; what the WebView does with them is
// telebirr's.
import type { Schemas } from "@drop/api";

/** A host name (and port), nothing else: `/config`'s `links.shareHost` never builds anything but an https page. */
const HOST = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d{1,5})?$/i;

/**
 * The drop's share page, `https://<links.shareHost>/d/<code>`. Null without a code or with a host that isn't one: then
 * no link and no Share button.
 */
export function dropShareUrl(shareHost: string, code: string | null | undefined): string | null {
  if (!code || !HOST.test(shareHost)) return null;
  return `https://${shareHost}/d/${encodeURIComponent(code)}`;
}

/**
 * Whether G6 shares a drop: an upcoming one (SCHEDULED) with a paid entry (plan D6). The owner's Q1 (29 Nov 2026): Share
 * only on a scheduled drop, hidden live, paused, ended and on the result. A free entry has no approved line (`share.when`
 * "{when} · entry {entry}", `share.msg` "… Entry is {entry}." would read "ETB 0"): no Share for now (the PM, an owner
 * follow-up).
 */
export const shareable = (drop: Pick<Schemas["DropDetail"], "status" | "entryFeeSantim">) =>
  drop.status === "SCHEDULED" && drop.entryFeeSantim > 0;

/** The drop's link when G6 may share it, else null (no Share button). */
export function shareLinkFor(
  drop: Pick<Schemas["DropDetail"], "code" | "status" | "entryFeeSantim">,
  shareHost: string,
): string | null {
  return shareable(drop) ? dropShareUrl(shareHost, drop.code) : null;
}

export interface ShareTargets {
  telegram: string;
  whatsapp: string;
  sms: string;
  /** Facebook's sharer: the link alone (it takes no text), for the drop page's share row (F90). */
  facebook: string;
}

/**
 * The message targets' hrefs: Telegram's share url (`url` + `text`), WhatsApp's (`text`: the message, then the link),
 * an SMS body (the message, then the link). An emptied message sends the link alone. The sharer's handle is never in
 * either (O25): the message is the field's text, the link the share page.
 */
export function shareTargets(link: string, message: string): ShareTargets {
  const text = message.trim();
  const withLink = text === "" ? link : `${text} ${link}`;
  return {
    telegram: `https://t.me/share/url?url=${encodeURIComponent(link)}${
      text === "" ? "" : `&text=${encodeURIComponent(text)}`
    }`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(withLink)}`,
    sms: `sms:?body=${encodeURIComponent(withLink)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`,
  };
}

export type CopyOutcome = "copied" | "failed";

/** Copy link: the share page alone to the clipboard (G4's rule; the label says "link"). */
export async function copyDropLink(url: string): Promise<CopyOutcome> {
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}

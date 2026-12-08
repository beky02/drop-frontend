"use client";

// G6 the share sheet (`?sheet=share`; the board V2Share; F31b): the kit's Sheet (a modal dialog: Back, Escape and the
// overlay close it, focus goes back to the Share button), the sub-line, "Your friend will see" over the preview, the
// editable message (prefilled from the approved `share.msg`) and four targets — Telegram, WhatsApp, SMS, each carrying
// the link and the message, and Copy link (the link alone). "Link copied" is said inside the sheet: a toast would sit under
// the modal and not be read out (boards.md §8.4). The link comes from `share-link.ts`; the sharer's handle is never in
// the link or the message (O25).
import type { Schemas } from "@drop/api";
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { Sheet } from "@drop/ui/kit";
import { useId, useState, type ReactNode } from "react";
import { SharePreview } from "./components/share-preview";
import { copyDropLink, shareTargets, type CopyOutcome } from "./share-link";

/** The board's target glyphs (boards.md §3.6, §6): generic line icons, no brand logos. Decorative. */
function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-5.5 fill-none stroke-current stroke-2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}
const PLANE = <path d="M21 4L3 11l6 2 2 6 3-4 5 4z" />;
const BUBBLE = <path d="M4 5h16v11H9l-5 4z" />;
const ENVELOPE = (
  <>
    <rect x="3" y="5" width="18" height="13" rx="2" />
    <path d="M3 7l9 6 9-6" />
  </>
);
const COPY = (
  <>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a2 2 0 0 1 2-2h10" />
  </>
);

/**
 * The three apps' names: names, not copy — the same in both languages (the handoff's Amharic keeps them in Latin
 * script, as the board draws them), so not i18n keys: the i18n check wants Ethiopic in every Amharic line.
 */
const TARGET_NAME = { telegram: "Telegram", whatsapp: "WhatsApp", sms: "SMS" } as const;

const TARGET =
  "flex min-h-12 flex-col items-center gap-s-2 rounded-box text-micro font-semibold text-text focus-ring";
const CIRCLE = "flex size-13 items-center justify-center rounded-pill bg-paper inset-shadow-ring-1";

export interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  drop: Schemas["DropDetail"];
  /** The share page (`shareLinkFor`): the sheet opens only with one. */
  link: string;
  /** `Me.handle` when signed in, null signed out. */
  sharer: string | null;
  /** The pong's offset (null before it): the preview's date line on the server's clock. */
  serverOffsetMs: number | null;
  /** The desktop page's pop-up from 1024 px (F95: the kit Sheet's `modal`); the menu is desktop's Share, this a link's. */
  modal?: boolean;
}

export function ShareSheet(props: ShareSheetProps) {
  const t = useT("share");
  return (
    <Sheet open={props.open} onClose={props.onClose} title={t("title")} modal={props.modal}>
      {/* A fresh message each time it opens: edits last while it is open. */}
      {props.open ? <ShareBody {...props} /> : null}
    </Sheet>
  );
}

function ShareBody({ drop, link, sharer, serverOffsetMs }: ShareSheetProps) {
  const t = useT("share");
  const detail = useT("detail");
  const formatEtb = useFormatEtb();
  const formatDate = useFormatDate();
  const seeId = useId();
  // The message names an absolute start with its weekday ("Fri, Nov 28, 7:30 PM"; the owner, 29 Nov 2026): it is read
  // later, when "tomorrow" may be wrong (plan D4).
  const [message, setMessage] = useState(() =>
    t("msg", {
      product: drop.product.name,
      when: formatDate(drop.startAt, "shareDay"),
      entry: formatEtb(drop.entryFeeSantim),
    }),
  );
  const [copied, setCopied] = useState<CopyOutcome | null>(null);
  const targets = shareTargets(link, message);
  const away = { target: "_blank", rel: "noopener noreferrer" } as const;
  return (
    <>
      {/* Under the title as its sub-line: the kit's header row leaves a gap the board doesn't (design D3). */}
      <p className="-mt-s-3 text-caption text-text-3">{t("sub")}</p>
      <section aria-labelledby={seeId} className="mt-s-5">
        <h3 id={seeId} className="text-micro font-bold tracking-[0.4px] text-text-3 uppercase">
          {t("seeL")}
        </h3>
        <div className="mt-s-5">
          <SharePreview drop={drop} sharer={sharer} serverOffsetMs={serverOffsetMs} />
        </div>
      </section>
      <label className="mt-s-5 flex flex-col gap-s-2 text-caption font-bold text-text">
        {t("msgL")}
        <textarea
          data-share-message
          rows={3}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          className="resize-none rounded-box bg-paper px-s-4 py-2.5 text-body-s font-normal text-text inset-shadow-ring-field outline-none focus:inset-shadow-ring-focus"
        />
      </label>
      <div className="mt-s-5 grid grid-cols-4 gap-s-3">
        <a data-target="telegram" href={targets.telegram} {...away} className={TARGET}>
          <span className={CIRCLE}>
            <Glyph>{PLANE}</Glyph>
          </span>
          {TARGET_NAME.telegram}
        </a>
        <a data-target="whatsapp" href={targets.whatsapp} {...away} className={TARGET}>
          <span className={CIRCLE}>
            <Glyph>{BUBBLE}</Glyph>
          </span>
          {TARGET_NAME.whatsapp}
        </a>
        <a data-target="sms" href={targets.sms} className={TARGET}>
          <span className={CIRCLE}>
            <Glyph>{ENVELOPE}</Glyph>
          </span>
          {TARGET_NAME.sms}
        </a>
        <button
          type="button"
          data-target="copy"
          onClick={() => void copyDropLink(link).then(setCopied)}
          className={TARGET}
        >
          <span className={CIRCLE}>
            <Glyph>{COPY}</Glyph>
          </span>
          {t("copy")}
        </button>
      </div>
      {/* Always in the tree, so a new line is read out (F04a review A1). */}
      <p
        role="status"
        className={`mt-s-4 min-h-[1lh] text-center text-caption ${
          copied === "failed" ? "text-red-text" : "text-green-text"
        }`}
      >
        {copied === "copied"
          ? detail("copied")
          : copied === "failed"
            ? detail("shareFailed")
            : null}
      </p>
    </>
  );
}

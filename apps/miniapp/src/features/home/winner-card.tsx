"use client";

// A winner on Home's "They tapped last" (V3, docs/drop-handoff-v3/FRONTEND.md §2 item 8; F77; V2Home before): the
// prize's photo on its stage with the mint glow, the product, what it was worth when the API says, and the winner —
// Avatar, handle, the phone mask only if they opted in (else "Verified · number hidden", design-spec §2.12) and what
// they spent ("Won for ETB 38", the words read, the board's crown pill shown). The Delivered pill over the photo when
// the server says so (0.13.30, F50); never V3's "Delivery booked", which the contract doesn't give (privacy, request
// 022 B; plan D2). The one card style (FRONTEND §1).
import type { Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { Avatar, MaskedPhone, Photo, safePhoto } from "@drop/ui/kit";
import { ShellLink } from "../../shell/shell-link";
import { dropHref } from "../../lib/links";
import { DeliveredPill } from "../winners/delivered-pill";
import { GLOW_MINT } from "./card-parts";

function CrownIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-3 shrink-0"
    >
      <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />
    </svg>
  );
}

export function WinnerCard({ winner }: { winner: Schemas["Winner"] }) {
  const t = useT("home");
  const common = useT("common");
  const etb = useFormatEtb();
  const photo = safePhoto(winner.imageMedium ?? winner.image);
  const href = dropHref("/drop/result", { id: winner.dropId, code: winner.code }) ?? "/winners/";
  return (
    <ShellLink
      href={href}
      className="relative flex w-64 shrink-0 flex-col overflow-hidden rounded-v3-card bg-white text-text shadow-card-v3 inset-shadow-ring-1 focus-ring"
    >
      <span className="relative block h-33 bg-stage">
        <span aria-hidden="true" className="absolute inset-0" style={GLOW_MINT} />
        {/* The kit's Photo (a plain img that steps aside when it can't load), as the cards': Next's image component,
            with the export's unoptimized images, added only its own code to Home's first load (F77: the 290 kB gate). */}
        {photo ? (
          <Photo
            src={photo}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="absolute inset-0 size-full object-contain p-s-3"
          />
        ) : null}
        <DeliveredPill
          winner={winner}
          label={t("delivered")}
          className="absolute top-2.5 left-2.5"
        />
      </span>
      <span className="flex flex-col p-s-5">
        <span className="truncate text-v2-body font-bold">{winner.productName}</span>
        {/* The winner's spend beside what the prize was worth; the foot keeps the full width for the mask (D4). */}
        <span className="mt-0.5 flex items-center justify-between gap-s-3">
          {/* Wraps, never cut: it carries an amount (the amount itself kept on one line). */}
          <span className="min-w-0 text-caption text-text-3">
            {winner.referencePriceSantim !== null
              ? `${common("prizeWorth")} ${etb(winner.referencePriceSantim).replace(/ /g, "\u00a0")}`
              : null}
          </span>
          <span className="inline-flex h-6.5 shrink-0 items-center gap-1.25 rounded-pill bg-yellow-tint px-2.5 text-micro font-bold text-yellow-text">
            <CrownIcon />
            <span className="sr-only">{t("wonFor")}</span> {etb(winner.winnerSpentSantim)}
          </span>
        </span>
        <span className="mt-s-4 flex items-center gap-s-4 border-t border-line-soft pt-s-4">
          <Avatar nickname={winner.winnerHandle} size="md" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-body-s font-bold">{winner.winnerHandle}</span>
            <MaskedPhone
              phoneMask={winner.winnerPhoneMask}
              className="truncate text-micro text-text-3"
            />
          </span>
        </span>
      </span>
    </ShellLink>
  );
}

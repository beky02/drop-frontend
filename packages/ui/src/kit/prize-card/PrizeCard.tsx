"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import type { ComponentType } from "react";
import { ChevronRightIcon } from "../../icons";
import { noBreak } from "../../no-break";
import { safePhoto } from "../../photo";
import { PlainDropLink, type DropLinkProps } from "../drop-card/DropCard";

type PrizeCardProps = {
  /** The product's name, cut to one line. */
  name: string;
  /** The product photo in the thumb. Decorative: the name is beside it. Only an https (or inline) photo loads. */
  imageUrl?: string | null;
  /** What the prize is worth, in santim from the API: "Prize worth ETB 35,000". */
  prizeSantim: number;
  /** The drop's code ("DR-7K2Q9"), shown before the Details link. */
  code?: string;
  /** The drop's Detail: a "Details ›" link. */
  detailsHref?: string;
  /** The app's link component (`next/link` in the mini-app); a plain `<a>` by default. */
  Link?: ComponentType<DropLinkProps>;
};

/**
 * The prize at the top of the live room, the waiting room and You're in (05-design-system §4; V2Live, V2Waiting): the
 * thumb on its stage, the name, "Prize worth ETB 35,000", and optionally the drop's code with a "Details ›" link, whose
 * hit area is 48 px tall around its one line.
 */
export function PrizeCard({
  name,
  imageUrl,
  prizeSantim,
  code,
  detailsHref,
  Link = PlainDropLink,
}: PrizeCardProps) {
  const t = useT("common");
  const etb = useFormatEtb();
  const photo = imageUrl ? safePhoto(imageUrl) : null;
  return (
    <div className="flex items-center gap-s-5 rounded-lg bg-white p-s-4">
      <div className="size-18 shrink-0 overflow-hidden rounded-box bg-stage">
        {photo ? (
          <img
            src={photo}
            alt=""
            decoding="async"
            referrerPolicy="no-referrer"
            className="size-full object-contain"
          />
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-v2-body font-bold text-text">{name}</p>
        <p className="text-caption text-text-3">{t("prizeWorth")}</p>
        <p className="text-h3 font-extrabold text-text tabular-nums">{noBreak(etb(prizeSantim))}</p>
        {code || detailsHref ? (
          <p className="mt-0.5 flex items-center text-caption font-bold text-text-2">
            {code ? <span>{code}</span> : null}
            {code && detailsHref ? <span aria-hidden="true">&nbsp;·&nbsp;</span> : null}
            {detailsHref ? (
              <Link
                href={detailsHref}
                className="relative inline-flex items-center gap-0.5 rounded-xs text-link focus-ring after:absolute after:inset-x-0 after:top-1/2 after:h-tap-min after:-translate-y-1/2"
              >
                {t("details")}
                <ChevronRightIcon />
              </Link>
            ) : null}
          </p>
        ) : null}
      </div>
    </div>
  );
}

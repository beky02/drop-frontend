"use client";

// A winner on the desktop Winners page (F100 plan D4; the owner's board "Desktop · Winners", 1440 px): one link to that
// drop's result (today's page: the owner, 8 Dec, "Phone result page"), the board's sizes (F93's Home card is smaller):
// - the 170 px stage with the prize's photo (`imageMedium`, else `image`) and the Delivered chip only when the server says
//   DELIVERED (F50; the board's "Delivery booked" is never published: request 022 B, contract 0.13.30);
// - the prize's name and "Prize worth ETB N" (`referencePriceSantim`, hidden when null);
// - under a hairline, the avatar, `winnerHandle`, the phone mask only when the API sends it (rule 9, else "Verified ·
//   number hidden") and the gold chip with `winnerSpentSantim` (entry + bid fees, the API's), "Won for" its read name.
import type { Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { noBreak } from "@drop/ui";
import { Avatar, MaskedPhone, Photo, safePhoto } from "@drop/ui/kit";
import { dropHref } from "../../../lib/links";
import { ShellLink } from "../../../shell/shell-link";
import { DeliveredPill } from "../delivered-pill";
import styles from "./desktop.module.css";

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
    >
      <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />
    </svg>
  );
}

export function DeskWinnerCard({ winner }: { winner: Schemas["Winner"] }) {
  const t = useT("winners");
  const common = useT("common");
  const result = useT("result");
  const etb = useFormatEtb();
  const photo = safePhoto(winner.imageMedium ?? winner.image);
  const href = dropHref("/drop/result", { id: winner.dropId, code: winner.code }) ?? "/winners/";
  return (
    <ShellLink href={href} data-winner-card="" className={`${styles.card} focus-ring`}>
      <span className={styles.stage}>
        {photo ? (
          <Photo
            src={photo}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className={styles.photo}
          />
        ) : null}
        <DeliveredPill winner={winner} label={t("delivered")} className={styles.status} />
      </span>
      <span className={styles.body}>
        <span className={styles.top}>
          <span className={styles.name}>{winner.productName}</span>
          {winner.referencePriceSantim !== null ? (
            <span data-prize-worth="" className={styles.worth}>
              {common("prizeWorth")} {noBreak(etb(winner.referencePriceSantim))}
            </span>
          ) : null}
        </span>
        <span className={styles.who}>
          <span className={styles.avatar}>
            <Avatar nickname={winner.winnerHandle} size="lg" />
          </span>
          <span className={styles.person}>
            <span className={styles.handle}>{winner.winnerHandle}</span>
            <MaskedPhone phoneMask={winner.winnerPhoneMask} className={styles.mask} />
          </span>
          <span data-spent="" className={styles.chip}>
            <CrownIcon />
            <span className="sr-only">{result("wonFor")} </span>
            {noBreak(etb(winner.winnerSpentSantim))}
          </span>
        </span>
      </span>
    </ShellLink>
  );
}

"use client";

// Just ended on desktop (F94 scope 5, plan D12): F92's rows (the first rows of Home's `/winners` read), 2 cards in one
// row: the winner's avatar with the trophy badge, the product, "Won by {handle} · 980 players" (Home's launch-mode rule)
// and what they spent in green (the server's `winnerSpentSantim`, entry included; "Won for" read out). Handles only, no
// phone mask (design-spec §2.12). A card opens the result; "All winners ›" the Winners tab. On All only; nothing while it
// loads or when it fails.
import type { Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { Avatar, TrophyIcon } from "@drop/ui/kit";
import { useId } from "react";
import { dropHref } from "../../../lib/links";
import { ShellLink } from "../../../shell/shell-link";
import { useShowsCount } from "../../home/launch-mode";
import styles from "./desktop.module.css";

/** The cards shown: one row of two (the board's). */
export const DESKTOP_ENDED = 2;

export function DesktopEnded({ winners }: { winners: readonly Schemas["Winner"][] }) {
  const t = useT("drops");
  const card = useT("dropCard");
  const home = useT("home");
  const etb = useFormatEtb();
  const shows = useShowsCount();
  const id = useId();
  const rows = winners.slice(0, DESKTOP_ENDED);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby={id} className={`${styles.section} ${styles.ended}`}>
      <div className={styles.heading}>
        <h2 id={id} className={styles.headingTitle}>
          {t("ended")}
        </h2>
        <ShellLink
          href="/winners/"
          className={`${styles.cardLink} ${styles.allWinners} focus-ring`}
        >
          {t("allWinners")}
          <span aria-hidden="true">&nbsp;›</span>
        </ShellLink>
      </div>
      <ul className={styles.endedGrid}>
        {rows.map((winner) => (
          <li key={winner.dropId} className="flex min-w-0">
            <ShellLink
              href={
                (dropHref("/drop/result", { id: winner.dropId, code: winner.code }) ??
                  "/winners/") as `/${string}`
              }
              data-winner-card=""
              className={`${styles.endedCard} w-full focus-ring`}
            >
              <span className={styles.avatar}>
                <Avatar nickname={winner.winnerHandle} size="lg" />
                <span aria-hidden="true" className={styles.trophy}>
                  <TrophyIcon className="size-3" />
                </span>
              </span>
              {/* The spaces between the parts keep the link's name readable: flex items drop their own. */}
              <span className={styles.endedText}>
                <span className={styles.endedPrize}>{winner.productName}</span>{" "}
                <span className={styles.endedLine}>
                  {t("wonBy", { handle: winner.winnerHandle })}
                  {shows(winner.registeredCount, null)
                    ? ` · ${card("players", { count: winner.registeredCount })}`
                    : null}
                </span>
              </span>{" "}
              <span className={styles.spent}>
                <span className="sr-only">{home("wonFor")}</span> {etb(winner.winnerSpentSantim)}
              </span>
            </ShellLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The prize at the top of the phone's `/claim` and `/claim/status` (F109; the boards' white card): the product's photo on
// its 64 px tile, then on `/claim` the YOU WON pill, the name and the won line (use-won-line.ts, none until the result is
// read), on `/claim/status` the name and the recipient with the masked number. The photo is decorative: the name is
// beside it.
import type { Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { Photo, TrophyIcon, safePhoto } from "@drop/ui/kit";
import styles from "../claim.module.css";

export function ClaimPrize({
  drop,
  won = false,
  line,
}: {
  drop: Schemas["DropDetail"];
  /** The YOU WON pill above the name (`/claim`). */
  won?: boolean;
  /** The line under the name; none while it isn't known. */
  line: string | null;
}) {
  const t = useT("claimConfirm");
  const photo = safePhoto(drop.product.imageSmall ?? drop.product.image);
  return (
    <div className={`${styles.card} ${styles.prize}`}>
      <span aria-hidden="true" className={styles.tile}>
        {photo ? <Photo src={photo} alt="" className={styles.photo} /> : null}
      </span>
      <span className={styles.prizeText}>
        {won ? (
          <span className={styles.won}>
            <TrophyIcon className={styles.wonIcon} />
            {t("won")}
          </span>
        ) : null}
        <b className={styles.prizeName}>{drop.product.name}</b>
        {line ? <span className={styles.prizeLine}>{line}</span> : null}
      </span>
    </div>
  );
}

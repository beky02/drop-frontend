"use client";

import { useT } from "@drop/i18n";
import { cx } from "../../cx";
import { shownMask } from "../../phone-mask";

type MaskedPhoneProps = {
  /** The API's `phoneMask` for another player (`+251 9•• ••• •42`): present only if they opted in. */
  phoneMask: string | null | undefined;
  /** The line's type and colour, from the row it sits in. */
  className?: string;
};

/**
 * Another player's number as the API masked it (CLAUDE.md rule 9; design-spec §2 item 12), or "Verified · number
 * hidden". Only through {@link shownMask}: the mask exactly as given, on one line, or hidden when there is none or it
 * doesn't look masked (no mask dot, more digits than a mask keeps). It never masks or formats a number itself.
 */
export function MaskedPhone({ phoneMask, className }: MaskedPhoneProps) {
  const t = useT("common");
  const mask = shownMask(phoneMask);
  if (mask === null) return <span className={className}>{t("verifiedHidden")}</span>;
  return (
    <span
      lang="en"
      dir="ltr"
      translate="no"
      className={cx("whitespace-nowrap tabular-nums", className)}
    >
      {mask}
    </span>
  );
}

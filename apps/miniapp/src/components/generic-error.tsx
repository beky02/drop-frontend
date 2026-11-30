"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import { AlertIcon, Button, StateFrame } from "@drop/ui";
import type { ReactNode } from "react";

/**
 * Any failure but the network (a 5xx, a refused session, a suspended account, an answer that never came): say so,
 * offer to try again (F04a Home, F04b Detail and join). When "Try again" re-sends a charge whose outcome is unknown,
 * pass its amount: the button reads "Try again · ETB 10" (CLAUDE.md rule 7) and re-sends the same key. Drawn on the
 * G-states' frame (`StateFrame`, F42), in the warning tone.
 */
export function GenericError({
  onRetry,
  busy,
  body,
  retryAmountSantim,
  focusTitle = false,
}: {
  onRetry: () => void;
  busy: boolean;
  /** What failed, when it isn't a read ("We couldn't load this…" by default). */
  body?: ReactNode;
  retryAmountSantim?: number;
  /** Take focus on the title when mounted: it replaced what had focus (the live room after 4409), so it is read. */
  focusTitle?: boolean;
}) {
  const t = useT();
  const etb = useFormatEtb();
  return (
    <StateFrame
      icon={<AlertIcon className="size-10" />}
      tone="warning"
      title={t("common.errorTitle")}
      body={body ?? t("common.errorBody")}
      focusTitle={focusTitle}
      actions={
        <Button onClick={onRetry} busy={busy} busyLabel={t("common.busy")}>
          {retryAmountSantim === undefined || retryAmountSantim === 0
            ? t("common.tryAgain")
            : t("states.pfRetry", { amount: etb(retryAmountSantim) })}
        </Button>
      }
    />
  );
}

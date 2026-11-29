"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import { AlertIcon, Button } from "@drop/ui";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Any failure but the network (a 5xx, a refused session, a suspended account, an answer that never came): say so,
 * offer to try again (F04a Home, F04b Detail and join). When "Try again" re-sends a charge whose outcome is unknown,
 * pass its amount: the button reads "Try again · ETB 10" (CLAUDE.md rule 7) and re-sends the same key.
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
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (focusTitle) heading.current?.focus({ preventScroll: true });
  }, [focusTitle]);
  return (
    <section aria-labelledby={titleId} className="flex flex-col items-center py-8 text-center">
      <span
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-full bg-amber-tint text-amber-text"
      >
        <AlertIcon className="size-8" />
      </span>
      <h2
        id={titleId}
        ref={heading}
        tabIndex={focusTitle ? -1 : undefined}
        className="mt-4 text-v2-title text-indigo outline-none"
      >
        {t("common.errorTitle")}
      </h2>
      <p className="mt-2 text-v2-para text-balance text-text-3">
        {body ?? t("common.errorBody")}
      </p>
      <Button className="mt-6" onClick={onRetry} busy={busy} busyLabel={t("common.busy")}>
        {retryAmountSantim === undefined || retryAmountSantim === 0
          ? t("common.tryAgain")
          : t("states.pfRetry", { amount: etb(retryAmountSantim) })}
      </Button>
    </section>
  );
}

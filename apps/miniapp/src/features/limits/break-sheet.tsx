"use client";

import { useT } from "@drop/i18n";
import { Sheet } from "@drop/ui";
import { useState } from "react";
import type { BreakDuration, useTakeBreak } from "./use-limits";

const TITLES = {
  "24h": "breakSheet24h",
  "7d": "breakSheet7d",
  "30d": "breakSheet30d",
  "6m": "excludeSheetTitle",
} as const;

/**
 * F5's confirm sheet for a break, and the caution sheet for the 6-month self-exclusion (F10a AC 3): what it stops, that
 * it can't be ended early, and — while a break runs — that a new one never shortens it. Nothing is sent before the
 * confirm; the sheet closes only when `/me` has been read again with the server's end. No answer says so, and the next
 * confirm of the same break sends the same key. Mount it with a new `key` for each opening.
 */
export function BreakSheet({
  duration,
  onBreak,
  open,
  onClose,
  onTaken,
  write,
  focusOnClose,
}: {
  duration: BreakDuration;
  /** A break is running now (`/me.breakUntil`). */
  onBreak: boolean;
  open: boolean;
  onClose: () => void;
  onTaken: () => void;
  write: ReturnType<typeof useTakeBreak>;
  /** Where focus goes on close in place of the button that opened it (G6's title once a break was taken). */
  focusOnClose?: () => HTMLElement | null | undefined;
}) {
  const t = useT("limits");
  const tAll = useT();
  const [failed, setFailed] = useState(false);

  const exclusion = duration === "6m";
  const confirm = () => {
    if (write.isPending) return;
    setFailed(false);
    write.run(duration).then(onTaken, () => setFailed(true));
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      focusOnClose={focusOnClose}
      title={t(TITLES[duration])}
      primary={{
        label: exclusion ? t("excludeBtn") : t("breakStart"),
        onClick: confirm,
        busy: write.isPending,
        busyLabel: tAll("common.busy"),
      }}
      secondary={{ label: tAll("common.notNow"), onClick: onClose }}
    >
      <div className="flex flex-col gap-2">
        <p className="text-v2-para text-text-2">
          {exclusion ? t("excludeSheetBody") : t("breakSheetBody")}
        </p>
        {onBreak ? <p className="text-caption text-text-3">{t("breakNeverShorter")}</p> : null}
        <p role="alert" className="text-caption text-amber-text">
          {failed ? tAll("settings.saveFailed") : null}
        </p>
      </div>
    </Sheet>
  );
}

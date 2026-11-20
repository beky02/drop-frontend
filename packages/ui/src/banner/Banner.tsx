"use client";

import { useT } from "@drop/i18n";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { cx } from "../cx";
import { useReducedMotion } from "../hooks/use-reduced-motion";
import { WifiOffIcon } from "../icons";

/** How long the phase banner stays (design-spec §3: "phase (orange, 3 s, slides down)"). */
export const PHASE_BANNER_MS = 3000;

type BannerProps =
  | {
      /** Orange, indigo text, slides down; announced at once (TDD §9). Give it a `key` per phase change. */
      variant: "phase";
      children: ReactNode;
      /** Called once, `durationMs` after it appears — the parent then removes it. */
      onTimeout?: () => void;
      durationMs?: number;
    }
  | { variant: "reconnecting" }
  | { variant: "practice" };

const BAR = "flex w-full items-center gap-2 px-4";

/** The banners above the live room's content: phase change, reconnecting, practice (design-spec §3). */
export function Banner(props: BannerProps) {
  const t = useT("live");
  if (props.variant === "practice") {
    // Always shown in practice, so it isn't a live region (CLAUDE.md rule 6: practice is clearly labelled).
    return (
      <div className={cx(BAR, "min-h-10 bg-practice-bg text-small font-bold text-indigo-2")}>
        {t("practiceBanner")}
      </div>
    );
  }
  if (props.variant === "reconnecting") {
    return (
      <div role="status" className={cx(BAR, "min-h-10 bg-line text-small font-bold text-text-3")}>
        <WifiOffIcon className="size-4 text-text-2" />
        {t("offBanner")}
      </div>
    );
  }
  return <PhaseBanner {...props} />;
}

function PhaseBanner({
  children,
  onTimeout,
  durationMs = PHASE_BANNER_MS,
}: Extract<BannerProps, { variant: "phase" }>) {
  const reduced = useReducedMotion();
  // The timer starts when the banner appears; a new callback from a re-render doesn't restart it.
  const callback = useRef(onTimeout);
  useLayoutEffect(() => {
    callback.current = onTimeout;
  });
  useEffect(() => {
    const id = setTimeout(() => callback.current?.(), durationMs);
    return () => clearTimeout(id);
  }, [durationMs]);

  return (
    <div
      role="alert"
      className={cx(
        BAR,
        "min-h-12 bg-phase-3 py-2 text-body font-bold text-indigo",
        !reduced && "motion-safe:animate-banner-in",
      )}
    >
      {children}
    </div>
  );
}

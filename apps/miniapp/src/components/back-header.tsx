"use client";

import { useT } from "@drop/i18n";
import { ChevronLeftIcon } from "@drop/ui";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * A Settings sub-page's bar (F3, F4; the limits screen's layout): Back, 48 px, to `back`, and the page's `h1` centred
 * between two equal columns, so a long Amharic title wraps instead of pushing the arrow off screen.
 */
export function BackHeader({ back, children }: { back: `/${string}`; children: ReactNode }) {
  const t = useT("common");
  return (
    <header className="grid min-h-14 grid-cols-[3rem_minmax(0,1fr)_3rem] items-center gap-2">
      <Link
        href={back}
        prefetch={false}
        aria-label={t("back")}
        className="-ml-3 flex size-12 items-center justify-center rounded-full text-indigo focus-visible:outline-2 focus-visible:outline-indigo"
      >
        <ChevronLeftIcon className="size-6" />
      </Link>
      <h1 className="text-center text-title text-indigo">{children}</h1>
      <span aria-hidden="true" />
    </header>
  );
}

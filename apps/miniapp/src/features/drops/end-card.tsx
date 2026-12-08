"use client";

// The Drops tab's end card (the owner kept it, 7 Dec 2026; the Version B board): "New drops every Monday", dashed, a
// mint round bell, a chevron. To Me (where drop alerts are turned on) with a session; a guest has no Me, so it opens the
// sign-in sheet over this page (F92 plan D9). On desktop (F94 plan D13) the board's line says where: "…in your account…".
import { useT } from "@drop/i18n";
import { BellIcon, ChevronRightIcon } from "@drop/ui";
import type { ReactNode } from "react";
import { ShellLink } from "../../shell/shell-link";
import { openSignIn } from "../auth/sign-in-url";

const BOX =
  "mt-s-8 flex w-full items-center gap-s-5 rounded-v2-btn border-[1.5px] border-dashed border-line-strong p-s-6 text-left text-text focus-ring";

export function EndCard({ guest, desktop = false }: { guest: boolean; desktop?: boolean }) {
  const t = useT("drops");
  const body: ReactNode = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-mint-soft text-link">
        <BellIcon />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-body-s font-bold">{t("endTitle")}</span>
        <span className="text-caption text-text-3">{t(desktop ? "endSubDesk" : "endSub")}</span>
      </span>
      <span aria-hidden="true" className="text-muted">
        <ChevronRightIcon />
      </span>
    </>
  );
  return guest ? (
    <button type="button" onClick={() => openSignIn("general", null)} className={BOX}>
      {body}
    </button>
  ) : (
    <ShellLink href="/me/" className={BOX}>
      {body}
    </ShellLink>
  );
}

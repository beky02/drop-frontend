"use client";

// The Drops tab's own header (F92 plan D1, the owner's Version B board): 64 px on the paper, scrolling away with the
// page (the shell draws none on /drops). "Drops" (26 px), the ● N LIVE pill (the unfiltered live list's count; a tap
// scrolls to Live now), and on the right the shell's account: the bell and the WalletChip with a session, the dark Sign
// in pill without one (the sign-in sheet over this page). Before the session settles: the title and the pill alone.
// Guests also get the strip under it: "Looking is free." and Sign up free (the same sheet).
import { useT } from "@drop/i18n";
import { BellIcon } from "@drop/ui";
import { WalletChip } from "@drop/ui/kit";
import type { ApiClient } from "@drop/api";
import type { Session } from "../../lib/session";
import { ShellLink } from "../../shell/shell-link";
import { useShellAccount } from "../../shell/use-shell-data";
import { useDevicePrefs } from "../../state/device-prefs";
import { openSignIn } from "../auth/sign-in-url";
import { isBalanceLow, useCheapestOpenFee } from "./cheapest-fee";
import { LiveDot } from "./section-heading";

/** A count too wide for the bell's badge (the AppHeader's). */
const BADGE_MAX = 99;

export function DropsHeader({
  liveCount,
  onLive,
  settled,
  signedIn,
  deps,
}: {
  /** The live list's length; null before it is in. */
  liveCount: number | null;
  /** Scrolls to Live now. */
  onLive: () => void;
  settled: boolean;
  signedIn: boolean;
  deps: { api?: ApiClient; session?: Session };
}) {
  const t = useT("drops");
  const common = useT("common");
  return (
    // One row when it fits (the board). Where it doesn't (Amharic at its 13 px floor, a wide balance), the pill drops
    // under the title rather than sliding under the bell: its 48 px target overlaps the title's line, so the two lines
    // stay inside the 64 px.
    <header className="flex min-h-16 items-center justify-between gap-s-2 px-page-x">
      <div className="flex min-w-0 flex-wrap items-center gap-x-s-3">
        <h1 className="text-h1 font-extrabold tracking-tight whitespace-nowrap text-text">
          {common("navDrops")}
        </h1>
        {liveCount !== null && liveCount > 0 ? (
          // Drawn 24 px inside a 48 px target (design-spec §2.2) that takes 24 px of the row.
          <button
            type="button"
            onClick={onLive}
            className="-my-3 flex min-h-tap-min shrink-0 items-center rounded-pill focus-ring"
          >
            <span className="inline-flex h-6 items-center gap-1.25 rounded-pill bg-red-tint px-2.25 text-micro font-extrabold whitespace-nowrap text-red-text">
              <LiveDot />
              {t("liveCount", { count: liveCount })}
            </span>
          </button>
        ) : null}
      </div>
      {settled ? (
        signedIn ? (
          <Account deps={deps} />
        ) : (
          <button
            type="button"
            onClick={() => openSignIn("general", null)}
            className="flex min-h-tap-min shrink-0 items-center rounded-pill focus-ring"
          >
            <span className="inline-flex h-9.5 items-center rounded-pill bg-indigo px-s-7 text-body-s font-bold text-white">
              {t("signIn")}
            </span>
          </button>
        )
      ) : null}
    </header>
  );
}

/** The bell and the WalletChip, as the shell's header draws them (app-shell.tsx `ShellHeader`). */
function Account({ deps }: { deps: { api?: ApiClient; session?: Session } }) {
  const common = useT("common");
  const { balanceSantim, unread } = useShellAccount(deps);
  const cheapest = useCheapestOpenFee(deps);
  const hideBalance = useDevicePrefs((state) => state.hideBalance);
  const count = unread !== undefined && unread > 0 ? unread : 0;
  return (
    <div className="flex shrink-0 items-center gap-s-2">
      <ShellLink
        href="/me/notifications/"
        aria-label={common("bell", { count })}
        className="relative -mx-1 flex min-h-tap-min min-w-tap-min items-center justify-center rounded-pill text-indigo focus-ring"
      >
        {/* Drawn 40 px (the board's), inside the link's 48 px hit area (design-spec §2.2), which overlaps its
            neighbours' 4 px each side so the row keeps the board's spacing. */}
        <span className="flex size-10 items-center justify-center rounded-pill bg-white inset-shadow-ring-1">
          <BellIcon />
        </span>
        {count > 0 ? (
          <span
            aria-hidden="true"
            className="absolute top-s-1 right-s-1 flex h-s-7 min-w-s-7 items-center justify-center rounded-pill bg-red px-s-1 text-micro font-bold text-white tabular-nums outline-2 outline-white"
          >
            {count > BADGE_MAX ? `${BADGE_MAX}+` : count}
          </span>
        ) : null}
      </ShellLink>
      <WalletChip
        balanceSantim={balanceSantim ?? 0}
        hidden={hideBalance || balanceSantim === null || balanceSantim === undefined}
        // Not while the balance is hidden: amber would hint at it (the shell's rule).
        low={!hideBalance && balanceSantim != null && isBalanceLow(balanceSantim, cheapest)}
        Link={ShellLink}
      />
    </div>
  );
}

/** Guests: looking is free, and Sign up free opens the sign-in sheet over this page (D9). */
export function GuestStrip() {
  const t = useT("drops");
  return (
    <div className="mx-page-x mb-s-1 flex items-center gap-s-5 rounded-v2-btn bg-white py-s-5 pr-s-5 pl-s-6 inset-shadow-ring-1">
      <p className="min-w-0 flex-1 text-caption text-text-2">
        <b className="font-bold text-text">{t("freeLookT")}</b> {t("freeLookB")}
      </p>
      <button
        type="button"
        onClick={() => openSignIn("general", null)}
        className="flex min-h-tap-min shrink-0 items-center rounded-box focus-ring"
      >
        <span className="inline-flex h-10 items-center rounded-box bg-mint px-s-6 text-body-s font-extrabold text-indigo">
          {t("signUp")}
        </span>
      </button>
    </div>
  );
}

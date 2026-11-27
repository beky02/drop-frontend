"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import { cx } from "../../cx";
import { PlusIcon, WalletIcon } from "../../icons";
import { PlainLink, type KitLink } from "../link";

export type WalletChipProps = {
  /** The balance, in santim, from the wallet query (never worked out locally). */
  balanceSantim: number;
  /** The "hide balance" preference: "ETB •••", and the amount is left out of the link's name. */
  hidden?: boolean;
  /** Under the drop's entry fee (F26 wires it): an amber ring and tint instead of the 1 px line. */
  low?: boolean;
  /**
   * Top-ups are on (`/config`'s `flags.topup`, F25): the mint `+` and "Wallet, top up". Off by default, as in phase 1
   * (CLAUDE.md rule 12): no `+`, and the chip is named "Wallet" (spec review S4).
   */
  topup?: boolean;
  href?: `/${string}`;
  Link?: KitLink;
};

/**
 * The header's wallet chip (05-design-system §4): a white pill with the indigo bold amount and, while top-ups are on,
 * the mint `+` circle (the owner, D1), linking to the wallet. Drawn 40 px tall inside a 48 px hit area (design-spec
 * §2.2). Named "Wallet, top up" (or "Wallet" in phase 1) and the amount, unless hidden.
 */
export function WalletChip({
  balanceSantim,
  hidden = false,
  low = false,
  topup = false,
  href = "/me/wallet/",
  Link = PlainLink,
}: WalletChipProps) {
  const t = useT("common");
  const etb = useFormatEtb();
  // D9: "ETB •••" is the formatter's own output with its digits masked, so no message ever writes the currency.
  const amount = hidden ? etb(0).replace(/[\d.,]+/, "•••") : etb(balanceSantim);
  return (
    <Link href={href} className="flex min-h-tap-min items-center rounded-pill focus-ring">
      <span
        data-chip
        className={cx(
          "flex min-h-10 items-center gap-s-3 rounded-pill py-s-1 pl-s-5 text-body-s font-bold text-indigo tabular-nums",
          topup ? "pr-s-1" : "pr-s-5",
          low ? "bg-amber-tint inset-ring-2 inset-ring-amber-text" : "bg-white inset-shadow-ring-1",
        )}
      >
        <span className="sr-only">{topup ? t("walletLink") : t("nav.wallet")}</span> <WalletIcon />
        <span aria-hidden={hidden || undefined} className="whitespace-nowrap">
          {amount}
        </span>
        {topup ? (
          <span
            data-plus
            className="flex size-s-10 items-center justify-center rounded-pill bg-mint text-indigo"
          >
            <PlusIcon />
          </span>
        ) : null}
      </span>
    </Link>
  );
}

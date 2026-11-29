"use client";

import { useFormatEtb } from "@drop/i18n";
import { useDevicePrefs } from "../../state/device-prefs";

/**
 * The balance as the user chose to see it (F34a plan D9): the API's santim formatted once (rule 3), or, while "Hide
 * balance" is on, "ETB •••" (the WalletChip's mask: the formatter's own output for 0 with its digits masked, so the
 * mask's length never hints at the amount). H1 and H2 both read it (review SEC2).
 */
export function useBalanceText() {
  const etb = useFormatEtb();
  const hidden = useDevicePrefs((state) => state.hideBalance);
  return (balanceSantim: number) =>
    hidden ? etb(0).replace(/[\d.,]+/, "•••") : etb(balanceSantim);
}

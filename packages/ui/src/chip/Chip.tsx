"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import { cx } from "../cx";
import { WalletIcon } from "../icons";

// design-spec §3 Chip: balance chip (wallet icon) · tag (yellow) · amount chips (selected = indigo 2 px border);
// no free-bids chip (paid bids only, §8.7). Amounts arrive in santim and are formatted here, at render (rule 3).

const CHIP = "inline-flex items-center gap-1.5 rounded-chip font-bold";

type BalanceChipProps = {
  /** The user's balance from the API, in santim. */
  balanceSantim: number;
  /** Makes the chip a button (≥ 48 px), e.g. to open the wallet. */
  onClick?: () => void;
};

/** `ETB 85` with a wallet icon; read as "Balance ETB 85". */
export function BalanceChip({ balanceSantim, onClick }: BalanceChipProps) {
  const t = useT("home");
  const etb = useFormatEtb();
  const amount = etb(balanceSantim);
  const content = (
    <>
      <WalletIcon className="text-link" />
      <span className="sr-only">{t("balanceChip", { amount })}</span>
      <span aria-hidden="true">{amount}</span>
    </>
  );
  const look = cx(CHIP, "border border-line bg-white px-3 text-body text-indigo");
  if (!onClick) return <span className={cx(look, "min-h-10")}>{content}</span>;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        look,
        "min-h-12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo",
      )}
    >
      {content}
    </button>
  );
}

/** The one yellow tag, "Winner takes it home" (design-spec §2: `--c-tag` is for this tag only). */
export function TagChip() {
  const t = useT("detail");
  return <span className={cx(CHIP, "bg-tag px-2.5 py-1 text-small text-indigo")}>{t("tag")}</span>;
}

type AmountChipsProps = {
  /** What the amounts are for — names the group ("Top up with telebirr"). */
  label: string;
  /** The amounts offered, in santim (the caller's; nothing in packages/ui holds an amount). */
  amountsSantim: readonly number[];
  /** The chosen amount, or `null`. */
  value: number | null;
  onChange: (amountSantim: number) => void;
  /** While a top-up is in flight: the chosen amount stays (it is what the busy button charges); taps do nothing. */
  disabled?: boolean;
};

/** One chip per amount; the chosen one is pressed and has the indigo 2 px border. */
export function AmountChips({
  label,
  amountsSantim,
  value,
  onChange,
  disabled = false,
}: AmountChipsProps) {
  const etb = useFormatEtb();
  // Four chips share one row only while it has room for them (18 rem, so it follows the phone's font scale) and sit
  // 2 × 2 otherwise: at 1.3× four would overflow 360 px (F03a design D5). Three always fit.
  const layout =
    amountsSantim.length > 3 ? "grid grid-cols-2 gap-2 @min-[18rem]:grid-cols-4" : "flex gap-2";
  return (
    <div className="@container">
      <div role="group" aria-label={label} className={layout}>
        {amountsSantim.map((amount) => {
          const chosen = amount === value;
          return (
            <button
              key={amount}
              type="button"
              aria-pressed={chosen}
              aria-disabled={disabled || undefined}
              onClick={() => {
                if (!disabled) onChange(amount);
              }}
              className={cx(
                "min-h-12 flex-1 rounded-chip border-2 bg-white px-1 text-body font-bold whitespace-nowrap text-indigo",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo",
                chosen ? "border-indigo" : "border-line",
                disabled && !chosen && "text-v1-secondary",
              )}
            >
              {etb(amount)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

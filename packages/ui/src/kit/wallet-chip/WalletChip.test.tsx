import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { KitLinkProps } from "../link";
import { renderIntl } from "../../test/render";
import { WalletChip } from "./WalletChip";

const chip = () => screen.getByRole("link").querySelector("[data-chip]");

describe("WalletChip", () => {
  it("shows the amount, indigo bold and tabular, in the 1 px ring", () => {
    renderIntl(<WalletChip topup balanceSantim={8500} />);
    expect(screen.getByText("ETB 85")).toBeVisible();
    expect(chip()).toHaveClass("text-indigo", "font-bold", "tabular-nums", "inset-shadow-ring-1");
    expect(chip()).not.toHaveClass("inset-ring-amber-text");
  });

  it('hidden: "ETB •••" with no digit, and the amount left out of the name', () => {
    renderIntl(<WalletChip topup balanceSantim={8500} hidden />);
    const link = screen.getByRole("link");
    expect(link).toHaveTextContent("ETB •••");
    expect(link.textContent).not.toMatch(/\d/);
    expect(link).toHaveAccessibleName("Wallet, top up");
  });

  it("low: the amber ring instead of the 1 px line", () => {
    renderIntl(<WalletChip topup balanceSantim={600} low />);
    expect(chip()).toHaveClass("inset-ring-2", "inset-ring-amber-text");
    expect(chip()).not.toHaveClass("inset-shadow-ring-1");
    expect(screen.getByText("ETB 6")).toBeVisible();
  });

  it('links to the wallet, named "Wallet, top up" and the amount, with a 48 px hit area', () => {
    renderIntl(<WalletChip topup balanceSantim={125000} />);
    const link = screen.getByRole("link", { name: "Wallet, top up ETB 1,250" });
    expect(link).toHaveAttribute("href", "/me/wallet/");
    expect(link).toHaveClass("min-h-tap-min", "focus-ring");
  });

  it("the + is a mint circle with the indigo plus (the owner's call)", () => {
    renderIntl(<WalletChip topup balanceSantim={8500} />);
    const plus = screen.getByRole("link").querySelector("[data-plus]");
    expect(plus).toHaveClass("bg-mint", "text-indigo", "rounded-pill");
    expect(plus?.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("goes through the app's Link and its href", () => {
    function AppLink({ children, ...rest }: KitLinkProps) {
      return (
        <a data-app-link {...rest}>
          {children}
        </a>
      );
    }
    renderIntl(<WalletChip topup balanceSantim={0} href="/me/wallet/?topup=1" Link={AppLink} />);
    expect(screen.getByRole("link")).toHaveAttribute("data-app-link");
    expect(screen.getByRole("link")).toHaveAttribute("href", "/me/wallet/?topup=1");
  });

  it("speaks Amharic", () => {
    renderIntl(<WalletChip topup balanceSantim={8500} />, "am");
    expect(screen.getByRole("link", { name: "ዋሌት፣ ይሙሉ ETB 85" })).toBeInTheDocument();
  });

  it('phase 1 by default (flags.topup off, rule 12): no +, named "Wallet" and the amount (spec review S4)', () => {
    const { unmount } = renderIntl(<WalletChip balanceSantim={8500} />);
    const link = screen.getByRole("link", { name: "Wallet ETB 85" });
    expect(link.querySelector("[data-plus]")).toBeNull();
    unmount();
    renderIntl(<WalletChip balanceSantim={8500} />, "am");
    expect(screen.getByRole("link", { name: "ዋሌት ETB 85" })).toBeInTheDocument();
  });

  it("low: the amber tint with the amber ring (design-match D9), never also white", () => {
    renderIntl(<WalletChip topup balanceSantim={600} low />);
    const chip = screen.getByRole("link").querySelector("[data-chip]");
    expect(chip).toHaveClass("bg-amber-tint", "inset-ring-amber-text");
    expect(chip).not.toHaveClass("bg-white");
  });
});

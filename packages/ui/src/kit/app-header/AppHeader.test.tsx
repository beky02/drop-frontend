import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { KitLinkProps } from "../link";
import { renderIntl } from "../../test/render";
import { AppHeader } from "./AppHeader";
import { GuestActions } from "./GuestActions";

const BELL = "/me/notifications/";

describe("AppHeader", () => {
  it("the DROP wordmark when there is no title (Home), and no heading", () => {
    renderIntl(<AppHeader />);
    const header = screen.getByRole("banner");
    expect(header).toHaveClass("h-header-h", "bg-white");
    expect(screen.getByText("DROP")).toHaveClass("text-indigo", "font-bold");
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("Home's logo: the mark (a mint drop on an indigo tile, hidden from screen readers) before the wordmark", () => {
    const { container } = renderIntl(<AppHeader />);
    const logo = container.querySelector("[data-logo]")!;
    const mark = logo.querySelector("[data-mark]")!;
    expect(mark).toHaveAttribute("aria-hidden", "true");
    expect(mark).toHaveClass("bg-indigo");
    expect(mark.querySelector("path.fill-mint")).not.toBeNull();
    expect(logo).toHaveTextContent(/^DROP$/);
  });

  it("a tab's title is the page's h1, in place of the wordmark", () => {
    renderIntl(<AppHeader title="Drops" />);
    expect(screen.getByRole("heading", { level: 1, name: "Drops" })).toHaveClass("text-h2");
    expect(screen.queryByText("DROP")).toBeNull();
  });

  it("the bell with a red count: its name says the count, the badge shows it", () => {
    renderIntl(<AppHeader bellHref={BELL} unread={2} />);
    const bell = screen.getByRole("link", { name: "Notifications, 2 new" });
    expect(bell).toHaveAttribute("href", BELL);
    expect(bell).toHaveClass("min-h-tap-min", "min-w-tap-min", "focus-ring");
    const badge = bell.querySelector("[data-badge]");
    expect(badge).toHaveTextContent("2");
    expect(badge).toHaveClass("bg-red", "text-white");
    expect(badge).toHaveAttribute("aria-hidden", "true");
  });

  it("caps a wide count in the badge, the name keeps the number", () => {
    renderIntl(<AppHeader bellHref={BELL} unread={140} />);
    const bell = screen.getByRole("link", { name: "Notifications, 140 new" });
    expect(bell.querySelector("[data-badge]")).toHaveTextContent("99+");
  });

  it.each([undefined, 0])("the bell without a count (unread %s): no badge", (unread) => {
    renderIntl(<AppHeader bellHref={BELL} unread={unread} />);
    const bell = screen.getByRole("link", { name: "Notifications" });
    expect(bell.querySelector("[data-badge]")).toBeNull();
  });

  it("with the WalletChip, which goes through the same Link", () => {
    function AppLink({ children, ...rest }: KitLinkProps) {
      return (
        <a data-app-link {...rest}>
          {children}
        </a>
      );
    }
    renderIntl(<AppHeader bellHref={BELL} balanceSantim={8500} topup Link={AppLink} />);
    const chip = screen.getByRole("link", { name: "Wallet, top up ETB 85" });
    expect(chip).toHaveAttribute("href", "/me/wallet/");
    expect(chip).toHaveAttribute("data-app-link");
    expect(screen.getByRole("link", { name: "Notifications" })).toHaveAttribute("data-app-link");
  });

  it("the chip hides its amount and shows low when asked", () => {
    renderIntl(<AppHeader balanceSantim={600} balanceHidden balanceLow topup />);
    const chip = screen.getByRole("link", { name: "Wallet, top up" });
    expect(chip).toHaveTextContent("ETB •••");
    expect(chip.querySelector("[data-chip]")).toHaveClass("inset-ring-amber-text");
  });

  it("a balance not known yet (null) shows the masked chip, never a made-up amount", () => {
    renderIntl(<AppHeader balanceSantim={null} balanceLow topup />);
    const chip = screen.getByRole("link", { name: "Wallet, top up" });
    expect(chip).toHaveTextContent("ETB •••");
    expect(chip.textContent).not.toMatch(/\d/);
    expect(chip.querySelector("[data-chip]")).not.toHaveClass("inset-ring-amber-text");
  });

  it("signed out: no chip and no bell, the wordmark alone", () => {
    renderIntl(<AppHeader />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByText("DROP")).toBeInTheDocument();
  });

  it("V3's guest look (F77): the language chip, named with its short text, and the Sign in pill", () => {
    let switched = 0;
    renderIntl(
      <AppHeader
        actions={
          <GuestActions
            guest={{
              signInHref: "/welcome/",
              signInLabel: "Sign in",
              languageLabel: "Language",
              languageShort: "አማ",
              languageShortLang: "am",
              onLanguage: () => {
                switched += 1;
              },
            }}
          />
        }
      />,
    );
    const chip = screen.getByRole("button", { name: "Language, አማ" });
    chip.click();
    expect(switched).toBe(1);
    expect(chip.querySelector('[lang="am"]')).toHaveTextContent("አማ");
    expect(chip).toHaveClass("min-h-tap-min");
    const signIn = screen.getByRole("link", { name: "Sign in" });
    expect(signIn).toHaveAttribute("href", "/welcome/");
    expect(signIn.firstElementChild).toHaveClass("bg-indigo", "text-white");
    expect(screen.queryByRole("link", { name: /Notifications/ })).toBeNull();
  });

  it("speaks Amharic", () => {
    renderIntl(
      <AppHeader title="ጨረታዎች" bellHref={BELL} unread={3} balanceSantim={8500} topup />,
      "am",
    );
    expect(screen.getByRole("heading", { name: "ጨረታዎች" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ማሳወቂያዎች፣ 3 አዲስ" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ዋሌት፣ ይሙሉ ETB 85" })).toBeInTheDocument();
  });

  it("the bell is drawn 40 px inside its 48 px link (design-match D3), like the chip", () => {
    renderIntl(<AppHeader bellHref={BELL} />);
    const bell = screen.getByRole("link", { name: "Notifications" });
    expect(bell).toHaveClass("min-h-tap-min", "min-w-tap-min");
    expect(bell.querySelector("[data-bell]")).toHaveClass("size-10", "inset-shadow-ring-1");
  });
});

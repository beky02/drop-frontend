// F3 How it works (F10b): static copy, no amounts (plan D4), in both languages.
import { I18nProvider, createLocaleStore, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { memoryStorage } from "../../test/app";
import { HowScreen } from "./how-screen";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

function open(locale: Locale = "en") {
  const store = createLocaleStore(() => memoryStorage());
  store.setLocale(locale);
  return render(
    <I18nProvider messages={ALL_NAMESPACES} store={store}>
      <HowScreen />
    </I18nProvider>,
  );
}

describe("F3 How it works", () => {
  it("shows every section, in order, under one h1", () => {
    open();
    expect(screen.getByRole("heading", { level: 1, name: "How it works" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Before the drop",
      "Bidding",
      "The clock",
      "When the clock reaches zero",
      "If a drop is cancelled",
      "More",
    ]);
    const bidding = screen.getByRole("region", { name: "Bidding" });
    expect(within(bidding).getAllByRole("listitem")).toHaveLength(5);
    // Paid bids only (ADR-F09, F13): no rule about free bids, here or in the cancel section.
    expect(document.body).not.toHaveTextContent(/free bid/i);
    expect(within(bidding).getByText(/Bid fees aren't refunded/)).toBeInTheDocument();
    expect(
      screen.getByText("Everything you paid in that drop comes back to your DROP balance."),
    ).toBeInTheDocument();
    expect(
      within(bidding).getByText(/The price is always on the bid button\./),
    ).toBeInTheDocument();
  });

  it("names no amount: each drop's page shows its own fees (design-spec §8.5)", () => {
    const { container } = open();
    expect(container.textContent).not.toMatch(/ETB|birr\s*\d|\d+\s*birr/i);
    expect(container.textContent).not.toMatch(/\d:\d\d/); // no phase times either: they are per drop
  });

  it("links Fairness and My limits, and Back goes to Settings", () => {
    open();
    expect(screen.getByRole("link", { name: /^Fairness/ })).toHaveAttribute(
      "href",
      "/settings/fairness/",
    );
    expect(screen.getByRole("link", { name: /^My limits/ })).toHaveAttribute(
      "href",
      "/settings/limits/",
    );
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/settings/");
  });

  it("is in Amharic when the locale is am", () => {
    open("am");
    expect(screen.getByRole("heading", { level: 1, name: "እንዴት ይሰራል" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "መጫረት" })).toBeInTheDocument();
  });
});

import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTranslations } from "use-intl";
import { I18nProvider, LOCALE_STORAGE_KEY, readCachedLocale } from "./provider";

function Title() {
  const t = useTranslations("placeholder");
  return <h1>{t("wallet")}</h1>;
}

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.lang = "";
});

describe("I18nProvider", () => {
  it("renders Amharic when nothing is cached", () => {
    render(
      <I18nProvider>
        <Title />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("ዋሌት");
    expect(document.documentElement.lang).toBe("am");
  });

  it("renders the cached locale and sets <html lang> to it", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    render(
      <I18nProvider>
        <Title />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Wallet");
    expect(document.documentElement.lang).toBe("en");
  });

  it("uses a fixed locale over the cache", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "am");
    render(
      <I18nProvider locale="en">
        <Title />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Wallet");
  });
});

describe("readCachedLocale", () => {
  it("ignores a value that is not a supported locale", () => {
    expect(readCachedLocale(() => ({ getItem: () => "fr" }))).toBe("am");
  });

  it("falls back to Amharic when storage throws", () => {
    const getItem = vi.fn(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(readCachedLocale(() => ({ getItem }))).toBe("am");
  });

  it("falls back to Amharic when there is no storage", () => {
    expect(readCachedLocale(() => undefined)).toBe("am");
  });
});

import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTranslations } from "use-intl";
import {
  I18nProvider,
  LOCALE_STORAGE_KEY,
  createLocaleStore,
  readCachedLocale,
  toAppLocale,
} from "./provider";

function Title() {
  const t = useTranslations("placeholder");
  return <h1>{t("wallet")}</h1>;
}

const browserStorage = () => window.localStorage;

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.lang = "";
});

describe("I18nProvider", () => {
  it("renders Amharic when nothing is cached", () => {
    render(
      <I18nProvider store={createLocaleStore(browserStorage)}>
        <Title />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("ዋሌት");
    expect(document.documentElement.lang).toBe("am");
  });

  it("renders the cached locale and sets <html lang> to it", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    render(
      <I18nProvider store={createLocaleStore(browserStorage)}>
        <Title />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Wallet");
    expect(document.documentElement.lang).toBe("en");
  });

  it("uses a fixed locale over the store", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "am");
    render(
      <I18nProvider locale="en" store={createLocaleStore(browserStorage)}>
        <Title />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Wallet");
  });

  it("follows setLocale: the screen, <html lang> and the cache change together", () => {
    const store = createLocaleStore(browserStorage);
    render(
      <I18nProvider store={store}>
        <Title />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("ዋሌት");

    act(() => store.setLocale("en"));
    expect(screen.getByRole("heading")).toHaveTextContent("Wallet");
    expect(document.documentElement.lang).toBe("en");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
  });
});

describe("the locale store", () => {
  it("caches the locale and nothing else", () => {
    const store = createLocaleStore(browserStorage);
    store.setLocale("en");
    expect({ ...window.localStorage }).toEqual({ [LOCALE_STORAGE_KEY]: "en" });
  });

  it("still switches when storage throws (blocked site data)", () => {
    const blocked = {
      getItem: () => {
        throw new DOMException("blocked", "SecurityError");
      },
      setItem: () => {
        throw new DOMException("blocked", "SecurityError");
      },
    };
    const store = createLocaleStore(() => blocked);
    expect(store.getLocale()).toBe("am");
    store.setLocale("en");
    expect(store.getLocale()).toBe("en");
  });

  it("notifies subscribers only when the locale changes", () => {
    const store = createLocaleStore(browserStorage);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.setLocale("am");
    expect(listener).not.toHaveBeenCalled();
    store.setLocale("en");
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.setLocale("am");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("toAppLocale", () => {
  it("maps the contract's locales to the ones with messages: om reads Amharic until it has its own", () => {
    expect(toAppLocale("am")).toBe("am");
    expect(toAppLocale("en")).toBe("en");
    expect(toAppLocale("om")).toBe("am");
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

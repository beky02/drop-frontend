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
import { messages as placeholder } from "./messages/placeholder";

/** The root's namespaces in these tests. */
const ROOT = { placeholder };

function Title() {
  const t = useTranslations("placeholder");
  return <h1>{t("dropJoining")}</h1>;
}

const browserStorage = () => window.localStorage;

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.lang = "";
});

describe("I18nProvider", () => {
  it("renders English when nothing is cached", () => {
    render(
      <I18nProvider messages={ROOT} store={createLocaleStore(browserStorage)}>
        <Title />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Almost there…");
    expect(document.documentElement.lang).toBe("en");
  });

  it("renders the cached locale and sets <html lang> to it", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "am");
    render(
      <I18nProvider messages={ROOT} store={createLocaleStore(browserStorage)}>
        <Title />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("ሊጠናቀቅ ነው…");
    expect(document.documentElement.lang).toBe("am");
  });

  it("uses a fixed locale over the store", () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "am");
    render(
      <I18nProvider messages={ROOT} locale="en" store={createLocaleStore(browserStorage)}>
        <Title />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Almost there…");
  });

  it("follows setLocale: the screen, <html lang> and the cache change together", () => {
    const store = createLocaleStore(browserStorage);
    render(
      <I18nProvider messages={ROOT} store={store}>
        <Title />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Almost there…");

    act(() => store.setLocale("am"));
    expect(screen.getByRole("heading")).toHaveTextContent("ሊጠናቀቅ ነው…");
    expect(document.documentElement.lang).toBe("am");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("am");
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
    expect(store.getLocale()).toBe("en");
    expect(store.isSet()).toBe(false);
    store.setLocale("am");
    expect(store.getLocale()).toBe("am");
    expect(store.isSet()).toBe(true);
  });

  it("tells a language that was set from the default", () => {
    expect(createLocaleStore(browserStorage).isSet()).toBe(false);
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "fr");
    expect(createLocaleStore(browserStorage).isSet()).toBe(false);
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en"); // the default's value, but set
    expect(createLocaleStore(browserStorage).isSet()).toBe(true);
  });

  it("notifies subscribers only when the locale changes", () => {
    const store = createLocaleStore(browserStorage);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.setLocale("en");
    expect(listener).not.toHaveBeenCalled();
    store.setLocale("am");
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.setLocale("en");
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
    expect(readCachedLocale(() => ({ getItem: () => "fr" }))).toBe("en");
  });

  it("falls back to English when storage throws", () => {
    const getItem = vi.fn(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(readCachedLocale(() => ({ getItem }))).toBe("en");
  });

  it("ignores what was cached while Amharic was the default: nobody need have chosen it (ADR-F08)", () => {
    window.localStorage.setItem("drop.locale", "am");
    expect(readCachedLocale(browserStorage)).toBe("en");
    expect(createLocaleStore(browserStorage).isSet()).toBe(false);
  });

  it("falls back to English when there is no storage", () => {
    expect(readCachedLocale(() => undefined)).toBe("en");
  });
});

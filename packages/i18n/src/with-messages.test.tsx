import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { useMessages, useTimeZone, useTranslations, type IntlError } from "use-intl";
import { describe, expect, it, vi } from "vitest";
import { messages as common } from "./messages/common";
import { messages as notFound } from "./messages/notFound";
import { messages as placeholder } from "./messages/placeholder";
import { I18nProvider, TIME_ZONE, createLocaleStore, type Locale } from "./provider";
import { inLocale } from "./namespaces";
import { WithMessages, createMergeCache } from "./with-messages";

const memory = () => {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: values.set.bind(values) };
};

/** The root with `common` only, and a store the test switches. */
function mount(children: React.ReactNode, locale: Locale = "en") {
  const store = createLocaleStore(memory);
  store.setLocale(locale);
  const onError = vi.fn<(error: IntlError) => void>();
  const view = render(
    <I18nProvider messages={{ common }} store={store} onError={onError}>
      {children}
    </I18nProvider>,
  );
  return { store, onError, view };
}

function Joining() {
  const t = useTranslations("placeholder");
  return <h1>{t("dropJoining")}</h1>;
}

describe("WithMessages", () => {
  it("renders a namespace it was given, in en and am", () => {
    mount(
      <WithMessages add={{ placeholder }}>
        <Joining />
      </WithMessages>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent(placeholder.en.dropJoining);
    expect(placeholder.en.dropJoining).toBe("Almost there…");

    mount(
      <WithMessages add={{ placeholder }}>
        <Joining />
      </WithMessages>,
      "am",
    );
    expect(screen.getAllByRole("heading")[1]).toHaveTextContent("ሊጠናቀቅ ነው…");
  });

  it("a namespace it wasn't given is a missing message", () => {
    const { onError } = mount(
      <WithMessages add={{ notFound }}>
        <Joining />
      </WithMessages>,
    );
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "MISSING_MESSAGE" }));
    expect(screen.getByRole("heading")).toHaveTextContent("placeholder.dropJoining");
  });

  it("switching the locale re-renders the added namespaces in the new language", () => {
    const { store } = mount(
      <WithMessages add={{ placeholder }}>
        <Joining />
      </WithMessages>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Almost there…");
    act(() => store.setLocale("am"));
    expect(screen.getByRole("heading")).toHaveTextContent("ሊጠናቀቅ ነው…");
    act(() => store.setLocale("en"));
    expect(screen.getByRole("heading")).toHaveTextContent("Almost there…");
  });

  it("keeps the parent's time zone and error handling", () => {
    function Zone() {
      const t = useTranslations();
      return (
        <p>
          {useTimeZone()} {t("live.bid")}
        </p>
      );
    }
    const { onError } = mount(
      <WithMessages add={{ notFound }}>
        <Zone />
      </WithMessages>,
    );
    expect(screen.getByText(new RegExp(`^${TIME_ZONE} `))).toBeInTheDocument();
    expect(TIME_ZONE).toBe("Africa/Addis_Ababa");
    // The root's `onError`, not use-intl's default: the strict test mounts rely on it inside each page.
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "MISSING_MESSAGE" }));
  });

  it("keeps the parent's namespaces, and a namespace the parent already loaded", () => {
    function Both() {
      const t = useTranslations();
      return (
        <p>
          {t("common.busy")} | {t("notFound.title")}
        </p>
      );
    }
    const changed = {
      en: { title: "Replaced", home: "Replaced" },
      am: { title: "Replaced", home: "Replaced" },
    };
    const { onError } = mount(
      <WithMessages add={{ notFound }}>
        <WithMessages add={{ notFound: changed, common }}>
          <Both />
        </WithMessages>
      </WithMessages>,
    );
    expect(screen.getByText(`${common.en.busy} | ${notFound.en.title}`)).toBeInTheDocument();
    expect(onError).not.toHaveBeenCalled();
  });

  it("gives the same messages for a new `add` literal with the same namespace objects", () => {
    const seen: object[] = [];
    function Spy() {
      seen.push(useMessages());
      return null;
    }
    function Parent() {
      const [n, setN] = useState(0);
      // A new literal on every render, as a client component writes it.
      return (
        <WithMessages add={{ placeholder, notFound }}>
          <Spy />
          <button onClick={() => setN(n + 1)}>{n}</button>
        </WithMessages>
      );
    }
    const { store } = mount(<Parent />);
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button")).toHaveTextContent("1");
    expect(seen).toHaveLength(2);
    expect(seen[1]).toBe(seen[0]);

    act(() => store.setLocale("am"));
    expect(seen.at(-1)).not.toBe(seen[0]);
  });

  it("a page's fresh namespace objects (a new payload) replace its cached set instead of adding to it", () => {
    const cache = createMergeCache();
    const parent = inLocale({ common }, "en");
    // Each client navigation's RSC payload deserialises new objects with the same content.
    const payload = () => ({ placeholder: structuredClone(placeholder) });
    const first = cache.merge(parent, payload(), "en");
    const again = payload();
    const second = cache.merge(parent, again, "en");
    cache.merge(parent, payload(), "en");
    expect(cache.size(parent)).toBe(1);
    expect(second).not.toBe(first);
    expect(second.placeholder).toBe(again.placeholder.en);
    // Another page's set is its own entry; the same objects again are a hit.
    const other = { notFound };
    expect(cache.merge(parent, other, "en")).toBe(cache.merge(parent, { ...other }, "en"));
    expect(cache.size(parent)).toBe(2);
  });

  it("a parent that keeps one messages object across locales still gets the new language's added namespaces", () => {
    const cache = createMergeCache();
    const parent = inLocale({ common }, "en"); // e.g. a plain IntlProvider whose `messages` never changes
    expect(cache.merge(parent, { placeholder }, "en").placeholder.dropJoining).toBe(
      "Almost there…",
    );
    expect(cache.merge(parent, { placeholder }, "am").placeholder.dropJoining).toBe("ሊጠናቀቅ ነው…");
  });
});

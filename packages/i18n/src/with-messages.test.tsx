import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { useMessages, useTranslations, type IntlError } from "use-intl";
import { describe, expect, it, vi } from "vitest";
import { messages as common } from "./messages/common";
import { messages as notFound } from "./messages/notFound";
import { messages as placeholder } from "./messages/placeholder";
import { I18nProvider, createLocaleStore, type Locale } from "./provider";
import { WithMessages } from "./with-messages";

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

function Wallet() {
  const t = useTranslations("placeholder");
  return <h1>{t("wallet")}</h1>;
}

describe("WithMessages", () => {
  it("renders a namespace it was given, in en and am", () => {
    mount(
      <WithMessages add={{ placeholder }}>
        <Wallet />
      </WithMessages>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent(placeholder.en.wallet);
    expect(placeholder.en.wallet).toBe("Wallet");

    mount(
      <WithMessages add={{ placeholder }}>
        <Wallet />
      </WithMessages>,
      "am",
    );
    expect(screen.getAllByRole("heading")[1]).toHaveTextContent("ዋሌት");
  });

  it("a namespace it wasn't given is a missing message", () => {
    const { onError } = mount(
      <WithMessages add={{ notFound }}>
        <Wallet />
      </WithMessages>,
    );
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: "MISSING_MESSAGE" }));
    expect(screen.getByRole("heading")).toHaveTextContent("placeholder.wallet");
  });

  it("switching the locale re-renders the added namespaces in the new language", () => {
    const { store } = mount(
      <WithMessages add={{ placeholder }}>
        <Wallet />
      </WithMessages>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent("Wallet");
    act(() => store.setLocale("am"));
    expect(screen.getByRole("heading")).toHaveTextContent("ዋሌት");
    act(() => store.setLocale("en"));
    expect(screen.getByRole("heading")).toHaveTextContent("Wallet");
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
    const changed = { en: { title: "Replaced" }, am: { title: "Replaced" } };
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
});

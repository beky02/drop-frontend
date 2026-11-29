import { LOCALES, LOCALE_NAMES, useLocale, useT, type Locale } from "@drop/i18n";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { itRendersEachState } from "../test/states";
import { ToggleGroup } from "./ToggleGroup";

const OPTIONS = [
  { value: "am", label: "አማርኛ", lang: "am" },
  { value: "en", label: "English", lang: "en" },
] as const;

describe("ToggleGroup", () => {
  it("is a named group of toggle buttons, each named by what it shows and read in its own language", () => {
    render(<ToggleGroup label="Language" options={OPTIONS} value="am" onChange={() => {}} />);
    const group = screen.getByRole("group", { name: "Language" });
    const am = screen.getByRole("button", { name: "አማርኛ" });
    const en = screen.getByRole("button", { name: "English" });
    expect(group).toContainElement(am);
    expect(am).toHaveAttribute("aria-pressed", "true");
    expect(en).toHaveAttribute("aria-pressed", "false");
    expect(am).toHaveAttribute("lang", "am");
    expect(en).toHaveTextContent("English");
    expect(en).not.toHaveAttribute("aria-label"); // the visible text is the name (WCAG 2.5.3)
  });

  it("asks for another option through onChange; the selection follows the prop", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <ToggleGroup label="Language" options={OPTIONS} value="am" onChange={onChange} />,
    );
    const en = screen.getByRole("button", { name: "English" });
    fireEvent.click(en);
    expect(onChange).toHaveBeenCalledWith("en");
    expect(en).toHaveAttribute("aria-pressed", "false"); // until the caller says so
    rerender(<ToggleGroup label="Language" options={OPTIONS} value="en" onChange={onChange} />);
    expect(en).toHaveAttribute("aria-pressed", "true");
  });

  it("a tap on the selected option does nothing", () => {
    const onChange = vi.fn();
    render(<ToggleGroup label="Language" options={OPTIONS} value="am" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "አማርኛ" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("disabled keeps the selection and focus and ignores taps", () => {
    const onChange = vi.fn();
    render(
      <ToggleGroup label="Language" options={OPTIONS} value="am" onChange={onChange} disabled />,
    );
    const en = screen.getByRole("button", { name: "English" });
    expect(en).toHaveAttribute("aria-disabled", "true");
    en.focus();
    fireEvent.click(en);
    expect(onChange).not.toHaveBeenCalled();
    expect(en).toHaveFocus();
  });
});

/** The language switch (A1, F2), starting on the test's language. In the app the choice goes through useChangeLocale. */
function Language({ disabled = false }: { disabled?: boolean }) {
  const t = useT("welcome");
  const [locale, setLocale] = useState<Locale>(useLocale());
  return (
    <ToggleGroup
      label={t("language")}
      value={locale}
      onChange={setLocale}
      disabled={disabled}
      options={LOCALES.map((value) => ({ value, label: LOCALE_NAMES[value], lang: value }))}
    />
  );
}

describe("ToggleGroup's states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "LanguageSwitch",
      render: () => <Language />,
      check: (page) => {
        expect(page.querySelectorAll('[role="group"] [aria-pressed="true"]')).toHaveLength(1);
        expect(page.querySelector('[role="group"] [aria-disabled]')).toBeNull();
      },
    },
    {
      // Locked while the form it sits in is sending (A1's consent).
      name: "Disabled",
      render: () => <Language disabled />,
      check: (page) =>
        expect(page.querySelectorAll('[role="group"] [aria-disabled="true"]')).toHaveLength(2),
    },
  ]);
});

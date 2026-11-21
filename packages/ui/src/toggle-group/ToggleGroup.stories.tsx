import { LOCALES, LOCALE_NAMES, useLocale, useT, type Locale } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { ToggleGroup } from "./ToggleGroup";

const meta = { title: "DesignSystem/ToggleGroup" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** The language switch (A1, F2), starting on the story's language. In the app the choice goes through useChangeLocale. */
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

export const LanguageSwitch: Story = { name: "Language", render: () => <Language /> };

/** Locked while the form it sits in is sending (A1's consent). */
export const Disabled: Story = { render: () => <Language disabled /> };

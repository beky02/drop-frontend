import { LOCALES, LOCALE_NAMES, useT, type Locale } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { ToggleGroup } from "./ToggleGroup";

const meta = { title: "DesignSystem/ToggleGroup" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** The language switch (A1, F2). In the app the choice goes through useChangeLocale; here it only moves. */
function Language() {
  const t = useT("welcome");
  const [locale, setLocale] = useState<Locale>("am");
  return (
    <ToggleGroup
      label={t("language")}
      value={locale}
      onChange={setLocale}
      options={LOCALES.map((value) => ({
        value,
        label: LOCALE_NAMES[value].short,
        name: LOCALE_NAMES[value].name,
        lang: value,
      }))}
    />
  );
}

export const LanguageSwitch: Story = { name: "Language", render: () => <Language /> };

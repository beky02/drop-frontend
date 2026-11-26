import { I18nProvider, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";

/** Render inside the app's I18nProvider (English unless asked), as every component is used. */
export function renderIntl(ui: ReactElement, locale: Locale = "en", options?: RenderOptions) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <I18nProvider messages={ALL_NAMESPACES} locale={locale}>
      {children}
    </I18nProvider>
  );
  return render(ui, { wrapper, ...options });
}

import { DEFAULT_LOCALE, I18nProvider, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import type { Decorator, Preview } from "@storybook/react-vite";
import "./storybook.css";

/** Every story renders in the chosen language (toolbar), on the page colour, as on a phone. */
const withLocale: Decorator = (Story, context) => {
  const locale = (context.globals.locale ?? DEFAULT_LOCALE) as Locale;
  // `parameters.bare`: overlays (sheets, toasts, banners) place themselves on the page.
  const bare = context.parameters.bare === true;
  return (
    <I18nProvider messages={ALL_NAMESPACES} locale={locale}>
      <div className={`min-h-dvh bg-paper font-sans text-indigo ${bare ? "" : "p-4"}`}>
        <Story />
      </div>
    </I18nProvider>
  );
};

const preview: Preview = {
  decorators: [withLocale],
  globalTypes: {
    locale: {
      description: "Language",
      toolbar: {
        title: "Language",
        icon: "globe",
        items: [
          { value: "am", title: "አማርኛ" },
          { value: "en", title: "English" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { locale: DEFAULT_LOCALE },
  parameters: {
    // The decorator pads the page (none with `bare`); Storybook adds nothing.
    layout: "fullscreen",
    viewport: { defaultViewport: "mobile1" },
  },
};

export default preview;

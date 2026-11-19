# @drop/i18n

Messages and the locale for both apps. Amharic (`am`) is the default; English (`en`) is the second
language (CLAUDE.md rule 8, ADR-F05).

- `I18nProvider` wraps use-intl's `IntlProvider` with the messages, the Addis Ababa time zone and the
  locale, and keeps `<html lang>` in step with it.
- `useTranslations` is re-exported so apps import copy from here only.

**Built in:** F01a (provider, locale cache in `localStorage` under `drop.locale`, placeholder strings);
F02 (messages seeded from `docs/design/copy/`, `useT()`, the am/en key check, locale from `/me`).

**Rules:** every visible string lives in `src/messages/{am,en}.json` with the same keys. A string not yet
translated reads `TODO(am): <English>` in `am.json` and is reported by the key check.

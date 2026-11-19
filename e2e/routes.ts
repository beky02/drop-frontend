import am from "../packages/i18n/src/messages/am.json" with { type: "json" };
import en from "../packages/i18n/src/messages/en.json" with { type: "json" };
import { ROUTES, type MiniappRoute } from "../apps/miniapp/src/routes";

export { ROUTES };
export const MESSAGES = { am, en } as const;
export type Locale = keyof typeof MESSAGES;
/** The WCAG levels axe checks (A and AA up to 2.2). */
export const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export const LOCALES = ["am", "en"] as const satisfies readonly Locale[];

/** The URL a test opens for a route: `?id=` for the routes that need one. */
export const urlFor = (route: MiniappRoute) =>
  route.needsId ? `${route.path}?id=demo-drop` : route.path;

/** File-name slug: "/" → "home", "/drop/live" → "drop-live". */
export const slugFor = (route: MiniappRoute) =>
  route.path === "/" ? "home" : route.path.slice(1).replaceAll("/", "-");

/** The placeholder heading a route shows in a locale. */
export const titleFor = (route: MiniappRoute, locale: Locale) =>
  MESSAGES[locale].placeholder[route.titleKey as keyof (typeof am)["placeholder"]];

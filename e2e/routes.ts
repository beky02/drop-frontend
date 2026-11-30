import { readFileSync, readdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import { ROUTES, type MiniappRoute } from "../apps/miniapp/src/routes";
import type { Messages } from "../packages/i18n/src/app-config";

export { ROUTES };

/** One folder per namespace (F21b): `messages/<ns>/{am,en}.json`, read from disk so a new namespace needs no edit. */
const MESSAGES_DIR = new URL("../packages/i18n/src/messages/", import.meta.url);
const readMessages = (locale: "am" | "en") =>
  Object.fromEntries(
    readdirSync(MESSAGES_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map(({ name }) => [
        name,
        JSON.parse(
          readFileSync(new URL(`${name}/${locale}.json`, MESSAGES_DIR), "utf8"),
        ) as unknown,
      ]),
  ) as Messages;

/** Every namespace folder on disk, per locale (what the pages load between them). */
export const MESSAGES = { am: readMessages("am"), en: readMessages("en") } as const;
export type Locale = keyof typeof MESSAGES;
/** The WCAG levels axe checks (A and AA up to 2.2). */
export const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export const LOCALES = ["am", "en"] as const satisfies readonly Locale[];

/**
 * The URL a test opens for a route: `?code=no-such-drop` for the routes that show a drop. It can't be a code, so a
 * built screen shows "not available" with no request (the live build's run has no backend to ask, F41) and a placeholder
 * shows no id (F21c's `useDropId()`).
 */
export const urlFor = (route: MiniappRoute) =>
  route.needsDrop ? `${route.path}?code=no-such-drop` : route.path;

/** File-name slug: "/" → "home", "/drop/live" → "drop-live". */
export const slugFor = (route: MiniappRoute) =>
  route.path === "/" ? "home" : route.path.slice(1).replaceAll("/", "-");

/** A message by its dotted key ("auth.title"). */
const message = (locale: Locale, key: string) => {
  const text = key
    .split(".")
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      MESSAGES[locale],
    );
  if (typeof text !== "string") throw new Error(`No message ${key} in ${locale}`);
  return text;
};

/** The heading a route shows in a locale: its real screen's `h1` once built, else the placeholder's. */
export const titleFor = (route: MiniappRoute, locale: Locale) =>
  route.headingKey
    ? message(locale, route.headingKey)
    : MESSAGES[locale].placeholder[route.titleKey as keyof Messages["placeholder"]];

/**
 * Where a route sends a user in phase 1 instead of drawing itself: `/me/limits` while `flags.saferPlay` is off (F34b).
 * The loops over every route check the redirect for these, not a heading.
 */
export const redirectFor = (route: MiniappRoute): string | null =>
  route.path === "/me/limits" ? "/me/" : null;

/** The mock user who hasn't consented yet (F02b's preset): the consent view at `/welcome` is the only screen they get. */
export const FIRST_TIME_USER = { consentVersion: null } as const;

/**
 * Nobody signed in (F33a): the mock bridge is outside telebirr, so the mock build starts signed out as a live phase-1
 * build does (`lib/mocks.ts` reads `drop.mocks.telebirr`).
 */
export const SIGNED_OUT = { signedOut: true } as const;

/** A2 has asked for a code for this number (F33): the login state A3 reads from the tab, seeded before the page. */
export const ASKED_FOR_A_CODE = { signedOut: true, loginPhone: "+251911234567" } as const;

/**
 * Who opens a route in the loops over every route: someone signed out for the sign-in pages (A1, A2, A4; a signed-in
 * user who has consented is sent on), someone who has asked for a code for A3, the sample user otherwise.
 */
export const userFor = (route: MiniappRoute): object =>
  route.path === "/login/code"
    ? ASKED_FOR_A_CODE
    : ["/welcome", "/login", "/signup"].includes(route.path)
      ? SIGNED_OUT
      : {};

/**
 * The routes only a signed-in user may open (apps/miniapp/src/lib/session-gate.tsx's list, F33): signed out, the gate
 * sends the visitor to A1 with `next`.
 */
export const isProtectedPath = (path: string): boolean =>
  ["/drop/wait", "/drop/joining", "/drop/joined", "/drop/live"].includes(path) ||
  ["/me", "/claim"].some((tree) => path === tree || path.startsWith(`${tree}/`));

/**
 * Where a route's loop lands when it can't be opened cold: `/signup` without a sign-up token (memory only, F33) goes
 * back to `/login`. Every other route stays.
 */
export const landsOn = (route: MiniappRoute): MiniappRoute =>
  route.path === "/signup" ? ROUTES.find((other) => other.path === "/login")! : route;

/**
 * Before the page loads: the cached locale (first paint) and, in a mock build, the mock user's `/me` locale, which
 * wins once the session signs in (F02b). Set once per tab, so a reload keeps what the app or the mock wrote since.
 * The screens as users see them: without the mock build's demo panel (on Home and in the room since F06h); the demo
 * tests turn it back on (`demoOn`, e2e/live-room.ts).
 */
export async function presetLocale(page: Page, locale: Locale, user: object = {}) {
  const { signedOut, loginPhone, ...mockUser } = user as {
    signedOut?: boolean;
    loginPhone?: string;
  };
  await page.addInitScript(
    ({ locale, user, signedOut, loginPhone }) => {
      if (window.sessionStorage.getItem("drop.e2e.preset")) return;
      window.sessionStorage.setItem("drop.e2e.preset", "1");
      window.sessionStorage.setItem("drop.mocks.demo", "off");
      window.localStorage.setItem("drop.locale.v2", locale);
      window.sessionStorage.setItem(
        "drop.mocks.user.v2",
        JSON.stringify({ ...user, preferences: { locale } }),
      );
      if (signedOut) window.sessionStorage.setItem("drop.mocks.telebirr", "outside");
      if (loginPhone) {
        // features/auth/login-state.ts's shape: a code that lives 5 minutes, a resend in 1.
        const at = (ms: number) => ({ atMs: Date.now() + ms, offsetMs: 0 });
        window.sessionStorage.setItem(
          "drop.login",
          JSON.stringify({ phone: loginPhone, expires: at(300_000), resend: at(60_000) }),
        );
      }
    },
    { locale, user: mockUser, signedOut: signedOut === true, loginPhone: loginPhone ?? null },
  );
}

// The sign-in sheet's URL (F79): `?sheet=signin&step=start|code|nickname&reason=join|general&next=<path>` over any page.
// The URL says which step shows and why; the number and the code's times stay in the tab store, the sign-up token in
// memory (login-state.ts), never here. `next` is read only through `sheetNext`.
import { normalizeDropCode } from "@drop/api";
import { pushSheet } from "../../lib/back";
import { safeNext } from "../../lib/session-gate";
import {
  SIGN_IN_SHEET,
  signInSheetOnHome,
  type SignInReason,
} from "../../lib/sign-in-pages";

export type SignInStep = "start" | "code" | "nickname";
const STEPS: readonly SignInStep[] = ["start", "code", "nickname"];

const BASE = "https://drop.invalid";

/**
 * Where the sheet goes once signed in: one of the app's own routes (`safeNext`: same origin, a routes.ts path, never a
 * sign-in page, `//`, `\` or a scheme), and never a URL that opens the sign-in sheet again. Anything else is null.
 */
export function sheetNext(value: string | null): string | null {
  const next = safeNext(value);
  if (next === null) return null;
  return new URL(next, BASE).searchParams.get("sheet") === SIGN_IN_SHEET ? null : next;
}

/** The drop a `next` on its Detail names (`/drop?code=…`): its code, normalised; else null. */
export function joinCodeOf(next: string | null): string | null {
  if (next === null) return null;
  const url = new URL(next, BASE);
  if (url.pathname.replace(/\/+$/, "") !== "/drop") return null;
  return normalizeDropCode(url.searchParams.get("code") ?? "");
}

export interface SignIn {
  step: SignInStep;
  /** `join` only with a drop to name (a `next` on its Detail); otherwise the general heading. */
  reason: SignInReason;
  next: string | null;
  /** The drop the join heading names. */
  joinCode: string | null;
}

/** The sheet's params as the URL gives them, each checked: a step it doesn't know is `start`. */
export function readSignIn(params: Pick<URLSearchParams, "get">): SignIn {
  const asked = params.get("step");
  const step = STEPS.find((known) => known === asked) ?? "start";
  const next = sheetNext(params.get("next"));
  const code = joinCodeOf(next);
  const reason = params.get("reason") === "join" && code !== null ? "join" : "general";
  return { step, reason, next, joinCode: reason === "join" ? code : null };
}

/**
 * Opens the sheet over this page as its own history entry, so Back closes it (lib/back.tsx, F58). For a control on the
 * page: a Join, a Sign in, a Sign up free. `next` is checked here too.
 */
export function openSignIn(reason: SignInReason, next: string | null) {
  const safe = sheetNext(next);
  pushSheet(SIGN_IN_SHEET, window, {
    step: "start",
    reason,
    ...(safe === null ? {} : { next: safe }),
  });
}

/**
 * Where an old sign-in page sends a guest (F79: `/welcome`, `/login`, `/login/code`, `/signup`): the sheet over Home with
 * the page's safe `next`, and `reason=join` when the page says so or when `next` opens a drop's join sheet (lane A's
 * interim Join link, F77).
 */
export function oldPageTarget(search: string): `/${string}` {
  const params = new URLSearchParams(search);
  const next = sheetNext(params.get("next"));
  const opensJoin =
    next !== null &&
    joinCodeOf(next) !== null &&
    new URL(next, BASE).searchParams.get("sheet") === "join";
  const join = joinCodeOf(next) !== null && (params.get("reason") === "join" || opensJoin);
  return signInSheetOnHome(join ? "join" : "general", next);
}

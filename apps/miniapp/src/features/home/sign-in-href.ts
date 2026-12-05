// Where a guest's sign-in goes from Home (F77 plan D13): F79's sign-in sheet over Home (`?sheet=signin&…`). A card's
// Join opens it with the join heading and `next` = that drop's join sheet; Sign in and Sign up free with the general
// heading. A link, so Back closes the sheet, as F79's own openers do.
import { signInSheetOnHome } from "../../lib/sign-in-pages";

/** The sheet over Home: `reason=join` with `next` (one of the app's own paths, checked again by the sheet), else general. */
export function signInHref(next?: string | null): `/${string}` {
  return next ? signInSheetOnHome("join", next) : signInSheetOnHome("general", null);
}

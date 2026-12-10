// Which pages get the desktop chrome at 1024 px and wider (F94 scope 2, plan D1): the top bar, no BottomNav, and the
// footer. Every other page keeps the phone layout in the 480 px column (F93). One list: a new desktop page is one entry
// here (F95 added `/drop`, the drop and business-kit page; F97 made Home everyone's, with the signed-in Home's board;
// F99 the three help pages, How it works, Fairness and Help & support, with their side menu; F100 Winners; F103 a
// drop's Winner page; F104 My drops and Me, signed-in pages: the session gate keeps guests out; F105 Wallet, one page
// on both of its routes; F106 the live room, paid players only: the room sends anyone else away; F107 the waiting
// room and the result; F109 the three claim pages, the winner's only: the gate tells anyone else "only the
// winner"; F107b `/drop/joined`, which hands over to the drop page's "You're in!" pop-up there; F110 the four practice
// pages: the two lessons, the free round and Done; F111 Terms and Privacy, open to anyone).
import { useSyncExternalStore } from "react";

/** Who gets a page's desktop chrome: everyone, or guests only (none since F97; kept for a page designed for guests). */
type Who = "everyone" | "guests";

export const DESKTOP_PAGES: Readonly<Record<string, Who>> = {
  "/": "everyone",
  "/drops": "everyone",
  "/drop": "everyone",
  "/how-it-works": "everyone",
  "/fairness": "everyone",
  "/help": "everyone",
  "/winners": "everyone",
  "/winner": "everyone",
  "/me/drops": "everyone",
  "/me": "everyone",
  "/me/wallet": "everyone",
  "/me/transactions": "everyone",
  "/drop/live": "everyone",
  "/drop/wait": "everyone",
  "/drop/result": "everyone",
  "/claim": "everyone",
  "/claim/called": "everyone",
  "/claim/status": "everyone",
  "/drop/joined": "everyone",
  "/practice": "everyone",
  "/practice/quiz": "everyone",
  "/practice/live": "everyone",
  "/practice/done": "everyone",
  "/legal/terms": "everyone",
  "/legal/privacy": "everyone",
};

/** A path as the list keys it: the static export writes `/drops/`, so a trailing slash doesn't count (as `tabFor`). */
const keyOf = (pathname: string) => (pathname === "/" ? pathname : pathname.replace(/\/+$/, ""));

/**
 * Whether `pathname` has the desktop chrome for this visitor: an "everyone" page always; a guests' page once the session
 * has settled as anonymous (no chrome flashing on while it starts). Not after a desktop chunk failed on this visit
 * (`reportDesktopFailure`): then the phone layout and its BottomNav for the rest of it (backlog F93 Q2).
 */
export function hasDesktopChrome(
  pathname: string | null,
  { settled, signedIn }: { settled: boolean; signedIn: boolean },
  failed = false,
): boolean {
  if (pathname === null || failed) return false;
  const who = DESKTOP_PAGES[keyOf(pathname)];
  if (who === undefined) return false;
  return who === "everyone" || (settled && !signedIn);
}

// A desktop chunk that couldn't load (the shell's chrome, a page's desktop layout) turns the chrome off for the visit:
// the page shows its phone layout then, which needs the column and the BottomNav back. A module-level flag, not state in
// a provider: the page's boundary and the shell are far apart, and nothing else needs to know.
let failed = false;
const listeners = new Set<() => void>();

/** A desktop chunk failed to load: the shell drops the chrome for the rest of the visit. */
export function reportDesktopFailure() {
  if (failed) return;
  failed = true;
  for (const listener of listeners) listener();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** Whether a desktop chunk failed on this visit (false in the exported HTML). */
export function useDesktopFailed(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => failed,
    () => false,
  );
}

/** Tests only: a fresh visit. */
export function resetDesktopFailure() {
  failed = false;
}

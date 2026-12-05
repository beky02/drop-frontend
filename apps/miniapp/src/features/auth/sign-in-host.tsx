"use client";

// The sign-in sheet's host (F79), mounted once in the app shell: on every route, so it stays as small as it can (the
// 290 kB gate). It reads the URL and, only with `?sheet=signin`, loads the sheet: its own chunk, with its copy.
//
// Never stacked over a copy of its page (as lib/back.tsx's `stackSheet` does for Detail's own sheets, which Detail draws:
// it draws none for `signin`): the app's own openers push the sheet as its own entry (`openSignIn`, the Detail's Sign
// in), and a redirect (the session gate, an old sign-in page) lands on it as one entry, so Back after signing in goes
// where it would have gone before, never to a Home the user only saw dimmed behind the sheet.
import { useT } from "@drop/i18n";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ComponentType } from "react";
import { closeSheet, SIGN_IN_SHEET } from "../../lib/back";
import { useToasts } from "../../state/toasts";
import type { SignInDeps } from "./sign-in-sheet";

/** The sheet once its chunk has loaded: this page's memory, so a second opening draws it at once. */
let loaded: ComponentType<SignInDeps> | null = null;

/** `useSearchParams` waits for the browser in the exported HTML: a boundary of its own, so the page around never does. */
export function SignInHost(deps: SignInDeps) {
  return (
    <Suspense fallback={null}>
      <Host {...deps} />
    </Suspense>
  );
}

/**
 * The chunk is loaded here, not with `React.lazy`: on a dropped 3G connection its import fails, and a lazy component
 * would throw that to the app's root (the whole app replaced by the error screen, review Q1) and keep failing for the
 * page's life. A failed load says "You're offline" and takes the sheet away; the next opening tries again.
 */
function Host(deps: SignInDeps) {
  const open = useSearchParams().get("sheet") === SIGN_IN_SHEET;
  const [Sheet, setSheet] = useState(() => loaded);
  const t = useT("states");
  useEffect(() => {
    if (!open || Sheet) return;
    let live = true;
    import("./sign-in-sheet").then(
      (module) => {
        loaded = module.SignInSheet;
        if (live) setSheet(() => module.SignInSheet);
      },
      () => {
        if (!live) return;
        useToasts.getState().push({ title: t("offTitle"), body: t("offBody"), tone: "warn" });
        closeSheet();
      },
    );
    return () => {
      live = false;
    };
  }, [open, Sheet, t]);
  return open && Sheet ? <Sheet {...deps} /> : null;
}

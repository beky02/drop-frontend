"use client";

// The sign-in sheet's host (F79), mounted once in the app shell: on every route, so it stays as small as it can (the
// 290 kB gate). It reads the URL and, only with `?sheet=signin`, loads the sheet: its own chunk, with its copy.
//
// The sheet is never stacked over a copy of its page (as lib/back.tsx's `stackSheet` does for Detail's sheets): the app's
// own openers push it as its own entry (`openSignIn`, the Detail's Sign in), and a redirect (the session gate, an old
// sign-in page) lands on it as one entry, so Back after signing in goes where it would have gone before (the visit's
// previous page, or the screen's fallback), never to a Home the user only saw dimmed behind the sheet.
import { useSearchParams } from "next/navigation";
import { lazy, Suspense } from "react";
import { SIGN_IN_SHEET } from "../../lib/back";
import type { SignInDeps } from "./sign-in-sheet";

const SignInSheet = lazy(() =>
  import("./sign-in-sheet").then((module) => ({ default: module.SignInSheet })),
);

/** `useSearchParams` waits for the browser in the exported HTML, as does the sheet's chunk: one boundary of its own. */
export function SignInHost(deps: SignInDeps) {
  return (
    <Suspense fallback={null}>
      <Host {...deps} />
    </Suspense>
  );
}

function Host(deps: SignInDeps) {
  return useSearchParams().get("sheet") === SIGN_IN_SHEET ? <SignInSheet {...deps} /> : null;
}

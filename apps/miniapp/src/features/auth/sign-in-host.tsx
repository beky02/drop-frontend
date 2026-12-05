"use client";

// The sign-in sheet's host (F79), mounted once in the app shell: on every route, so it stays as small as it can (the
// 290 kB gate). It reads the URL and, only with `?sheet=signin`, loads the sheet: its own chunk, with its copy.
import { useSearchParams } from "next/navigation";
import { lazy, Suspense, useEffect } from "react";
import { stackSheet } from "../../lib/back";
import { SIGN_IN_SHEET } from "../../lib/sign-in-pages";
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
  // A sheet that arrived in the URL (a redirect, a link) goes over its page as its own entry, so Back closes it (F58):
  // a tick later, after the router's own write of this URL.
  const open = useSearchParams().get("sheet") === SIGN_IN_SHEET;
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => stackSheet(window), 0);
    return () => window.clearTimeout(timer);
  }, [open]);
  return open ? <SignInSheet {...deps} /> : null;
}

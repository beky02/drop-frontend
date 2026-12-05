"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSession } from "../../lib/session-gate";
import { oldPageTarget } from "./sign-in-url";

/**
 * An old sign-in page (`/welcome`, `/login`, `/login/code`, `/signup`; F79 §7): the sign-in sheet replaced them, so a
 * guest is sent on to it over Home with the page's `next` (a client redirect: static export). Links from SMS, telebirr
 * and older builds keep working. A signed-in user is the session gate's (on to `next`, or the consent view); while the
 * session settles, nothing.
 */
export function SignInRedirect({ session = appSession }: { session?: Session }) {
  const { status } = useSession(session);
  const router = useRouter();
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current || (status !== "anonymous" && status !== "error")) return;
    sent.current = true;
    router.replace(oldPageTarget(window.location.search));
  }, [status, router]);
  return null;
}

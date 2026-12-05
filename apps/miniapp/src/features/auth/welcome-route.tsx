"use client";

import { useSession } from "../../lib/session-gate";
import type { LocaleDeps } from "../locale/use-change-locale";
import { ConsentView } from "./consent-view";
import { SignInRedirect } from "./sign-in-redirect";

/**
 * `/welcome` (F33a; F79): the consent view for a signed-in user the server wants consent from; anyone else is sent on
 * to the sign-in sheet (the old A1). A signed-in user who has consented never sees either: the session gate takes them
 * to `next` or Home.
 */
export function WelcomeRoute(deps: LocaleDeps) {
  const { status, consentRequired } = useSession(deps.session);
  return status === "signed-in" && consentRequired ? (
    <ConsentView {...deps} />
  ) : (
    <SignInRedirect {...(deps.session ? { session: deps.session } : {})} />
  );
}

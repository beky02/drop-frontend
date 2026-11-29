"use client";

import { useSession } from "../../lib/session-gate";
import type { LocaleDeps } from "../locale/use-change-locale";
import { ConsentView } from "./consent-view";
import { WelcomeScreen } from "./welcome-screen";

/**
 * `/welcome` (F33a): the consent view for a signed-in user the server wants consent from, else A1. A signed-in user
 * who has consented never sees either: the session gate takes them to `next` or Home.
 */
export function WelcomeRoute(deps: LocaleDeps) {
  const { status, consentRequired } = useSession(deps.session);
  return status === "signed-in" && consentRequired ? (
    <ConsentView {...deps} />
  ) : (
    <WelcomeScreen {...deps} />
  );
}

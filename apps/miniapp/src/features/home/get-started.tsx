"use client";

// Get started (the boards' V2HomeFirst, F26a; O42): shown on a first visit — `Me.onboarding.dropJoined` false — until
// the user hides it for good. Step 1 is done (signed in; the phase-1 lines, money-copy §11); step 2 is practice, once
// `/practice` is built (F35 gives its row a heading): a to-do link until a round is finished on this phone (practice is
// local, so `/me` doesn't know: `practice-done.ts`), then done, and at 2 of 2 the card goes and Home reads as a return
// (the owner, 29 Nov 2026; F36). Folding is this visit's (home-ui.ts); "Don't show on Home" is the server's
// (`PATCH /me/preferences`), and the card goes only on its answer.
import { useT } from "@drop/i18n";
import { Button, ChecklistCard, type ChecklistRow } from "@drop/ui/kit";
import { ROUTES } from "../../routes";
import { ShellLink } from "../../shell/shell-link";
import { usePracticeDone } from "../practice/practice-done";
import { useHideChecklist, useMe, type HomeDeps } from "./home-data";
import { useHomeUi } from "./home-ui";

/** Whether `/me` says this is a first visit with the card still wanted (false while `/me` or onboarding is unknown). */
export function useShowsGetStarted(deps: HomeDeps) {
  const me = useMe(deps);
  const practiced = usePracticeDone();
  const onboarding = me.data?.onboarding;
  return (
    onboarding !== undefined &&
    !onboarding.dropJoined &&
    !onboarding.checklistHidden &&
    // Every step done (2 of 2): no card, Home as a return.
    !(PRACTICE_READY && practiced)
  );
}

/** Step 2 waits for the real practice screen (F35 gives `/practice` its `headingKey`), as Me's row. */
const PRACTICE_READY = ROUTES.some((route) => route.path === "/practice" && "headingKey" in route);

export function GetStarted(deps: HomeDeps) {
  const t = useT("home");
  const common = useT("common");
  const folded = useHomeUi((state) => state.checklistFolded);
  const setFolded = useHomeUi((state) => state.setChecklistFolded);
  const hide = useHideChecklist(deps);
  if (hide.isSuccess) return null;
  const rows: ChecklistRow[] = [{ id: "signedIn", title: t("gs1"), sub: t("gs1s"), state: "done" }];
  if (PRACTICE_READY)
    rows.push({
      id: "practice",
      title: t("gs2"),
      sub: t("gs2s"),
      state: "todo",
      href: "/practice/",
    });
  return (
    <div className="mt-s-7">
      <ChecklistCard
        title={t("gsTitle")}
        sub={t("gsDone", { done: 1, total: rows.length })}
        rows={rows}
        Link={ShellLink}
        folded={folded}
        onToggleFold={() => setFolded(!folded)}
        foldLabel={t("gsFold")}
        footer={
          <div className="flex flex-col items-end gap-s-2">
            {hide.isError ? (
              <p role="alert" className="text-body-s text-red-text">
                {common("errorTitle")}
              </p>
            ) : null}
            <Button variant="link" onClick={hide.hide} loading={hide.isPending}>
              {hide.isError ? common("tryAgain") : t("gsHide")}
            </Button>
          </div>
        }
      />
    </div>
  );
}

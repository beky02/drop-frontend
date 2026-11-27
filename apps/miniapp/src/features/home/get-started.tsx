"use client";

// Get started (the boards' V2HomeFirst, F26a; O42): shown on a first visit — `Me.onboarding.dropJoined` false — until
// the user hides it for good. Step 1 is done (signed in; the phase-1 lines, money-copy §11); step 2, practice, comes
// with F35, so the count reads "1 of 1 done" (the approved template). Folding is this visit's (home-ui.ts); "Don't
// show on Home" is the server's (`PATCH /me/preferences`), and the card goes only on its answer.
import { useT } from "@drop/i18n";
import { Button, ChecklistCard } from "@drop/ui/kit";
import { useHideChecklist, useMe, type HomeDeps } from "./home-data";
import { useHomeUi } from "./home-ui";

/** Whether `/me` says this is a first visit with the card still wanted (false while `/me` or onboarding is unknown). */
export function useShowsGetStarted(deps: HomeDeps) {
  const me = useMe(deps);
  const onboarding = me.data?.onboarding;
  return onboarding !== undefined && !onboarding.dropJoined && !onboarding.checklistHidden;
}

export function GetStarted(deps: HomeDeps) {
  const t = useT("home");
  const common = useT("common");
  const folded = useHomeUi((state) => state.checklistFolded);
  const setFolded = useHomeUi((state) => state.setChecklistFolded);
  const hide = useHideChecklist(deps);
  if (hide.isSuccess) return null;
  return (
    <div className="mt-s-7">
      <ChecklistCard
        title={t("gsTitle")}
        sub={t("gsDone", { done: 1, total: 1 })}
        rows={[{ id: "signedIn", title: t("gs1"), sub: t("gs1s"), state: "done" }]}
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

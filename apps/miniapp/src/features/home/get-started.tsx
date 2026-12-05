"use client";

// Get started (V3's board "Home · first visit", without the starter step; F80, over F26a's): shown on a first visit —
// `Me.onboarding.dropJoined` false — until the user hides it for good. "Get started · 1 of 2 done" with its progress bar;
// ✓ Signed in (done); Free practice · 1 min → Go ›, once `/practice` is built (F35 gives its row a heading): a to-do
// link until a round is finished on this phone (practice is local, so `/me` doesn't know: `practice-done.ts`), then at
// 2 of 2 the card goes and Home reads as a return (the owner, 29 Nov 2026; F36). No starter step (the owner, 5 Dec 2026:
// parked). "Don't show on Home" is the server's (`PATCH /me/preferences`, F26a), and the card goes only on its answer.
import { useT } from "@drop/i18n";
import { CheckIcon, ChevronRightIcon } from "@drop/ui";
import { Button } from "@drop/ui/kit";
import { useId } from "react";
import { ShellLink } from "../../shell/shell-link";
import { CardBox } from "./card-parts";
import { useHideChecklist, type HomeDeps } from "./home-data";
import { PRACTICE_READY } from "./shows-get-started";

const ROW = "flex min-h-tap-min items-center gap-s-5 py-s-3";
const MARKER = "flex shrink-0 items-center justify-center rounded-pill";
/** The board's 26 px markers (inline: no new utility for every route's stylesheet, the 290 kB gate). */
const MARKER_SIZE = { width: "26px", height: "26px" } as const;

export function GetStarted(deps: HomeDeps) {
  const t = useT("home");
  const common = useT("common");
  const titleId = useId();
  const hide = useHideChecklist(deps);
  if (hide.hidden) return null;
  const total = PRACTICE_READY ? 2 : 1;
  const done = 1;
  return (
    <div className="mt-s-7">
      <CardBox labelledBy={titleId} state="get-started">
        <div className="flex items-baseline justify-between gap-s-4">
          <h2 id={titleId} className="text-body-l text-text">
            {t("gsTitle")}
          </h2>
          <span className="text-caption font-bold text-link">{t("gsDone", { done, total })}</span>
        </div>
        {/* The bar repeats the words above it, so it is drawn only. Inline sizes: no new utility (the 290 kB gate). */}
        <div aria-hidden="true" className="mt-s-3 rounded-pill bg-paper" style={{ height: "6px" }}>
          <div
            className="h-full rounded-pill bg-mint"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
        <ol className="mt-s-3 border-t border-line">
          <li className={ROW}>
            {/* The board's solid green ✓. */}
            <span
              aria-hidden="true"
              className={`${MARKER} text-white`}
              style={{ ...MARKER_SIZE, backgroundColor: "var(--c-green-text)" }}
            >
              <CheckIcon className="size-4" />
            </span>
            <span className="min-w-0 flex-1 text-v2-body font-semibold text-text-3 line-through">
              <span className="sr-only">{common("stepDone")} </span>
              {t("gs1")}
            </span>
          </li>
          {PRACTICE_READY ? (
            <li className="border-t border-line">
              <ShellLink href="/practice/" className={`rounded-sm focus-ring ${ROW}`}>
                <span
                  aria-hidden="true"
                  className={`${MARKER} bg-line-soft text-body-s font-bold text-text-2`}
                  style={MARKER_SIZE}
                >
                  2
                </span>
                <span className="min-w-0 flex-1 text-v2-body font-semibold text-text">
                  {t("gs2")}
                </span>
                {/* "Go ›" as one unit (the board). */}
                <span className="inline-flex shrink-0 items-center text-body-s font-bold text-link">
                  {t("go")}
                  <ChevronRightIcon className="size-4" />
                </span>
              </ShellLink>
            </li>
          ) : null}
        </ol>
        <div className="flex flex-col items-end gap-s-2 border-t border-line">
          {hide.isError ? (
            <p role="alert" className="text-body-s text-red-text">
              {common("errorTitle")}
            </p>
          ) : null}
          <Button variant="link" onClick={hide.hide} loading={hide.isPending}>
            {hide.isError ? common("tryAgain") : t("gsHide")}
          </Button>
        </div>
      </CardBox>
    </div>
  );
}

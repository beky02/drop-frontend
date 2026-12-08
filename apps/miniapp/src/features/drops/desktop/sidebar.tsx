"use client";

// The desktop page's sidebar (F94 scope 4, the boards): 280 px, sticky under the top bar, cards 16 px apart.
// - The filter card: "Show" and a row per F92 chip (zero ones left out, Joined only signed in; a chosen empty one kept),
//   the chosen row ink, the counts on the right; buttons with `aria-pressed` in a group named "Show"; the URL follows.
// - The trust card: the shield, F92's trust line and "How it works ›", only when the line is true of every drop in view
//   (the owner, 7 Dec); the whole card hides with it.
// - A guest's "Looking is free" with the strong Sign up free (the guest's one strong button, the sign-in modal over this
//   page); signed in, Your drops (your-drops.tsx).
// While the lists load or failed, the third card alone (it doesn't hang on them); nothing at all in the week, no filters.
import type { ApiClient } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { noBreak } from "@drop/ui";
import { useId } from "react";
import type { Session } from "../../../lib/session";
import { ShellLink } from "../../../shell/shell-link";
import { openSignIn } from "../../auth/sign-in-url";
import { ShieldIcon } from "../../home/kit-parts";
import { CHIP_KEY, type DropsView } from "../drops-view";
import styles from "./desktop.module.css";
import { SidebarSkeleton } from "./drops-skeleton";
import { YourDrops } from "./your-drops";

export function Sidebar({
  view,
  deps,
}: {
  view: DropsView;
  deps: { api: ApiClient; session: Session };
}) {
  const ready = view.ready;
  return (
    <aside data-sidebar="" className={styles.sidebar}>
      {/* While the lists load: the filter and trust cards' skeleton (F98, as the page's first paint). */}
      {ready === null && !view.failed ? <SidebarSkeleton /> : null}
      {ready && !ready.nothing ? <Filters view={view} /> : null}
      {ready?.trust ? (
        <Trust entrySantim={ready.trust.entryFeeSantim} maxSantim={ready.trust.maxSpendSantim} />
      ) : null}
      {view.guest ? <LookingIsFree /> : view.signedIn ? <YourDrops deps={deps} /> : null}
    </aside>
  );
}

function Filters({ view }: { view: DropsView }) {
  const t = useT("drops");
  const id = useId();
  const chips = view.ready?.chips ?? [];
  return (
    <div role="group" aria-labelledby={id} className={`${styles.card} ${styles.filters}`}>
      <div id={id} className={styles.showLabel}>
        {t("show")}
      </div>
      {chips.map((chip) => (
        <button
          key={chip.type}
          type="button"
          aria-pressed={chip.type === view.type}
          onClick={() => view.setType(chip.type)}
          className={`${styles.filterRow} focus-ring`}
        >
          <span className={styles.filterInner}>
            {/* "Kits 2": the space between the spans names it (flex items drop their own spaces). */}
            <span>{t(CHIP_KEY[chip.type])}</span>{" "}
            <span className={styles.filterCount}>{chip.count}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function Trust({ entrySantim, maxSantim }: { entrySantim: number; maxSantim: number }) {
  const t = useT("drops");
  const home = useT("home");
  const etb = useFormatEtb();
  return (
    <div data-trust="" className={`${styles.card} ${styles.trust}`}>
      <ShieldIcon className={styles.shield} />
      <div className="flex min-w-0 flex-col">
        <p>{t("trust", { entry: noBreak(etb(entrySantim)), max: noBreak(etb(maxSantim)) })}</p>
        <p className="mt-1.5">
          <ShellLink href="/how-it-works/" className={`${styles.cardLink} focus-ring`}>
            {home("howT")}
            <span aria-hidden="true">&nbsp;›</span>
          </ShellLink>
        </p>
      </div>
    </div>
  );
}

/** A guest's card: looking is free, and Sign up free opens the sign-in modal over this page. */
function LookingIsFree() {
  const t = useT("drops");
  return (
    <div data-free="" className={styles.free}>
      <b className={styles.freeTitle}>{t("freeLookT")}</b>
      <span className={styles.freeBody}>{t("freeLookB")}</span>
      <button
        type="button"
        onClick={() => openSignIn("general", null)}
        className={`${styles.signUp} focus-ring`}
      >
        {t("signUp")}
      </button>
    </div>
  );
}

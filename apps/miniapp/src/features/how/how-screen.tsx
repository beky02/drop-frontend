"use client";

// I1 How it works (`/how-it-works`), the owner's new mix (9 Dec 2026, F101; the board "Final · How it works (new
// mix)"): the paper page with back and the title, the intro, the content (how-body.tsx: the steps, the cost card, the
// practice card) and "Fairness ›". From 1024 px the desktop page (desktop-how.tsx, F99's side menu) takes its place.
import { type ApiClient } from "@drop/api";
import { useT } from "@drop/i18n";
import { BackBar } from "@drop/ui/kit";
import { api as appApi } from "../../lib/api";
import { BackLink } from "../../lib/back";
import { ROUTES } from "../../routes";
import { ShellLink } from "../../shell/shell-link";
import { InfoSwitch } from "../info-desktop/info-switch";
import { HowBody } from "./how-body";
import { LazyDesktopHow } from "./desktop-how-lazy";
import styles from "./how.module.css";

/** `/practice` is built once its row has the heading the static export renders (F35). */
const PRACTICE_READY = ROUTES.some((route) => route.path === "/practice" && "headingKey" in route);

export interface HowDeps {
  api?: ApiClient;
  /** Whether "Try a practice drop" shows (default: `/practice` is built). */
  practiceReady?: boolean;
}

export function HowScreen({ api = appApi, practiceReady = PRACTICE_READY }: HowDeps) {
  return (
    <InfoSwitch
      phone={(hidden) => <HowPhone api={api} practiceReady={practiceReady} hidden={hidden} />}
      desktop={<LazyDesktopHow api={api} practiceReady={practiceReady} />}
    />
  );
}

/** The phone page; `hidden` from 1024 px, where the desktop page shows. */
function HowPhone({
  api,
  practiceReady,
  hidden,
}: {
  api: ApiClient;
  practiceReady: boolean;
  hidden: boolean;
}) {
  const t = useT("howItWorks");
  return (
    <div className={`flex min-h-dvh flex-col bg-paper ${hidden ? "lg:hidden" : ""}`}>
      <BackBar title={t("title")} backTo="/me/" Link={BackLink} />
      <main className={styles.phoneMain}>
        <p className={styles.intro}>{t("intro")}</p>
        <HowBody api={api} practiceReady={practiceReady} layout="phone" />
        <ShellLink href="/fairness/" className={`${styles.next} focus-ring`}>
          {t("nextFair")}
          <span aria-hidden="true">&nbsp;›</span>
        </ShellLink>
      </main>
    </div>
  );
}

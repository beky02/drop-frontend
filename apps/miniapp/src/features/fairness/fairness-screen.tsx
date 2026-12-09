"use client";

// I2 Fairness (`/fairness`), the owner's new mix (9 Dec 2026, F101; the board "Final · Fairness (new mix)"): the paper
// page with back and the title, the intro, the content (fairness-body.tsx: the pledge, how the winner is decided, every
// bid on record, the rules that protect you) and "How it works ›". From 1024 px the desktop page (desktop-fairness.tsx,
// F99's side menu) takes its place.
import type { ApiClient } from "@drop/api";
import { useT } from "@drop/i18n";
import { BackBar } from "@drop/ui/kit";
import { api as appApi } from "../../lib/api";
import { BackLink } from "../../lib/back";
import { ShellLink } from "../../shell/shell-link";
import { InfoSwitch } from "../info-desktop/info-switch";
import { FairnessBody } from "./fairness-body";
import { LazyDesktopFairness } from "./desktop-fairness-lazy";
import styles from "./fairness.module.css";

export interface FairnessDeps {
  api?: ApiClient;
}

export function FairnessScreen({ api = appApi }: FairnessDeps) {
  return (
    <InfoSwitch
      phone={(hidden) => <FairnessPhone api={api} hidden={hidden} />}
      desktop={<LazyDesktopFairness api={api} />}
    />
  );
}

/** The phone page; `hidden` from 1024 px, where the desktop page shows. */
function FairnessPhone({ api, hidden }: { api: ApiClient; hidden: boolean }) {
  const t = useT("fairness");
  return (
    <div className={`flex min-h-dvh flex-col bg-paper ${hidden ? "lg:hidden" : ""}`}>
      <BackBar title={t("title")} backTo="/me/" Link={BackLink} />
      <main className={styles.phoneMain}>
        <p className={styles.intro}>{t("intro")}</p>
        <FairnessBody api={api} layout="phone" />
        <ShellLink href="/how-it-works/" className={`${styles.next} focus-ring`}>
          {t("nextHow")}
          <span aria-hidden="true">&nbsp;›</span>
        </ShellLink>
      </main>
    </div>
  );
}

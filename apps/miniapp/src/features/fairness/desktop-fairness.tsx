"use client";

// Fairness on desktop (F99's layout; F101's new mix, the board "Desktop · Fairness", 1440 px, from 1024 px): the side
// menu beside the article, its title and intro over the same content as the phone (fairness-body.tsx) in the board's
// desktop sizes: the pledge full width, how the winner is decided beside every bid on record, the rules in a row.
import type { ApiClient } from "@drop/api";
import { useT } from "@drop/i18n";
import { InfoHead, InfoLayout } from "../info-desktop/info-layout";
import { FairnessBody } from "./fairness-body";

export function DesktopFairness({ api }: { api: ApiClient }) {
  return (
    <InfoLayout page="fair">
      <Article api={api} />
    </InfoLayout>
  );
}

function Article({ api }: { api: ApiClient }) {
  const t = useT("fairness");
  return (
    <>
      <InfoHead title={t("title")} intro={t("intro")} />
      <FairnessBody api={api} layout="desk" />
    </>
  );
}

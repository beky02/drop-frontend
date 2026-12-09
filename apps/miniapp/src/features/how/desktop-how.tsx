"use client";

// How it works on desktop (F99's layout; F101's new mix, the board "Desktop · How it works", 1440 px, from 1024 px): the
// side menu beside the article, its title and intro over the same content as the phone (how-body.tsx) in the board's
// desktop sizes: the steps 2 × 2, the cost panel, the practice row.
import type { ApiClient } from "@drop/api";
import { useT } from "@drop/i18n";
import { InfoHead, InfoLayout } from "../info-desktop/info-layout";
import { HowBody } from "./how-body";

export interface DesktopHowProps {
  api: ApiClient;
  practiceReady: boolean;
}

export function DesktopHow(props: DesktopHowProps) {
  return (
    <InfoLayout page="how">
      <Article {...props} />
    </InfoLayout>
  );
}

function Article({ api, practiceReady }: DesktopHowProps) {
  const t = useT("howItWorks");
  return (
    <>
      <InfoHead title={t("title")} intro={t("intro")} />
      <HowBody api={api} practiceReady={practiceReady} layout="desk" />
    </>
  );
}

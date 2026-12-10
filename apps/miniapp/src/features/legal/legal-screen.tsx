"use client";

// F61: the Terms and Privacy pages (`/legal/terms?lang=`, `/legal/privacy?lang=`), the URLs `/config` serves. They show
// the owner's text word for word (for now the English drafts, with their own "DRAFT for legal review" banner), open to
// anyone. The text's language comes from `?lang`, else the app's; the labels follow the app's language.
// F111 (the owner's final boards, phone row 13): the bar "Terms & privacy", the Terms | Privacy switch, the text's title
// and the numbered sections in one card (legal-body.tsx), the Telegram card. From 1024 px the desktop page
// (desktop/desktop-legal.tsx: the side menu, Desktop rows 1 and 5) takes its place, as the help pages' (F99).
import type { ApiClient } from "@drop/api";
import { useLocale, useT, type Locale } from "@drop/i18n";
import { BackBar } from "@drop/ui/kit";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { api as appApi } from "../../lib/api";
import { BackLink } from "../../lib/back";
import { InfoSwitch } from "../info-desktop/info-switch";
import { LazyDesktopLegal } from "./desktop/desktop-legal-lazy";
import {
  LEGAL_DOCS,
  LegalBody,
  LegalTelegram,
  legalHref,
  useLegalPage,
  useLegalTelegram,
  type LegalDoc,
  type LegalLook,
  type LegalScreenProps,
  type LegalText,
} from "./legal-body";
import styles from "./legal.module.css";

export type { LegalDoc, LegalScreenProps, LegalText } from "./legal-body";

/** The page's text in each language (the English draft for both until the translation comes, the owner's call). */
export type LegalTexts = Record<Locale, LegalText>;

export function LegalRoute({
  doc,
  texts,
  api = appApi,
}: {
  doc: LegalDoc;
  texts: LegalTexts;
  api?: ApiClient;
}) {
  return (
    <Suspense fallback={<LegalScreen doc={doc} text={texts.en} asked={null} api={api} />}>
      <LegalFromUrl doc={doc} texts={texts} api={api} />
    </Suspense>
  );
}

function LegalFromUrl({ doc, texts, api }: { doc: LegalDoc; texts: LegalTexts; api: ApiClient }) {
  const query = useSearchParams().get("lang");
  const locale = useLocale() as Locale;
  const asked: Locale | null = query === "am" || query === "en" ? query : null;
  return <LegalScreen doc={doc} text={texts[asked ?? locale]} asked={asked} api={api} />;
}

export function LegalScreen(props: LegalScreenProps) {
  return (
    <InfoSwitch
      phone={(hidden) => <LegalPhone {...props} hidden={hidden} />}
      desktop={<LazyDesktopLegal {...props} />}
    />
  );
}

/** The phone page; `hidden` from 1024 px, where the desktop page shows. */
function LegalPhone({ doc, text, asked, api, hidden }: LegalScreenProps & { hidden: boolean }) {
  const t = useT("auth");
  const page = useLegalPage(text.markdown);
  const telegram = useLegalTelegram(api);
  return (
    <div className={`flex min-h-dvh flex-col bg-paper ${hidden ? "lg:hidden" : ""}`}>
      {/* Back to the page that opened it in this visit, else Welcome (a link opened in a new tab has none). */}
      <BackBar title={t("legalPage.title")} backTo="/welcome/" Link={BackLink} />
      <main className={styles.main}>
        <nav aria-label={t("legalPage.title")} className={styles.switch}>
          {LEGAL_DOCS.map((one) => (
            // A switch, not a step: it replaces the entry, so Back still goes where the user came from (plan D8).
            <Link
              key={one}
              href={legalHref(one, asked)}
              replace
              prefetch={false}
              aria-current={one === doc ? "page" : undefined}
              className={`${styles.tab} focus-ring`}
            >
              <span className={styles.tabLabel}>{t(one)}</span>
            </Link>
          ))}
        </nav>
        <LegalBody doc={doc} page={page} lang={text.lang} level={2} look={LOOK} />
        {telegram ? <LegalTelegram href={telegram} look={TELEGRAM} /> : null}
      </main>
    </div>
  );
}

/** The body in the phone's sizes (legal.module.css). */
const LOOK: LegalLook = {
  article: styles.article!,
  title: styles.title!,
  intro: styles.intro!,
  updated: styles.updated!,
  note: styles.note!,
  card: styles.card!,
  section: styles.section!,
  heading: styles.heading!,
  num: styles.num!,
};

const TELEGRAM = {
  card: styles.tg!,
  mark: styles.tgMark!,
  text: styles.tgText!,
  title: styles.tgTitle!,
  cta: styles.tgCta!,
};

"use client";

// F61: the Terms and Privacy pages (`/legal/terms?lang=`, `/legal/privacy?lang=`), the URLs `/config` serves. They show
// the owner's text word for word (for now the English drafts, with their own "DRAFT for legal review" banner), open to
// anyone. The text's language comes from `?lang`, else the app's; the bar follows the app's language.
import { useLocale, useT, type Locale } from "@drop/i18n";
import { BackBar } from "@drop/ui/kit";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { BackLink } from "../../lib/back";
import { LegalText, parseLegal } from "./markdown";

export type LegalDoc = "terms" | "privacy";

/** The page's text in each language (the English draft for both until the translation comes, the owner's call). */
export type LegalTexts = Record<Locale, { markdown: string; lang: Locale }>;

export function LegalRoute({ doc, texts }: { doc: LegalDoc; texts: LegalTexts }) {
  return (
    <Suspense fallback={<LegalScreen doc={doc} text={texts.en} />}>
      <LegalFromUrl doc={doc} texts={texts} />
    </Suspense>
  );
}

function LegalFromUrl({ doc, texts }: { doc: LegalDoc; texts: LegalTexts }) {
  const asked = useSearchParams().get("lang");
  const locale = useLocale() as Locale;
  const lang: Locale = asked === "am" || asked === "en" ? asked : locale;
  return <LegalScreen doc={doc} text={texts[lang]} />;
}

export function LegalScreen({ doc, text }: { doc: LegalDoc; text: LegalTexts[Locale] }) {
  const t = useT("auth");
  const blocks = useMemo(() => parseLegal(text.markdown), [text.markdown]);
  return (
    <div className="min-h-dvh bg-paper">
      {/* Back to the page that opened it in this visit, else Welcome (a link opened in a new tab has none). */}
      <BackBar
        title={t(doc === "terms" ? "terms" : "privacy")}
        backTo="/welcome/"
        Link={BackLink}
      />
      <main className="mx-auto max-w-md px-page-x pb-s-9">
        <article lang={text.lang}>
          <LegalText blocks={blocks} />
        </article>
      </main>
    </div>
  );
}

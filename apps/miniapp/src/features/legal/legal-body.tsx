"use client";

// The Terms and Privacy body both layouts draw (F111, the owner's final boards: phone row 13, Desktop rows 1 and 5), each
// through its own CSS module (`LegalLook`): the article in the text's language — the text's own title (plan D2), the
// intro and "Last updated" in the app's language, the draft's banner, then the one card with the preface's version line
// and the numbered sections — and the Telegram card. The words are the owner's, unchanged (F61 AC 2).
import type { ApiClient } from "@drop/api";
import { useLocale, useT, type Locale } from "@drop/i18n";
import { useMemo } from "react";
import { useConfig } from "../../config/use-config";
import { telegramHref } from "../help/support-links";
import {
  Inline,
  LegalBlocks,
  lastUpdatedOf,
  parseLegal,
  splitLegal,
  type LegalBlock,
  type LegalDocument,
} from "./markdown";

export type LegalDoc = "terms" | "privacy";

/** The page's text in one language (the English draft for both until the translation comes, the owner's call). */
export type LegalText = { markdown: string; lang: Locale };

/** The two pages, in the switch's and the side menu's order. */
export const LEGAL_DOCS: readonly LegalDoc[] = ["terms", "privacy"];

/** `doc`'s page, keeping the text's language when the URL asked for one (`/config`'s links do). */
export const legalHref = (doc: LegalDoc, asked: Locale | null): `/${string}` =>
  `/legal/${doc}/${asked ? `?lang=${asked}` : ""}`;

/** What both layouts draw from: the page, its text and the language the URL asked for. */
export interface LegalScreenProps {
  doc: LegalDoc;
  text: LegalText;
  /** The language the URL asked for (`?lang`), kept by the switch and the menu. */
  asked: Locale | null;
  api: ApiClient;
}

/** `/config`'s Telegram chat, once it has answered (the shared rule: an https t.me link only), else none. */
export function useLegalTelegram(api: ApiClient): string | null {
  const config = useConfig(api);
  return config.fromServer ? telegramHref(config.support.chatUrl) : null;
}

/** A CSS module's classes (`noUncheckedIndexedAccess`: any name may be missing). */
type CssModule = Readonly<Record<string, string | undefined>>;

/** Each look key → the class both layouts' CSS modules name it by. */
const LOOK_CLASSES = {
  article: "article",
  title: "title",
  intro: "intro",
  updated: "updated",
  note: "note",
  card: "card",
  section: "section",
  heading: "heading",
  num: "num",
} as const;

const TELEGRAM_CLASSES = {
  card: "tg",
  mark: "tgMark",
  text: "tgText",
  title: "tgTitle",
  cta: "tgCta",
} as const;

/** The classes a layout draws the body with: its CSS module's. */
export type LegalLook = Record<keyof typeof LOOK_CLASSES, string>;
export type TelegramLook = Record<keyof typeof TELEGRAM_CLASSES, string>;

/** `names`' classes from `styles`; a missing one throws outside production, so a renamed class can't vanish quietly. */
function classesOf<K extends string>(
  styles: CssModule,
  names: Readonly<Record<K, string>>,
): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const key of Object.keys(names) as K[]) {
    const value = styles[names[key]];
    if (value === undefined && process.env.NODE_ENV !== "production") {
      throw new Error(`legal: the CSS module has no .${names[key]}`);
    }
    out[key] = value ?? "";
  }
  return out;
}

/** The body's classes from a layout's CSS module (the phone's or the desktop's: the same names). */
export const legalLook = (styles: CssModule): LegalLook => classesOf(styles, LOOK_CLASSES);

/** The Telegram card's classes from a layout's CSS module. */
export const telegramLook = (styles: CssModule): TelegramLook =>
  classesOf(styles, TELEGRAM_CLASSES);

/** A text, parsed once: its title (the preface's `#`), the rest of its preface, its sections and its date. */
export type LegalPage = LegalDocument & { title: string | null; updated: string | null };

const isTitle = (block: LegalBlock) => block.kind === "heading" && block.level === 1;

export function useLegalPage(markdown: string): LegalPage {
  return useMemo(() => {
    const { preface, sections } = splitLegal(parseLegal(markdown));
    const title = preface.find(isTitle);
    return {
      title: title?.kind === "heading" ? title.text : null,
      preface: title ? preface.filter((block) => block !== title) : preface,
      sections,
      updated: lastUpdatedOf(preface),
    };
  }, [markdown]);
}

export function LegalBody({
  doc,
  page,
  lang,
  level,
  look,
}: {
  doc: LegalDoc;
  page: LegalPage;
  /** The text's language (`?lang`, else the app's). */
  lang: Locale;
  /** The title's level: 1 on desktop, 2 on the phone (its bar holds the h1); the sections one deeper. */
  level: 1 | 2;
  look: LegalLook;
}) {
  const auth = useT("auth");
  const locale = useLocale() as Locale;
  const Title = level === 1 ? "h1" : "h2";
  const tag = level === 1 ? "h2" : "h3";
  const notes = page.preface.filter((block) => block.kind === "quote");
  const rest = page.preface.filter((block) => block.kind !== "quote");
  const classes = { heading: look.heading, note: look.note };
  // The text's title; without one, the page's own word (no new copy).
  const title = page.title ?? auth(doc);
  return (
    <article lang={lang} data-legal={doc} className={look.article}>
      <Title className={look.title} lang={page.title ? undefined : locale}>
        <Inline text={title} />
      </Title>
      {/* Privacy's board subtitle; Terms' ("in plain words") waits for the approved text (plan D3). */}
      {doc === "privacy" ? (
        <p lang={locale} className={look.intro}>
          {auth("legalPage.privacyIntro")}
        </p>
      ) : null}
      {page.updated ? (
        <p lang={locale} data-legal-updated="" className={look.updated}>
          {auth("legalPage.updated", { date: page.updated })}
        </p>
      ) : null}
      <LegalBlocks blocks={notes} tag={tag} classes={classes} />
      <div data-legal-card="" className={look.card}>
        {rest.length > 0 ? (
          <section className={look.section}>
            <LegalBlocks blocks={rest} tag={tag} classes={classes} />
          </section>
        ) : null}
        {page.sections.map((section, index) => {
          const Heading = tag;
          return (
            <section key={index} className={look.section}>
              <Heading className={look.heading}>
                {section.n === null ? null : (
                  <>
                    <span className={look.num}>{section.n}</span>{" "}
                  </>
                )}
                {/* One flex item, whatever marks the title carries. */}
                <span>
                  <Inline text={section.title} />
                </span>
              </Heading>
              <LegalBlocks blocks={section.blocks} tag={tag} classes={classes} />
            </section>
          );
        })}
      </div>
    </article>
  );
}

/** "Questions? We're on Telegram. Chat with us ›": the support chat (`/config`'s Telegram link), in a new tab. */
export function LegalTelegram({ href, look }: { href: string; look: TelegramLook }) {
  const t = useT("auth");
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-telegram=""
      className={`${look.card} focus-ring`}
    >
      <span aria-hidden="true" className={look.mark}>
        <svg viewBox="0 0 24 24">
          <path d="M21 4L3 11l6 2 2 6 3-4 4 3z" fill="currentColor" />
        </svg>
      </span>
      <span className={look.text}>
        <b className={look.title}>{t("legalPage.contactT")}</b>
        <span className={look.cta}>
          {t("legalPage.contactCta")}
          <span aria-hidden="true">&nbsp;›</span>
        </span>
      </span>
    </a>
  );
}

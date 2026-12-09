"use client";

// Help & support on desktop (F99; the owner's board "Desktop · Help & support", 1440 px, from 1024 px), in the help
// pages' layout. The report row, the sheet, the send and every value are HelpScreen's (help-screen.tsx): this body only
// draws them (plan D6). Under the intro: the phone's Report row (the desktop drop page's "Problem with this drop?" opens
// `/help/?code=`, F95), the common questions as the board's accordion (`use-faq.ts`, the phone's questions and rules,
// one open at a time, the first open; the board's break question only with `flags.saferPlay`), and the Telegram card,
// only for an `https:` t.me / telegram.me support link. No search and no Call us (the board).
import type { ApiClient } from "@drop/api";
import { useT } from "@drop/i18n";
import { Button } from "@drop/ui/kit";
import { useId, useState, type ReactNode } from "react";
import { InfoHead, InfoLayout } from "../info-desktop/info-layout";
import styles from "../info-desktop/info.module.css";
import { LOST_PHONE } from "./faq";
import { useFaq } from "./use-faq";

export interface DesktopHelpProps {
  api: ApiClient;
  /** The drop Help was opened from (`?code=`): the fees answer's figures. */
  code: string | null;
  /** `/config`'s `money.demo` (the server's answer): the demo-money question. */
  demoMoney: boolean;
  /** `/config`'s `flags.saferPlay` (the server's answer): the board's break question. */
  saferPlay: boolean;
  /** The Telegram card's link (`telegramHref`), or null: no card, and the intro's Telegram sentence left out. */
  telegram: string | null;
  /** HelpScreen's report row. */
  report: ReactNode;
  /** Signed in: the lost-phone answer opens the report with "My account". */
  onLostPhone: (() => void) | null;
}

export function DesktopHelp(props: DesktopHelpProps) {
  return (
    <InfoLayout page="help">
      <Article {...props} />
    </InfoLayout>
  );
}

function Article({
  api,
  code,
  demoMoney,
  saferPlay,
  telegram,
  report,
  onLostPhone,
}: DesktopHelpProps) {
  const t = useT("help");
  return (
    <>
      <InfoHead
        title={t("desk.title")}
        intro={telegram ? `${t("desk.intro")} ${t("desk.introTelegram")}` : t("desk.intro")}
      />
      <div className={styles.report}>{report}</div>
      <Questions
        api={api}
        code={code}
        demoMoney={demoMoney}
        saferPlay={saferPlay}
        onLostPhone={onLostPhone}
      />
      {telegram ? <TelegramCard href={telegram} /> : null}
    </>
  );
}

type Question = { key: string; question: string; answer: string | null; lostPhone: boolean };

function Questions({
  api,
  code,
  demoMoney,
  saferPlay,
  onLostPhone,
}: Pick<DesktopHelpProps, "api" | "code" | "demoMoney" | "saferPlay" | "onLostPhone">) {
  const t = useT("help");
  const faq = useFaq({ api, query: "", demoMoney, code });
  const questions: Question[] = [
    ...faq.map(({ index, question, answer }) => ({
      key: String(index),
      question,
      answer,
      lostPhone: index === LOST_PHONE,
    })),
    ...(saferPlay
      ? [{ key: "break", question: t("desk.breakQ"), answer: t("desk.breakA"), lostPhone: false }]
      : []),
  ];
  // The board opens the first; one at a time (the phone's rule).
  const [open, setOpen] = useState<string | null>("0");
  const idBase = useId();
  return (
    <ul data-faq="" className={styles.faq}>
      {questions.map(({ key, question, answer, lostPhone }) => {
        const expanded = open === key;
        const answerId = `${idBase}-a${key}`;
        return (
          <li key={key} className={styles.faqItem}>
            <h2>
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={answerId}
                onClick={() => setOpen(expanded ? null : key)}
                className={`${styles.question} focus-ring`}
              >
                {question}
                <span aria-hidden="true" className={styles.sign}>
                  {expanded ? "−" : "+"}
                </span>
              </button>
            </h2>
            <div id={answerId} hidden={!expanded} className={styles.answer}>
              {answer === null ? (
                <span aria-busy="true" className={styles.skeletonLine} />
              ) : (
                <p>{answer}</p>
              )}
              {lostPhone && onLostPhone ? (
                <Button variant="quiet" onClick={onLostPhone} className={styles.answerAction}>
                  {t("lostLink")}
                </Button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function TelegramCard({ href }: { href: string }) {
  const t = useT("help");
  return (
    <div data-telegram="" className={styles.telegram}>
      <span aria-hidden="true" className={styles.telegramMark}>
        <svg width={22} height={22} viewBox="0 0 24 24">
          <path d="M21 4L3 11l6 2 2 6 3-4 4 3z" fill="#FFFFFF" />
          <path d="M9 13l9-6-7 8" fill="#C9E6F7" />
        </svg>
      </span>
      <p className={styles.telegramText}>
        <b className={styles.telegramTitle}>{t("desk.contactT")}</b>
        {t("desk.contactB")}
      </p>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`${styles.whiteButton} focus-ring`}
      >
        {t("desk.contactCta")}
      </a>
    </div>
  );
}

"use client";

// Terms and Privacy on desktop (F111, the owner's boards "Desktop · Terms / Privacy", guest and signed in, 1440 px, from
// 1024 px): under the shell's top bar and above its footer, the sticky side menu (Terms · Privacy · Help & support, the
// current page white with its line, `aria-current="page"`) beside the article up to 820 px: the text's title as the H1,
// the numbered sections in one card (legal-body.tsx, as the phone's), and the Telegram card.
import { useT } from "@drop/i18n";
import { ShellLink } from "../../../shell/shell-link";
import {
  LEGAL_DOCS,
  LegalBody,
  LegalTelegram,
  legalHref,
  legalLook,
  telegramLook,
  useLegalPage,
  useLegalTelegram,
  type LegalScreenProps,
} from "../legal-body";
import styles from "./desktop-legal.module.css";

export function DesktopLegal({ doc, text, asked, api }: LegalScreenProps) {
  const t = useT("auth");
  const page = useLegalPage(text.markdown);
  const telegram = useLegalTelegram(api);
  return (
    <main data-desktop-legal={doc} className={styles.page}>
      <div className={styles.wrap}>
        <nav aria-label={t("legalPage.title")} data-legal-menu="" className={styles.menu}>
          {LEGAL_DOCS.map((one) => (
            <ShellLink
              key={one}
              href={legalHref(one, asked)}
              aria-current={one === doc ? "page" : undefined}
              className={`${styles.menuLink} focus-ring`}
            >
              {t(one)}
            </ShellLink>
          ))}
          <ShellLink href="/help/" className={`${styles.menuLink} focus-ring`}>
            {t("legalPage.help")}
          </ShellLink>
        </nav>
        <div className={styles.column}>
          <LegalBody doc={doc} page={page} lang={text.lang} level={1} look={LOOK} />
          {telegram ? <LegalTelegram href={telegram} look={TELEGRAM} /> : null}
        </div>
      </div>
    </main>
  );
}

/** The body and the Telegram card in the board's desktop sizes (desktop-legal.module.css). */
const LOOK = legalLook(styles);
const TELEGRAM = telegramLook(styles);

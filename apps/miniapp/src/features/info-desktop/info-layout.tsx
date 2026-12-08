"use client";

// The help pages' desktop layout (F99 plan D2; the owner's boards "Desktop · How it works / Fairness / Help & support",
// 1440 px, from 1024 px), in the desktop chunks only: under the shell's top bar and above its footer, the sticky side
// menu (How it works · Fairness · Help & support, the current page ink, `aria-current="page"`) beside the article, up to
// 820 px. The menu's copy is Help's `desk` lines, which this chunk brings to the two pages that don't load Help's; a page
// that does keeps its own whole namespace (with-messages.tsx).
import { WithMessages, useT, type Locale } from "@drop/i18n";
import { messages as help } from "@drop/i18n/messages/help";
import type { ReactNode } from "react";
import { ShellLink } from "../../shell/shell-link";
import styles from "./info.module.css";

export type InfoPage = "how" | "fair" | "help";

const MENU: readonly { page: InfoPage; href: `/${string}` }[] = [
  { page: "how", href: "/how-it-works/" },
  { page: "fair", href: "/fairness/" },
  { page: "help", href: "/help/" },
];

type HelpLines = (typeof help)["en"];
// Typed as the whole namespace (what `WithMessages` takes): a line of Help's outside `desk` is a missing message here.
const pick = (lines: HelpLines) => ({ desk: lines.desk }) as unknown as HelpLines;
const COPY = { help: { en: pick(help.en), am: pick(help.am) } as Record<Locale, HelpLines> };

export function InfoLayout({ page, children }: { page: InfoPage; children: ReactNode }) {
  return (
    <WithMessages add={COPY}>
      <Layout page={page}>{children}</Layout>
    </WithMessages>
  );
}

function Layout({ page, children }: { page: InfoPage; children: ReactNode }) {
  const t = useT("help");
  return (
    <main data-desktop-info={page} className={styles.page}>
      <div className={styles.wrap}>
        <nav aria-label={t("desk.menuL")} data-info-menu="" className={styles.menu}>
          {MENU.map((item) => (
            <ShellLink
              key={item.page}
              href={item.href}
              aria-current={item.page === page ? "page" : undefined}
              className={`${styles.menuLink} focus-ring`}
            >
              {t(`desk.menu.${item.page}`)}
            </ShellLink>
          ))}
        </nav>
        <article className={styles.article}>{children}</article>
      </div>
    </main>
  );
}

/** The page's title and its intro line, as the boards draw them over every article. */
export function InfoHead({ title, intro }: { title: string; intro: ReactNode }) {
  return (
    <>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.intro}>{intro}</p>
    </>
  );
}

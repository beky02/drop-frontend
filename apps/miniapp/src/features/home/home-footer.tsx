"use client";

// The guest Home's footer (docs/drop-handoff-v3/FRONTEND.md §2 item 11; F77): How it works · Fairness · Help · Terms ·
// Privacy, then "18+ only. DROP never asks for your telebirr PIN." Every link is a V2 page.
import { useT } from "@drop/i18n";
import { ShellLink } from "../../shell/shell-link";

const LINKS = [
  ["howT", "/how-it-works/"],
  ["fair", "/fairness/"],
  ["help", "/help/"],
  ["terms", "/legal/terms/"],
  ["privacy", "/legal/privacy/"],
] as const;

export function HomeFooter() {
  const t = useT("home");
  return (
    <footer className="mt-s-9 flex flex-col items-center gap-s-3 pb-s-7">
      <ul className="flex flex-wrap justify-center gap-s-5">
        {LINKS.map(([key, href]) => (
          <li key={key}>
            <ShellLink
              href={href}
              className="inline-flex min-h-tap-min min-w-tap-min items-center justify-center rounded-xs text-body-s font-bold text-link focus-ring"
            >
              {t(key)}
            </ShellLink>
          </li>
        ))}
      </ul>
      <p className="text-center text-caption text-text-3">{t("foot")}</p>
    </footer>
  );
}

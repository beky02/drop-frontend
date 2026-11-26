"use client";

import { WithMessages, useTranslations } from "@drop/i18n";
import { messages as notFound } from "@drop/i18n/messages/notFound";
import { messages as placeholder } from "@drop/i18n/messages/placeholder";
import Link from "next/link";

// Exported as out/404.html, which nginx serves for any unknown path (try_files … =404). A client component, so it
// imports its two small namespaces itself (not ../src/lib/page-messages.ts, which would bundle every page's).
export default function NotFound() {
  return (
    <WithMessages add={{ notFound, placeholder }}>
      <NotFoundScreen />
    </WithMessages>
  );
}

function NotFoundScreen() {
  const t = useTranslations();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 py-6">
      <h1 className="text-display">{t("notFound.title")}</h1>
      <Link href="/" className="inline-flex min-h-12 items-center font-semibold underline">
        {t("placeholder.home")}
      </Link>
    </main>
  );
}

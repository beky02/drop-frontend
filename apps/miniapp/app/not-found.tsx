"use client";

import { useTranslations } from "@drop/i18n";
import Link from "next/link";

// Exported as out/404.html, which nginx serves for any unknown path (try_files … =404).
export default function NotFound() {
  const t = useTranslations();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 py-6">
      <h1 className="text-2xl font-bold">{t("notFound.title")}</h1>
      <Link href="/" className="inline-flex min-h-12 items-center font-semibold underline">
        {t("placeholder.home")}
      </Link>
    </main>
  );
}

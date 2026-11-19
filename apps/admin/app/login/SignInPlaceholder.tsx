"use client";

import { useTranslations } from "@drop/i18n";

/** Stand-in for the admin sign-in (backend admin JWT, F11). */
export function SignInPlaceholder() {
  const t = useTranslations("admin");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <h1 className="text-2xl font-bold">{t("signInTitle")}</h1>
    </main>
  );
}

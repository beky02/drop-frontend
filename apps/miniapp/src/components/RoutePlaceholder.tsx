"use client";

import { useTranslations } from "@drop/i18n";
import { ROUTES, type RoutePath } from "../routes";

type RoutePlaceholderProps = {
  path: RoutePath;
  /** The `?id=` the route was opened with, when it takes one. */
  id?: string | null;
};

/** Stand-in for a screen until its task builds it: the screen's title and its design frames. */
export function RoutePlaceholder({ path, id }: RoutePlaceholderProps) {
  const t = useTranslations("placeholder");
  const route = ROUTES.find((r) => r.path === path);
  if (!route) throw new Error(`Unknown route ${path}`);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-2 px-4 py-6">
      <h1 className="text-2xl font-bold">{t(route.titleKey)}</h1>
      <p className="text-sm text-slate-600" data-testid="route-meta">
        {route.frames.join(" · ")} · {route.task}
      </p>
      {id ? (
        <p className="text-sm text-slate-600" data-testid="route-id">
          {id}
        </p>
      ) : null}
    </main>
  );
}

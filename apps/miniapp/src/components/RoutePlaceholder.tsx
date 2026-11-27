"use client";

import { useTranslations } from "@drop/i18n";
import { ROUTES, type RoutePath } from "../routes";
import { useShellTitle } from "../shell/app-shell";

type RoutePlaceholderProps = {
  path: RoutePath;
  /** The `?id=` the route was opened with, when it takes one. */
  id?: string | null;
};

/** Stand-in for a screen until its task builds it: the screen's title and its design frames. */
export function RoutePlaceholder({ path, id }: RoutePlaceholderProps) {
  const t = useTranslations("placeholder");
  // On Drops, Winners and Me the shell's AppHeader already shows the title as the page's h1 (F24b): one h1 a page.
  const shellTitled = useShellTitle();
  const route = ROUTES.find((r) => r.path === path);
  if (!route) throw new Error(`Unknown route ${path}`);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-2 px-4 py-6">
      {shellTitled ? null : <h1 className="text-display">{t(route.titleKey)}</h1>}
      {/* Developer identifiers (frames, task, id), not copy: Latin, read as English, never translated. */}
      <p className="text-small text-v1-secondary" data-testid="route-meta" lang="en" translate="no">
        {route.frames.join(" · ")} · {route.task}
      </p>
      {id ? (
        <p className="text-small text-v1-secondary" data-testid="route-id" lang="en" translate="no">
          {id}
        </p>
      ) : null}
    </main>
  );
}

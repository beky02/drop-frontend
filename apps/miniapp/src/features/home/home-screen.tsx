"use client";

import { toProblem, type DropsTab, type Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import {
  AlertIcon,
  BOTTOM_NAV_SPACE,
  BalanceChip,
  BottomNav,
  Button,
  DropCard,
  FreeBidsChip,
  States,
  Tabs,
  type CardLinkProps,
  type NavItem,
  type NavLinkProps,
} from "@drop/ui";
import type { UseQueryResult } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useId, useLayoutEffect, useRef, useState } from "react";
import { cardAction } from "./card-action";
import { DropBadge } from "./drop-badge";
import { RecentWinners } from "./recent-winners";
import {
  useDropAlerts,
  useDrops,
  useHomeSession,
  useMe,
  useWallet,
  type DropAlerts,
  type HomeDeps,
} from "./use-home";
import { useSlow } from "./use-slow";

const TABS = ["live", "upcoming", "results"] as const satisfies readonly DropsTab[];

/** The bottom nav's routes (trailing slash: the static export's own paths). */
const NAV: Record<NavItem, `/${string}`> = {
  drops: "/",
  wallet: "/wallet/",
  settings: "/settings/",
};

const isTab = (value: string | null): value is DropsTab =>
  (TABS as readonly string[]).includes(value ?? "");

/**
 * The app's link for the nav and the cards. No prefetch: on 3G the RSC payloads of every card's route would compete
 * with the page's own data (CLAUDE.md rule 10); the route's HTML loads when tapped.
 */
function AppLink({ href, ...props }: NavLinkProps | CardLinkProps) {
  return <Link href={href} prefetch={false} {...props} />;
}

type DropsList = Schemas["DropSummary"][];
type Lists = Record<DropsTab, UseQueryResult<{ items: DropsList }>>;

/**
 * A2 Home (design-spec §3, §4): the balance and free-bid chips, the Live now · Upcoming · Results tabs, a card per
 * drop whose one action names its price or where it goes, the recent winners and the bottom nav. G1 while the
 * session or a tab's first page loads, G2 when a tab is empty, G3 offline. Every number comes from the server.
 */
export function HomeScreen(deps: HomeDeps) {
  const t = useT("home");
  const router = useRouter();
  const lists: Lists = {
    live: useDrops("live", deps),
    upcoming: useDrops("upcoming", deps),
    results: useDrops("results", deps),
  };
  const wallet = useWallet(deps);
  // One alerts action for the page: a tab switch remounts the empty state, never the action (review Q3).
  const alerts = useDropAlerts(deps);

  return (
    <main
      className={`mx-auto flex min-h-dvh max-w-md flex-col bg-paper px-4 pt-4 ${BOTTOM_NAV_SPACE}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h1 className="text-display text-indigo">{t("title")}</h1>
        {wallet.data ? (
          <div className="flex flex-wrap items-center gap-2">
            <BalanceChip
              balanceSantim={wallet.data.balanceSantim}
              onClick={() => router.push("/wallet/")}
            />
            {wallet.data.freeTokens > 0 ? <FreeBidsChip count={wallet.data.freeTokens} /> : null}
          </div>
        ) : null}
      </header>

      <div className="mt-4">
        {/* The tab is read from `?tab=` (static export: useSearchParams needs a Suspense boundary; the exported HTML
            shows the G1 skeleton until the script runs). */}
        <Suspense fallback={<States state="loading" />}>
          <HomeTabs lists={lists} deps={deps} alerts={alerts} />
        </Suspense>
      </div>

      <RecentWinners drops={lists.results.data?.items} />

      <BottomNav current="drops" hrefs={NAV} Link={AppLink} />
    </main>
  );
}

/**
 * The tabs, with the selected one in the URL (`/?tab=upcoming`), so Back from a card's page — or a reload after
 * telebirr — opens the same tab (review Q1). Without `?tab=` Home opens on Live now, or on Upcoming when Live now
 * came back empty: decided once, on the first live answer, so a later refetch never moves the panel (review Q2).
 */
function HomeTabs({ lists, deps, alerts }: { lists: Lists; deps: HomeDeps; alerts: DropAlerts }) {
  const t = useT("home");
  const router = useRouter();
  const param = useSearchParams().get("tab");
  const [opening, setOpening] = useState<DropsTab | null>(null);
  const firstLive = lists.live.data;
  if (opening === null && firstLive) setOpening(firstLive.items.length === 0 ? "upcoming" : "live");
  const tab = isTab(param) ? param : (opening ?? "live");

  return (
    <Tabs
      label={t("title")}
      items={TABS.map((id) => ({ id, label: t(`tabs.${id}`) }))}
      value={tab}
      onChange={(id) => router.replace(`/?tab=${id}`, { scroll: false })}
    >
      <TabPanel key={tab} list={lists[tab]} deps={deps} alerts={alerts} />
    </Tabs>
  );
}

type Card = Schemas["DropSummary"] & NonNullable<ReturnType<typeof cardAction>>;

/** One tab's content: its cards, or the state it is in. A list already shown stays while a refetch fails. */
function TabPanel({
  list,
  deps,
  alerts,
}: {
  list: UseQueryResult<{ items: DropsList }>;
  deps: HomeDeps;
  alerts: DropAlerts;
}) {
  const slow = useSlow(list.isPending);
  const panel = useRef<HTMLDivElement>(null);
  const retried = useRef(false);
  const shown = list.data ? "list" : list.isError ? "error" : "loading";
  // "Try again" worked: its focused button is gone, so focus would fall to the page. Give it to the tab's content
  // instead — only after a retry, and only when focus was lost (review A2).
  useLayoutEffect(() => {
    if (shown !== "list" || !retried.current) return;
    retried.current = false;
    if (document.activeElement === document.body) panel.current?.focus();
  }, [shown]);

  let content;
  if (list.data) {
    const cards = list.data.items.flatMap((drop): Card[] => {
      const action = cardAction(drop);
      return action ? [{ ...drop, ...action }] : [];
    });
    content =
      cards.length > 0 ? <DropList cards={cards} /> : <EmptyTab deps={deps} alerts={alerts} />;
  } else if (list.isError) {
    const retry = () => {
      retried.current = true;
      void list.refetch();
    };
    content =
      toProblem(list.error).code === "NETWORK" ? (
        <States state="offline" onRetry={retry} retryBusy={list.isFetching} />
      ) : (
        <GenericError onRetry={retry} busy={list.isFetching} />
      );
  } else {
    content = <States state="loading" slow={slow} />;
  }
  return (
    <div ref={panel} tabIndex={-1} data-tab-content className="outline-none">
      {content}
    </div>
  );
}

/** A card's badge counts toward something only before the start: no clock icon on a paused or ended drop. */
const counts = (status: Schemas["DropStatus"]) => status === "SCHEDULED" || status === "POSTPONED";

function DropList({ cards }: { cards: Card[] }) {
  return (
    // role="list": Safari drops a list's role when list-style is none.
    <ul role="list" className="flex flex-col gap-3">
      {cards.map((card, index) => (
        <li key={card.id}>
          <DropCard
            name={card.product.name}
            imageUrl={card.product.image}
            badge={<DropBadge drop={card} />}
            badgeIcon={counts(card.status) ? "clock" : "none"}
            live={card.status === "LIVE"}
            joinedCount={card.registeredCount}
            entryFeeSantim={card.entryFeeSantim}
            action={card.action}
            href={card.href}
            Link={AppLink}
            // Straight under the page's h1 (a11y A3).
            headingLevel={2}
            priority={index === 0}
          />
        </li>
      ))}
    </ul>
  );
}

/**
 * G2. "Turn on drop alerts" only with a session and while `/me` says they are off; once the server has them on (its
 * PATCH answer, or `/me`), the button goes and the note in its place says so. A failed save keeps the button and the
 * note says why. The action belongs to the page, so a tab switch while it runs shows it still busy.
 */
function EmptyTab({ deps, alerts }: { deps: HomeDeps; alerts: DropAlerts }) {
  const t = useT("home");
  const router = useRouter();
  const { signedIn } = useHomeSession(deps.session);
  const me = useMe(deps);
  const alertsOn = me.data?.preferences.newDropAlerts === true || alerts.isSuccess;
  const canTurnOn = signedIn && me.data !== undefined && !alertsOn;
  const note = alertsOn ? t("alertsOn") : alerts.isError ? t("alertsError") : undefined;

  return (
    <States
      state="empty"
      onAlerts={canTurnOn ? alerts.turnOn : undefined}
      alertsBusy={alerts.isPending}
      onPractice={() => router.push("/practice/")}
      note={note}
    />
  );
}

/** Any failure but the network (a 5xx, a refused session, a suspended account): say so, offer to try again. */
function GenericError({ onRetry, busy }: { onRetry: () => void; busy: boolean }) {
  const t = useT("common");
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col items-center py-8 text-center">
      <span
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-full bg-outbid-bg text-outbid"
      >
        <AlertIcon className="size-8" />
      </span>
      <h2 id={titleId} className="mt-4 text-title text-indigo">
        {t("errorTitle")}
      </h2>
      <p className="mt-2 text-body text-balance text-text-2">{t("errorBody")}</p>
      <Button className="mt-6" onClick={onRetry} busy={busy} busyLabel={t("busy")}>
        {t("tryAgain")}
      </Button>
    </section>
  );
}

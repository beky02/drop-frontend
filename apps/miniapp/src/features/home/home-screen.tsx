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
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { cardAction } from "./card-action";
import { DropBadge } from "./drop-badge";
import { RecentWinners } from "./recent-winners";
import {
  useDropAlerts,
  useDrops,
  useHomeSession,
  useMe,
  useWallet,
  type HomeDeps,
} from "./use-home";

const TABS = ["live", "upcoming", "results"] as const satisfies readonly DropsTab[];

/** The bottom nav's routes (trailing slash: the static export's own paths). */
const NAV: Record<NavItem, `/${string}`> = {
  drops: "/",
  wallet: "/wallet/",
  settings: "/settings/",
};

/** G1's slow-network note after this long without the first page. */
const SLOW_MS = 3000;

/**
 * The app's link for the nav and the cards. No prefetch: on 3G the RSC payloads of every card's route would compete
 * with the page's own data (CLAUDE.md rule 10); the route's HTML loads when tapped.
 */
function AppLink({ href, ...props }: NavLinkProps | CardLinkProps) {
  return <Link href={href} prefetch={false} {...props} />;
}

type DropsList = Schemas["DropSummary"][];

/**
 * A2 Home (design-spec §3, §4): the balance and free-bid chips, the Live now · Upcoming · Results tabs, a card per
 * drop whose one action names its price or where it goes, the recent winners and the bottom nav. G1 while the
 * session or a tab's first page loads, G2 when a tab is empty, G3 offline. Every number comes from the server.
 */
export function HomeScreen(deps: HomeDeps) {
  const t = useT("home");
  const router = useRouter();
  const lists = {
    live: useDrops("live", deps),
    upcoming: useDrops("upcoming", deps),
    results: useDrops("results", deps),
  };
  const wallet = useWallet(deps);
  // Live now, unless it came back empty: then Upcoming — until the user picks a tab.
  const [chosen, setChosen] = useState<DropsTab | null>(null);
  const tab = chosen ?? (lists.live.data?.items.length === 0 ? "upcoming" : "live");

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
        <Tabs
          label={t("title")}
          items={TABS.map((id) => ({ id, label: t(`tabs.${id}`) }))}
          value={tab}
          onChange={setChosen}
        >
          <TabPanel key={tab} list={lists[tab]} deps={deps} />
        </Tabs>
      </div>

      <RecentWinners drops={lists.results.data?.items} />

      <BottomNav current="drops" hrefs={NAV} Link={AppLink} />
    </main>
  );
}

/** One tab's content: its cards, or the state it is in. A list already shown stays while a refetch fails. */
function TabPanel({ list, deps }: { list: UseQueryResult<{ items: DropsList }>; deps: HomeDeps }) {
  const slow = useSlow(list.isPending);
  if (list.data) {
    const drops = list.data.items.filter((drop) => cardAction(drop) !== null);
    return drops.length > 0 ? <DropList drops={drops} /> : <EmptyTab deps={deps} />;
  }
  if (list.isError) {
    const retry = () => void list.refetch();
    return toProblem(list.error).code === "NETWORK" ? (
      <States state="offline" onRetry={retry} retryBusy={list.isFetching} />
    ) : (
      <GenericError onRetry={retry} busy={list.isFetching} />
    );
  }
  return <States state="loading" slow={slow} />;
}

function DropList({ drops }: { drops: DropsList }) {
  return (
    // role="list": Safari drops a list's role when list-style is none.
    <ul role="list" className="flex flex-col gap-3">
      {drops.map((drop, index) => {
        const { action, href } = cardAction(drop)!;
        return (
          <li key={drop.id}>
            <DropCard
              name={drop.product.name}
              imageUrl={drop.product.image}
              badge={<DropBadge drop={drop} />}
              live={drop.status === "LIVE"}
              joinedCount={drop.registeredCount}
              entryFeeSantim={drop.entryFeeSantim}
              action={action}
              href={href}
              Link={AppLink}
              priority={index === 0}
            />
          </li>
        );
      })}
    </ul>
  );
}

/**
 * G2. "Turn on drop alerts" only with a session and while `/me` says they are off; once the server has them on, the
 * button goes and a status line says so. A failed save keeps the button and says so beside it.
 */
function EmptyTab({ deps }: { deps: HomeDeps }) {
  const t = useT("home");
  const router = useRouter();
  const { signedIn } = useHomeSession(deps.session);
  const me = useMe(deps);
  const alerts = useDropAlerts(deps);
  const alertsOn = me.data?.preferences.newDropAlerts === true || alerts.isSuccess;
  const canTurnOn = signedIn && me.data !== undefined && !alertsOn;

  return (
    <div>
      <States
        state="empty"
        onAlerts={canTurnOn ? alerts.turnOn : undefined}
        alertsBusy={alerts.isPending}
        onPractice={() => router.push("/practice/")}
      />
      {/* Always mounted, so a screen reader reads the line when it appears. */}
      <p role="status" className="-mt-4 text-center text-small text-text-2 empty:hidden">
        {alertsOn ? t("alertsOn") : alerts.isError ? t("alertsError") : null}
      </p>
    </div>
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

/** True once `active` has lasted {@link SLOW_MS} (G1's slow-network note). One timer, cleared when it ends. */
function useSlow(active: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [active]);
  return slow;
}

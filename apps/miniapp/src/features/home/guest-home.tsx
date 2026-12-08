"use client";

// The guest Home's body (docs/drop-handoff-v3/FRONTEND.md §2; F77), under the shell's guest header: the hero's slot
// (F78), Sign up free (the page's one strong button), the links and ticks rows, "Live & coming up", "Start a business"
// (F83's kits), "They tapped last", the vote (F81), the final card and the footer. The "Max ETB 168" tick reads `/config` `defaultDrop` (plan D15): no answer, no
// tick, never a literal.
import { useFormatEtb, useT } from "@drop/i18n";
import { lazy, Suspense } from "react";
import { CheckIcon } from "@drop/ui";
import { Button } from "@drop/ui/kit";
import { PlayIcon, UserPlusIcon } from "./icons";
import { useDefaultDrop } from "../../config/use-default-drop";
import { api as appApi } from "../../lib/api";
import { ShellLink } from "../../shell/shell-link";
import { HomeDropList, type DropList } from "./drop-list";
import { HeroPlaceholder } from "./hero/placeholder";
import { LazyPart } from "./lazy-part";
import type { HomeDeps } from "./home-data";
import { LazyGuestLower } from "./guest-lower-lazy";
import { LazyKitsRow } from "./kits-row-lazy";
import { WinnersStrip } from "./winners-strip";
import { signInHref } from "./sign-in-href";
import { LazyVote } from "./vote/vote-lazy";

const HeroChunk = lazy(() => import("./hero/hero").then((module) => ({ default: module.Hero })));

/**
 * The hero slides (F78) between the header and Sign up free: one height for every slide, so nothing below moves. No
 * slides: no hero, the button row stays (FRONTEND §3.1). Their own chunk (the 290 kB gate: about 7 kB), its place held
 * at the board's height while it loads; a chunk that fails renders nothing and Home stays (LazyPart).
 */
export function HeroSlot(props: {
  live: DropList;
  upcoming: DropList;
  kits: HomeKits;
  deps: HomeDeps;
}) {
  return (
    <LazyPart>
      <Suspense fallback={<HeroPlaceholder />}>
        <HeroChunk {...props} />
      </Suspense>
    </LazyPart>
  );
}

function LinksRow() {
  const t = useT("home");
  return (
    <p className="mt-s-3 flex flex-wrap items-center justify-center gap-x-s-2">
      <ShellLink
        href="/story/?id=how"
        className="inline-flex min-h-tap-min items-center gap-s-2 rounded-xs text-body-l text-link focus-ring"
      >
        <PlayIcon className="size-4" />
        {t("how")}
      </ShellLink>
      <span aria-hidden="true" className="text-muted">
        ·
      </span>
      <ShellLink
        href="/practice/"
        className="inline-flex min-h-tap-min items-center rounded-xs text-body-l text-link focus-ring"
      >
        {t("freePractice")}
      </ShellLink>
    </p>
  );
}

function TicksRow({ api }: { api: HomeDeps["api"] }) {
  const t = useT("home");
  const etb = useFormatEtb();
  const terms = useDefaultDrop(api ?? appApi);
  const max = terms.data?.maxSpendSantim;
  const ticks = [
    t("tick1"),
    ...(max === undefined ? [] : [t("tick2", { max: etb(max) })]),
    t("tick3"),
  ];
  return (
    <ul className="flex flex-wrap justify-center gap-x-s-2 gap-y-s-1 text-caption text-text-3">
      {ticks.map((tick) => (
        <li key={tick} className="inline-flex items-center gap-s-1">
          <CheckIcon className="size-4 text-link" />
          {tick}
        </li>
      ))}
    </ul>
  );
}

/** The kits, split from the same two list reads as the products (kinds.ts; F83 plan D1). */
export type HomeKits = { live: DropList; upcoming: DropList };

export function GuestHome({
  live,
  upcoming,
  kits,
  deps,
}: {
  live: DropList;
  upcoming: DropList;
  kits: HomeKits;
  deps: HomeDeps;
}) {
  const t = useT("home");
  return (
    <>
      <HeroSlot live={live} upcoming={upcoming} kits={kits} deps={deps} />
      {/* 12 px: with the hero's 2 px under its dots (hero.tsx), the board's 14 px from the dots to Sign up free. */}
      <div className="mt-s-5">
        <Button href={signInHref()} icon={<UserPlusIcon />} Link={ShellLink}>
          {t("cta")}
        </Button>
      </div>
      <LinksRow />
      <TicksRow api={deps.api} />
      <HomeDropList
        title={t("liveUp")}
        live={live}
        upcoming={upcoming}
        joinedPending={false}
        guest
        alsoCounted={kits}
      />
      <LazyKitsRow live={kits.live} upcoming={kits.upcoming} guest api={deps.api ?? appApi} />
      <WinnersStrip {...deps} />
      <LazyVote guest deps={deps} />
      <LazyGuestLower live={live.data?.items} />
    </>
  );
}

"use client";

// The guest Home's body (docs/drop-handoff-v3/FRONTEND.md §2; F77), under the shell's guest header: the hero's slot
// (F78), Sign up free (the page's one strong button), the links and ticks rows, "Live & coming up", "They tapped
// last", the final card and the footer. The "Max ETB 168" tick reads `/config` `defaultDrop` (plan D15): no answer, no
// tick, never a literal.
import { useFormatEtb, useT } from "@drop/i18n";
import { CheckIcon } from "@drop/ui";
import { Button, PlayIcon, UserPlusIcon } from "@drop/ui/kit";
import { useDefaultDrop } from "../../config/use-default-drop";
import { api as appApi } from "../../lib/api";
import { ShellLink } from "../../shell/shell-link";
import { HomeDropList, type DropList } from "./drop-list";
import { FinalCard } from "./final-card";
import { HomeFooter } from "./home-footer";
import type { HomeDeps } from "./home-data";
import { signInHref } from "./sign-in-href";
import { WinnersStrip } from "./winners-strip";

/**
 * Where F78's hero slides go: between the header and Sign up free, so nothing below moves when they come. Until then
 * the handoff's "no slides" case: no hero, the button row stays (FRONTEND §3.1; plan D5).
 */
export function HeroSlot() {
  return null;
}

function LinksRow() {
  const t = useT("home");
  return (
    <p className="mt-s-3 flex flex-wrap items-center justify-center gap-x-s-3">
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
    <ul className="flex flex-wrap justify-center gap-x-s-5 gap-y-s-1 text-body-s text-text-3">
      {ticks.map((tick) => (
        <li key={tick} className="inline-flex items-center gap-s-1">
          <CheckIcon className="size-4 text-link" />
          {tick}
        </li>
      ))}
    </ul>
  );
}

export function GuestHome({
  live,
  upcoming,
  deps,
}: {
  live: DropList;
  upcoming: DropList;
  deps: HomeDeps;
}) {
  const t = useT("home");
  return (
    <>
      <HeroSlot />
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
      />
      <WinnersStrip {...deps} />
      <FinalCard live={live.data?.items} />
      <HomeFooter />
    </>
  );
}

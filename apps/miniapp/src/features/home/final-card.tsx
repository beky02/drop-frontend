"use client";

// The guest Home's final card (docs/drop-handoff-v3/FRONTEND.md §2 item 10; F77): white with the mint glow, the FREE
// TO SIGN UP tag, "Ready for / your last tap?" with the mint marker, "No password" and "Nothing hidden", Sign up free,
// and while drops are live "1 drop live now · N bidding" from the live list (plan D8), the count left out under launch
// mode's threshold (F83 plan D4). The sub-line and "One tap ·
// telebirr or Telegram" promise sign-ins phase 1 doesn't offer, so they wait for the owner's Telegram call (plan D7).
import type { Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { Button } from "@drop/ui/kit";
import { KeyOffIcon, ListIcon, SparkleIcon, UserPlusIcon } from "./icons";
import type { ReactNode } from "react";
import { useId } from "react";
import { ShellLink } from "../../shell/shell-link";
import { stillToPlay } from "../drops/ended-statuses";
import { GLOW_MINT, HL_MINT } from "./card-parts";
import { useShowsCount } from "./launch-mode";
import { signInHref } from "./sign-in-href";

function Feature({ icon, title, sub }: { icon: ReactNode; title: string; sub: string }) {
  return (
    <li className="flex min-w-0 flex-col">
      <span
        aria-hidden="true"
        className="flex size-10 items-center justify-center rounded-md bg-mint-soft text-link"
      >
        {icon}
      </span>
      <span className="mt-s-3 text-body-s font-bold text-text">{title}</span>
      <span className="text-caption text-text-3">{sub}</span>
    </li>
  );
}

export type FinalCardProps = { live: Schemas["DropSummary"][] | undefined };

export function FinalCard({ live }: FinalCardProps) {
  const t = useT("home");
  const id = useId();
  const liveDrops = (live ?? []).filter(stillToPlay);
  const bidding = liveDrops.reduce((sum, drop) => sum + drop.registeredCount, 0);
  const shows = useShowsCount();
  return (
    <section
      aria-labelledby={id}
      className="relative mt-s-10 overflow-hidden rounded-v3-card bg-white p-s-7 shadow-card-v3 inset-shadow-ring-1"
    >
      <span aria-hidden="true" className="absolute top-0 right-0 size-56" style={GLOW_MINT} />
      <span className="relative inline-flex h-8 items-center gap-s-2 rounded-pill bg-mint-soft px-s-5 text-caption font-bold text-link">
        <SparkleIcon className="size-4" />
        {t("tag")}
      </span>
      <h2 id={id} className="relative mt-s-5 text-h1 text-text">
        {t("finalA")}
        <br />
        <span style={HL_MINT}>{t("finalB")}</span>
      </h2>
      <ul className="relative mt-s-7 grid grid-cols-2 gap-s-5">
        <Feature icon={<KeyOffIcon />} title={t("f2")} sub={t("f2s")} />
        <Feature icon={<ListIcon />} title={t("f3")} sub={t("f3s")} />
      </ul>
      <div className="relative mt-s-8">
        <Button href={signInHref()} icon={<UserPlusIcon />} Link={ShellLink}>
          {t("cta")}
        </Button>
      </div>
      {liveDrops.length > 0 ? (
        <p className="relative mt-s-5 flex justify-center">
          <span className="inline-flex items-center gap-s-2 rounded-pill bg-paper px-s-6 py-s-2 text-body-s font-bold text-text">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-pill bg-red" />
            {shows(bidding, "LIVE")
              ? t("livePill", { drops: liveDrops.length, count: bidding })
              : t("launch.livePill", { drops: liveDrops.length })}
          </span>
        </p>
      ) : null}
    </section>
  );
}

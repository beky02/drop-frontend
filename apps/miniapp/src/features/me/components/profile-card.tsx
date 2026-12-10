"use client";

// Me's profile card (V2Me §1.2; boards.md): the avatar's initial, the handle, the user's own masked number, how the
// account was proved, the ✎ that opens the rename sheet (F30c), then the stats tiles (balance, drops joined, wins) and the smart button. The number is only
// ever the server's own-number mask, `phoneMaskedOwn` (its first digit and last 3, O15; served since 0.13.26): never
// the 2-digit mask others may see (rule 9).
import type { Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { noBreak } from "@drop/ui";
import type { ReactNode } from "react";
import { ShellLink } from "../../../shell/shell-link";
import { CheckIcon, PencilIcon } from "./me-icons";

type Me = Schemas["Me"];

/**
 * How the account was proved: SMS (phase 1); telebirr KYC only once telebirr login is on (phase 2), else no line. Also
 * the desktop strip's (F104).
 */
export function Verification({ me, telebirrLogin }: { me: Me; telebirrLogin: boolean }) {
  const t = useT("me");
  const text =
    me.verification === "SMS"
      ? t("verification")
      : me.verification === "TELEBIRR_KYC" && telebirrLogin
        ? t("verified")
        : null;
  if (text === null) return null;
  return (
    <span className="flex items-center gap-s-1 text-caption font-bold text-green-text">
      <CheckIcon size={12} />
      {text}
    </span>
  );
}

function Stat({ href, value, label }: { href: string; value: string; label: string }) {
  return (
    <ShellLink
      href={href}
      className="flex min-h-12 min-w-0 flex-col justify-start rounded-box bg-paper px-s-5 py-s-4 text-text focus-ring"
    >
      <span className="text-body-l font-bold whitespace-nowrap tabular-nums">{value}</span>
      <span className="text-micro text-text-3">{label}</span>
    </ShellLink>
  );
}

export function ProfileCard({
  me,
  balanceSantim,
  telebirrLogin,
  demo,
  children,
  onEdit,
}: {
  me: Me;
  /** `GET /wallet`'s balance; `undefined` while it loads (the tile shows a dash, never a made-up amount). */
  balanceSantim: number | undefined;
  telebirrLogin: boolean;
  /** Phase 1's demo money (O30): the balance is labelled so, with the note under the stats. */
  demo: boolean;
  /** The smart button, when one applies. */
  children?: ReactNode;
  /** The ✎ (F30c): opens the rename sheet. */
  onEdit: () => void;
}) {
  const t = useT("me");
  const etb = useFormatEtb();
  const mask = me.phoneMaskedOwn;
  return (
    <section className="mt-s-6 rounded-lg bg-white p-s-7">
      <div className="flex items-center gap-s-5">
        <span
          aria-hidden="true"
          className="flex size-13 shrink-0 items-center justify-center rounded-pill bg-mint text-h3 font-bold text-text"
        >
          {me.handle.slice(0, 1).toUpperCase()}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-v2-title text-text">{me.handle}</span>
          <span lang="en" dir="ltr" className="text-caption text-text-3 tabular-nums">
            {noBreak(mask)}
          </span>
          <Verification me={me} telebirrLogin={telebirrLogin} />
        </div>
        {/* V2Me's edit button at the row's right end: the board's 40 px circle inside a 48 px target (rule 10). */}
        <button
          type="button"
          aria-label={t("editName")}
          aria-haspopup="dialog"
          onClick={onEdit}
          className="flex size-12 shrink-0 items-center justify-center rounded-pill text-text focus-ring"
        >
          <span className="flex size-10 items-center justify-center rounded-pill bg-paper">
            <PencilIcon size={18} />
          </span>
        </button>
      </div>
      <div className="mt-s-6 grid grid-cols-3 gap-s-3">
        <Stat
          href="/me/wallet/"
          value={balanceSantim === undefined ? "–" : noBreak(etb(balanceSantim))}
          label={demo ? t("demo") : t("sBal")}
        />
        {me.stats ? (
          <>
            <Stat href="/me/drops/" value={String(me.stats.dropsJoined)} label={t("sDrops")} />
            <Stat
              href="/me/drops/?tab=finished"
              value={String(me.stats.wins)}
              label={t("sWins", { count: me.stats.wins })}
            />
          </>
        ) : null}
      </div>
      {demo ? <p className="mt-s-3 text-micro text-text-3">{t("demoNote")}</p> : null}
      {children}
    </section>
  );
}

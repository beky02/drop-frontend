"use client";

// Your account on desktop (F104; the owner's board "Desktop · Your account", 1440 px, from 1024 px; its own lazy chunk):
// the title, the profile strip (the avatar, the nickname with its ✎, the user's own masked number and the verified
// line, the three tiles, and the one smart button on the right, mint in every state), then three columns: Play and
// Money | Play safe (safer play only) and Help | Account, Log out and the footer. The same groups, reads and rules as
// the phone page (me-groups.tsx); the sheets open over it from MeScreen.
import type { ApiClient, Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { States, noBreak } from "@drop/ui";
import { avatarInitial } from "@drop/ui/kit";
import { GenericError } from "../../../components/generic-error";
import { useConfig } from "../../../config/use-config";
import type { Session } from "../../../lib/session";
import { WRAP } from "../../../shell/desktop/skeleton-shapes";
import { ShellLink } from "../../../shell/shell-link";
import { PencilIcon } from "../components/me-icons";
import { Verification } from "../components/profile-card";
import {
  AccountGroup,
  Footer,
  HelpGroup,
  LogOut,
  MeSmartButton,
  MoneyGroup,
  PlayGroup,
  SafeGroup,
  useBalance,
} from "../me-groups";
import type { MeState } from "../me-screen";
import styles from "./desktop.module.css";
import { ME_LAYOUT as layout, MeBodySkeleton } from "./me-skeleton";

type Me = Schemas["Me"];

export function DesktopMe({
  state,
  api,
  session,
  onEdit,
}: {
  state: MeState;
  api: ApiClient;
  session: Session;
  onEdit: () => void;
}) {
  const common = useT("common");
  return (
    <div data-desktop-me="" className={layout.page}>
      <main className={WRAP}>
        <h1 className={layout.title}>{common("account")}</h1>
        <Body state={state} api={api} session={session} onEdit={onEdit} />
      </main>
    </div>
  );
}

function Body({
  state,
  api,
  session,
  onEdit,
}: {
  state: MeState;
  api: ApiClient;
  session: Session;
  onEdit: () => void;
}) {
  if (state.kind === "loading") return <MeBodySkeleton />;
  if (state.kind === "failed") {
    return (
      <div className={styles.state}>
        {state.offline ? (
          <States state="offline" onRetry={state.retry} retryBusy={state.busy} />
        ) : (
          <GenericError onRetry={state.retry} busy={state.busy} />
        )}
      </div>
    );
  }
  const { me } = state;
  return (
    <>
      {me ? <Strip me={me} api={api} onEdit={onEdit} /> : null}
      <div className={layout.cols}>
        <div data-me-col="" className={layout.col}>
          {me ? <PlayGroup me={me} /> : null}
          {me ? <MoneyGroup api={api} /> : null}
        </div>
        <div data-me-col="" className={layout.col}>
          {me ? <SafeGroup me={me} api={api} /> : null}
          <HelpGroup />
        </div>
        <div data-me-col="" className={layout.col}>
          <AccountGroup me={me} api={api} session={session} />
          <div className={styles.out}>
            {me ? <LogOut session={session} /> : null}
            <Footer api={api} className="mt-s-2" />
          </div>
        </div>
      </div>
    </>
  );
}

/** The profile strip: who, the three tiles and the smart button (on the right; under the rest when it can't fit). */
function Strip({ me, api, onEdit }: { me: Me; api: ApiClient; onEdit: () => void }) {
  const t = useT("me");
  const etb = useFormatEtb();
  const { flags } = useConfig(api);
  const { balanceSantim, demo } = useBalance(api);
  return (
    <section data-profile-strip="" aria-label={me.handle} className={layout.strip}>
      <div className={styles.row}>
        <div className={styles.who}>
          <span aria-hidden="true" className={styles.avatar}>
            {avatarInitial(me.handle)}
          </span>
          <div className={styles.whoText}>
            <div className={styles.nameRow}>
              <span className={styles.name}>{me.handle}</span>
              {/* The board's 34 px pen inside a 48 px target (rule 10). */}
              <button
                type="button"
                aria-label={t("editName")}
                aria-haspopup="dialog"
                onClick={onEdit}
                className={`${styles.pen} focus-ring`}
              >
                <span className={styles.penCircle}>
                  <PencilIcon size={16} />
                </span>
              </button>
            </div>
            <span lang="en" dir="ltr" className={styles.phone}>
              {noBreak(me.phoneMaskedOwn)}
            </span>
            <Verification me={me} telebirrLogin={flags.telebirrLogin} />
          </div>
        </div>
        <div className={styles.tiles}>
          <Tile
            href="/me/wallet/"
            value={balanceSantim === undefined ? "–" : noBreak(etb(balanceSantim))}
            label={demo ? t("demo") : t("sBal")}
          />
          {me.stats ? (
            <>
              <Tile href="/me/drops/" value={String(me.stats.dropsJoined)} label={t("sDrops")} />
              <Tile
                href="/me/drops/?tab=finished"
                value={String(me.stats.wins)}
                label={t("sWins", { count: me.stats.wins })}
              />
            </>
          ) : null}
        </div>
        <MeSmartButton me={me} api={api} className={styles.smart} />
      </div>
      {demo ? <p className={styles.demoNote}>{t("demoNote")}</p> : null}
    </section>
  );
}

function Tile({ href, value, label }: { href: string; value: string; label: string }) {
  return (
    <ShellLink href={href} className={`${styles.tile} focus-ring`}>
      <span className={styles.tileValue}>{value}</span>
      <span className={styles.tileLabel}>{label}</span>
    </ShellLink>
  );
}

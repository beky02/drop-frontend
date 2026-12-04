"use client";

// H0 Me (the boards V2Me, V2MeStates, V2MeLanguage; F30a) in the shell's titled AppHeader: the profile card with the
// one smart button, then the groups (Play, Money, Play safe while safer play is on, Account with three switches,
// Help), the footer, the language sheet at `?sheet=language` and the rename sheet at `?sheet=handle` (F30c). Every value from the server: `/me`, `/wallet`, My
// drops' active rows and the drop lists (the smart button), `/config` (flags, links). Without a session only what
// needs no account (the language and Help).
import {
  dropsQuery,
  meQuery,
  readOnMountWhenMarked,
  myDropsQuery,
  toProblem,
  walletQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { useFormatEtb, useLocale, useT, type Locale, type LocaleStore } from "@drop/i18n";
import { States, noBreak } from "@drop/ui";
import { RowGroup, RowLink, Skeleton, type KitLinkProps } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { ROUTES } from "../../routes";
import { ShellLink } from "../../shell/shell-link";
import { useDevicePrefs } from "../../state/device-prefs";
import { useToasts } from "../../state/toasts";
import { cheapestOpenFeeSantim } from "../drops/cheapest-fee";
import { withJoined } from "../drops/use-joined";
import { merged } from "../drops/drops-filter";
import { safeLinkHref } from "../../lib/safe-link";
import { LiveSlotsProvider } from "../drops/live-slots";
import { HandleSheet } from "./components/handle-sheet";
import { LanguageSheet } from "./components/language-sheet";
import { LANGUAGE_NAMES } from "./components/language-names";
import {
  BellIcon,
  ChatIcon,
  DropIcon,
  GlobeIcon,
  LogOutIcon,
  PeopleIcon,
  PlayIcon,
  ReceiptIcon,
  ShieldIcon,
  SpeakerIcon,
  TicketIcon,
  TrophyIcon,
  WalletIcon,
} from "./components/me-icons";
import { logOut } from "../../lib/session-gate";
import { ProfileCard } from "./components/profile-card";
import { SmartButtonLink } from "./components/smart-button-link";
import { SwitchRow } from "./components/switch-row";
import { smartButton, waitsOnWinner } from "./smart-button";
import { useSavePreference } from "./use-save-preference";

export interface MeDeps {
  api?: ApiClient;
  session?: Session;
  /** The app's locale store by default (a test passes its page's). */
  store?: LocaleStore;
}

type Me = Schemas["Me"];

/** The Practice row waits for the real practice screen (F35 gives `/practice` its `headingKey`). */
const PRACTICE_READY = ROUTES.some((route) => route.path === "/practice" && "headingKey" in route);

/** The language row opens its sheet in place of /me, and closing replaces it back: one /me in history (review Q7). */
function ReplaceLink({ href, ...props }: KitLinkProps) {
  return <Link href={href} prefetch={false} replace {...props} />;
}

/** The phone sample ("+251 9•• ••• •42") kept on one line inside a sub that may wrap (review D1). */
const keepSample = (text: string) => text.replace(/\+251.*$/, (sample) => noBreak(sample));

function Badge({ tone, children }: { tone: "yellow" | "red"; children: string }) {
  return (
    <span
      className={`inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-pill px-s-3 text-micro font-bold ${
        tone === "yellow" ? "bg-yellow-tint text-yellow-text" : "bg-red text-white"
      }`}
    >
      {children}
    </span>
  );
}

function Footer({ api }: { api: ApiClient }) {
  const t = useT("me");
  const locale = useLocale() as Locale;
  const config = useConfig(api);
  const terms = safeLinkHref(config.consent.termsUrl[locale]);
  const privacy = safeLinkHref(config.consent.privacyUrl[locale]);
  const link = (href: string | null, text: string) =>
    href ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-12 min-w-12 items-center justify-center underline focus-ring"
      >
        {text}
      </a>
    ) : (
      <span>{text}</span>
    );
  return (
    <p className="mt-s-7 flex items-center justify-center gap-s-2 text-micro text-text-3">
      {/* The wordmark, not copy (as the header's logo). */}
      <span>DROP</span>
      <span aria-hidden="true">·</span>
      {link(terms, t("terms"))}
      <span aria-hidden="true">·</span>
      {link(privacy, t("privacy"))}
    </p>
  );
}

/**
 * Log out (the board's row under Help; F33a): this tab signs out at once (`signOut()`: the stored session, the user's
 * data, a new identity) and the session gate takes the user from /me to A1. Its "Lost your phone?" note under it.
 */
function LogOut({ session }: { session: Session }) {
  const t = useT("me");
  return (
    <>
      <button
        type="button"
        // Plain Welcome after it, never a way back to Me (F66a, QA1).
        onClick={() => void logOut(session)}
        className="mt-[14px] flex min-h-[52px] w-full items-center justify-center gap-s-3 rounded-v2-card bg-white text-v2-body font-bold text-red-text inset-shadow-ring-1 focus-ring active:bg-red-tint"
      >
        <LogOutIcon />
        {t("logout")}
      </button>
      {/* The board's note under it, to Help, where F34c answers "Lost your phone?" (the owner, 29 Nov 2026). */}
      <ShellLink
        href="/help/"
        className="mt-s-1 flex min-h-tap-min items-center justify-center text-center text-micro text-text-3 underline underline-offset-2 focus-ring"
      >
        {t("logoutSub")}
      </ShellLink>
    </>
  );
}

/** Account and Help: the groups anyone can use, with or without a session. */
function AccountAndHelp({
  me,
  api,
  session,
}: {
  me: Me | undefined;
  api: ApiClient;
  session: Session;
}) {
  const t = useT("me");
  const locale = useLocale() as Locale;
  const push = useToasts((state) => state.push);
  const failed = () => push({ title: t("saveFailed"), tone: "error" });
  const alerts = useSavePreference("newDropAlerts", { api, session, onError: failed });
  const phone = useSavePreference("showMaskedPhone", { api, session, onError: failed });
  const sound = useDevicePrefs((state) => state.sound);
  const setSound = useDevicePrefs((state) => state.setSound);
  return (
    <>
      <div className="mt-s-8">
        <RowGroup title={t("gAccount")}>
          <RowLink
            icon={<GlobeIcon />}
            title={t("lang")}
            sub={LANGUAGE_NAMES[locale]}
            href="/me/?sheet=language"
            Link={ReplaceLink}
          />
          {me ? (
            <SwitchRow
              icon={<BellIcon />}
              title={t("alerts")}
              checked={me.preferences.newDropAlerts}
              busy={alerts.busy}
              onChange={alerts.save}
            />
          ) : null}
          {me ? (
            <SwitchRow
              icon={<PeopleIcon />}
              title={t("phone")}
              sub={keepSample(t("phoneSub"))}
              checked={me.preferences.showMaskedPhone}
              busy={phone.busy}
              onChange={phone.save}
            />
          ) : null}
          <SwitchRow
            icon={<SpeakerIcon />}
            title={t("sound")}
            checked={sound}
            onChange={setSound}
          />
        </RowGroup>
      </div>
      <div className="mt-s-8">
        <RowGroup title={t("gHelp")}>
          <RowLink icon={<PlayIcon />} title={t("how")} href="/how-it-works/" Link={ShellLink} />
          {PRACTICE_READY ? (
            <RowLink
              icon={<DropIcon />}
              title={t("practice")}
              sub={t("practiceSub")}
              href="/practice/"
              Link={ShellLink}
            />
          ) : null}
          <RowLink
            icon={<ShieldIcon />}
            title={t("fair")}
            sub={t("fairSub")}
            href="/fairness/"
            Link={ShellLink}
          />
          <RowLink
            icon={<ChatIcon />}
            title={t("help")}
            sub={t("helpSub")}
            href="/help/"
            Link={ShellLink}
          />
        </RowGroup>
      </div>
    </>
  );
}

/** The signed-in page: the profile card, its smart button, Play and Money (and Play safe while it's on). */
function Profile({ me, api, onEdit }: { me: Me; api: ApiClient; onEdit: () => void }) {
  const t = useT("me");
  const common = useT("common");
  const etb = useFormatEtb();
  const config = useConfig(api);
  const { flags } = config;
  // The private reads on mount only without an answer or once marked, never because a lifetime ran out (F75b).
  const wallet = useQuery({ ...walletQuery(api), refetchOnMount: readOnMountWhenMarked });
  const active = useQuery({
    ...myDropsQuery(api, "active"),
    refetchOnMount: readOnMountWhenMarked,
  });
  const live = useQuery(dropsQuery(api, "live"));
  const upcoming = useQuery(dropsQuery(api, "upcoming"));
  // Both lists in: a failed one leaves the cheapest open fee unknown, never priced from the other alone (review M3).
  // "Joined" from the user's own active drops (the lists are token-less, F64): without all of them (a failed read, or
  // more than its one page), unknown too.
  const listsKnown =
    live.isSuccess && upcoming.isSuccess && active.isSuccess && active.data.nextCursor === null;
  const waitingOnYou = me.pendingClaim !== null && waitsOnWinner(me.pendingClaim.status);
  const button = smartButton({
    pendingClaim: me.pendingClaim,
    // A failed read is "none": a button that never comes is worse than the next priority.
    activeRows: active.isPending ? undefined : (active.data?.items ?? []),
    balanceSantim: wallet.data?.balanceSantim,
    cheapestFeeSantim: listsKnown
      ? cheapestOpenFeeSantim(
          withJoined(
            { items: merged(live.data.items, upcoming.data.items) },
            { ids: new Set(active.data.items.map((row) => row.dropId)), complete: true },
          ).items,
        )
      : undefined,
    topup: flags.topup,
    demo: config.money.demo,
  });
  // Phase 1: `/config` says the balance is demo money (O30): the tile says so, with the note under it.
  const demo = config.money.demo;
  const balance = wallet.data?.balanceSantim;
  const unread = me.unreadNotifications ?? 0;
  return (
    <>
      <ProfileCard
        me={me}
        balanceSantim={balance}
        telebirrLogin={flags.telebirrLogin}
        demo={demo}
        onEdit={onEdit}
      >
        {button ? <SmartButtonLink button={button} /> : null}
      </ProfileCard>
      <div className="mt-s-8">
        <RowGroup title={t("gPlay")}>
          <RowLink
            icon={<TicketIcon />}
            title={t("myDrops")}
            sub={t("myDropsSub")}
            href="/me/drops/"
            Link={ShellLink}
          />
          <RowLink
            icon={<TrophyIcon />}
            title={t("myWins")}
            // "1 prize to claim" and the badge only while the claim waits on the winner (F30e, 0.13.26).
            sub={waitingOnYou ? t("myWinsSub") : undefined}
            badge={waitingOnYou ? <Badge tone="yellow">1</Badge> : undefined}
            href="/me/drops/?tab=finished"
            Link={ShellLink}
          />
          <RowLink
            icon={<BellIcon />}
            title={t("notif")}
            sub={t("notifSub")}
            badge={unread > 0 ? <Badge tone="red">{String(unread)}</Badge> : undefined}
            href="/me/notifications/"
            Link={ShellLink}
          />
        </RowGroup>
      </div>
      <div className="mt-s-8">
        <RowGroup title={t("gMoney")}>
          <RowLink
            icon={<WalletIcon />}
            title={common("nav.wallet")}
            sub={
              demo && balance !== undefined
                ? t("walletSub", { balance: noBreak(etb(balance)) })
                : undefined
            }
            href="/me/wallet/"
            Link={ShellLink}
          />
          <RowLink
            icon={<ReceiptIcon />}
            title={t("tx")}
            sub={t("txSub")}
            href="/me/transactions/"
            Link={ShellLink}
          />
        </RowGroup>
      </div>
      {flags.saferPlay ? (
        <div className="mt-s-8">
          <RowGroup title={t("gSafe")}>
            <RowLink
              icon={<ShieldIcon />}
              title={t("limits")}
              sub={t("limitsSub", { limit: noBreak(etb(me.limits.dailyLimitSantim)) })}
              href="/me/limits/"
              Link={ShellLink}
            />
          </RowGroup>
        </div>
      ) : null}
    </>
  );
}

function MeBody({ api, session, store }: Required<Omit<MeDeps, "store">> & Pick<MeDeps, "store">) {
  const common = useT("common");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { settled, signedIn } = useSettledSession(session);
  const me = useQuery({
    ...meQuery(api),
    refetchOnMount: readOnMountWhenMarked,
    enabled: signedIn,
  });

  let body;
  if (!settled || (signedIn && me.isPending)) {
    body = (
      <div className="mt-s-6 flex flex-col gap-s-7" aria-busy="true">
        <Skeleton variant="card" count={1} />
        <Skeleton variant="row" count={3} />
      </div>
    );
  } else if (signedIn && !me.data) {
    const retry = () => void me.refetch();
    body = (
      <div className="mt-s-9">
        {toProblem(me.error).code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={me.isFetching} />
        ) : (
          <GenericError onRetry={retry} busy={me.isFetching} />
        )}
      </div>
    );
  } else {
    body = (
      <>
        {me.data ? (
          <Profile me={me.data} api={api} onEdit={() => router.replace("/me/?sheet=handle")} />
        ) : null}
        <AccountAndHelp me={me.data} api={api} session={session} />
        {me.data ? <LogOut session={session} /> : null}
        <Footer api={api} />
      </>
    );
  }

  return (
    <main className="mx-auto flex max-w-md flex-col px-page-x pt-s-2 pb-s-7">
      {/* The profile's first load failing, read out once, politely (as Home and Drops). */}
      <p role="status" className="sr-only">
        {signedIn && me.isError && !me.data ? common("errorTitle") : ""}
      </p>
      {body}
      {/* The rename sheet (F30c), only with the profile it renames: signed out, `?sheet=handle` opens nothing. */}
      {me.data ? (
        <HandleSheet
          open={params.get("sheet") === "handle"}
          onClose={() => router.replace(pathname)}
          me={me.data}
          api={api}
          session={session}
        />
      ) : null}
      <LanguageSheet
        open={params.get("sheet") === "language"}
        onClose={() => router.replace(pathname)}
        api={api}
        session={session}
        {...(store ? { store } : {})}
      />
    </main>
  );
}

export function MeScreen({ api = appApi, session = appSession, store }: MeDeps) {
  return (
    <LiveSlotsProvider>
      <Suspense fallback={null}>
        <MeBody api={api} session={session} store={store} />
      </Suspense>
    </LiveSlotsProvider>
  );
}

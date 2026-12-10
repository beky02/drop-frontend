"use client";

// Me's groups and parts, shared by the phone page (me-screen.tsx) and the desktop "Your account" (desktop/, F104): the
// smart button's step, Play, Money, Play safe (only while safer play is on: phase 1 hides it, rule 12), Account (the
// language, three switches, Prize delivery while a claim is open), Help, Log out and the footer. Every value is the
// server's: `/me`, `/wallet`, My drops' active rows and the drop lists (the smart button), `/config` (flags, links).
import {
  dropsQuery,
  myDropsQuery,
  readOnMountWhenMarked,
  walletQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { useFormatEtb, useLocale, useT, type Locale } from "@drop/i18n";
import { noBreak } from "@drop/ui";
import { RowGroup, RowLink, type KitLinkProps } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useConfig } from "../../config/use-config";
import { dropHref } from "../../lib/links";
import { safeLinkHref } from "../../lib/safe-link";
import type { Session } from "../../lib/session";
import { logOut } from "../../lib/session-gate";
import { ROUTES } from "../../routes";
import { ShellLink } from "../../shell/shell-link";
import { useDevicePrefs } from "../../state/device-prefs";
import { useToasts } from "../../state/toasts";
import { cheapestOpenFeeSantim } from "../drops/cheapest-fee";
import { merged } from "../drops/drops-filter";
import { withJoined } from "../drops/use-joined";
import { LANGUAGE_NAMES } from "./components/language-names";
import {
  BellIcon,
  ChatIcon,
  DropIcon,
  GlobeIcon,
  LogOutIcon,
  PauseIcon,
  PeopleIcon,
  PlayIcon,
  ReceiptIcon,
  ShieldIcon,
  SpeakerIcon,
  TicketIcon,
  TrophyIcon,
  TruckIcon,
  WalletIcon,
} from "./components/me-icons";
import { SmartButtonLink } from "./components/smart-button-link";
import { SwitchRow } from "./components/switch-row";
import { smartButton, waitsOnWinner } from "./smart-button";
import { useSavePreference } from "./use-save-preference";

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

/**
 * `GET /wallet`'s balance (`undefined` while it loads: a dash, never a made-up amount) and `/config`'s demo money. The
 * private read on mount only without an answer or once marked, never because a lifetime ran out (F75b).
 */
export function useBalance(api: ApiClient) {
  const config = useConfig(api);
  const wallet = useQuery({ ...walletQuery(api), refetchOnMount: readOnMountWhenMarked });
  return { balanceSantim: wallet.data?.balanceSantim, demo: config.money.demo };
}

/** The claim waits on the winner (F30e, 0.13.26): My wins says "1 prize to claim" with its badge. */
export const waitingOnYou = (me: Me) =>
  me.pendingClaim !== null && waitsOnWinner(me.pendingClaim.status);

/** The one smart button (the owner's phase-1 order), or nothing; `className` places it (the desktop strip's right). */
export function MeSmartButton({
  me,
  api,
  className,
}: {
  me: Me;
  api: ApiClient;
  className?: string;
}) {
  const config = useConfig(api);
  const { balanceSantim } = useBalance(api);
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
  const button = smartButton({
    pendingClaim: me.pendingClaim,
    // A failed read is "none": a button that never comes is worse than the next priority.
    activeRows: active.isPending ? undefined : (active.data?.items ?? []),
    balanceSantim,
    cheapestFeeSantim: listsKnown
      ? cheapestOpenFeeSantim(
          withJoined(
            { items: merged(live.data.items, upcoming.data.items) },
            { ids: new Set(active.data.items.map((row) => row.dropId)), complete: true },
          ).items,
        )
      : undefined,
    topup: config.flags.topup,
    demo: config.money.demo,
  });
  return button ? <SmartButtonLink button={button} className={className} /> : null;
}

/** Play: My drops, My wins (to My drops' Finished section), Notifications. */
export function PlayGroup({ me }: { me: Me }) {
  const t = useT("me");
  const waiting = waitingOnYou(me);
  const unread = me.unreadNotifications ?? 0;
  return (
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
        sub={waiting ? t("myWinsSub") : undefined}
        badge={waiting ? <Badge tone="yellow">1</Badge> : undefined}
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
  );
}

/** Money: the wallet ("Wallet & top up" only while top-ups are on: phase 1 hides them) and Transactions. */
export function MoneyGroup({ api }: { api: ApiClient }) {
  const t = useT("me");
  const common = useT("common");
  const etb = useFormatEtb();
  const { flags } = useConfig(api);
  const { balanceSantim, demo } = useBalance(api);
  return (
    <RowGroup title={t("gMoney")}>
      <RowLink
        icon={<WalletIcon />}
        title={flags.topup ? t("walletTop") : common("nav.wallet")}
        // Phase 1: `/config` says the balance is demo money (O30): the row says so.
        sub={
          demo && balanceSantim !== undefined
            ? t("walletSub", { balance: noBreak(etb(balanceSantim)) })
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
  );
}

/**
 * Play safe, only while safer play is on (rule 12; null otherwise): My limits with the day's limit and what was spent
 * today (`Me.limits`, the server's), and Take a break, both to the limits page. No Reality check: 0.13.47 has no page or
 * setting for it (F104 plan D10).
 */
export function SafeGroup({ me, api }: { me: Me; api: ApiClient }) {
  const t = useT("me");
  const etb = useFormatEtb();
  const { flags } = useConfig(api);
  if (!flags.saferPlay) return null;
  return (
    <RowGroup title={t("gSafe")}>
      <RowLink
        icon={<ShieldIcon />}
        title={t("limits")}
        sub={t("limitsUsed", {
          limit: noBreak(etb(me.limits.dailyLimitSantim)),
          used: noBreak(etb(me.limits.todaySpentSantim)),
        })}
        href="/me/limits/"
        Link={ShellLink}
      />
      <RowLink
        icon={<PauseIcon />}
        title={t("break")}
        sub={t("breakSub")}
        href="/me/limits/"
        Link={ShellLink}
      />
    </RowGroup>
  );
}

/**
 * Account: the language (its sheet), the two account switches (only with a profile), the phone's sound, and Prize
 * delivery while a claim is open (`Me.pendingClaim`), to the claim flow as the smart button's Claim; its sub is the
 * prize (the delivery name and phone are the claim pages', not read here).
 */
export function AccountGroup({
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
  const claim = me?.pendingClaim ?? null;
  const claimHref = claim ? dropHref("/claim", { id: claim.dropId, code: claim.code }) : null;
  return (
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
      <SwitchRow icon={<SpeakerIcon />} title={t("sound")} checked={sound} onChange={setSound} />
      {claim && claimHref ? (
        <RowLink
          icon={<TruckIcon />}
          title={t("prize")}
          sub={claim.productName}
          href={claimHref}
          Link={ShellLink}
        />
      ) : null}
    </RowGroup>
  );
}

/** Help: How it works, the practice drop (once it exists), Fairness, Help & support. */
export function HelpGroup() {
  const t = useT("me");
  return (
    <RowGroup title={t("gHelp")}>
      <RowLink
        icon={<PlayIcon />}
        title={t("how")}
        sub={t("howSub")}
        href="/how-it-works/"
        Link={ShellLink}
      />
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
  );
}

/**
 * Log out (the board's row under Help; F33a): this tab signs out at once (`signOut()`: the stored session, the user's
 * data, a new identity) and the session gate takes the user from /me to A1. Its "Lost your phone?" note under it.
 */
export function LogOut({ session }: { session: Session }) {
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

/** DROP · Terms · Privacy (no app version exists: F104 plan D11). */
export function Footer({ api, className = "mt-s-7" }: { api: ApiClient; className?: string }) {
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
    <p className={`flex items-center justify-center gap-s-2 text-micro text-text-3 ${className}`}>
      {/* The wordmark, not copy (as the header's logo). */}
      <span>DROP</span>
      <span aria-hidden="true">·</span>
      {link(terms, t("terms"))}
      <span aria-hidden="true">·</span>
      {link(privacy, t("privacy"))}
    </p>
  );
}

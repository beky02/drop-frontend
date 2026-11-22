"use client";

import {
  dropQuery,
  meQuery,
  newIdempotencyKey,
  queryKeys,
  toProblem,
  walletQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import type { TelebirrBridge } from "@drop/telebirr";
import {
  ACTION_BAR_SPACE,
  ActionBar,
  Button,
  ChevronLeftIcon,
  ShareIcon,
  States,
  Toast,
  ToastSlot,
  buttonClass,
  noBreak,
  useNow,
} from "@drop/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { DropBadge } from "../../components/drop-badge";
import { GenericError } from "../../components/generic-error";
import { useActingAs } from "../../lib/acting-as";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import type { JoinKeyStore } from "../join/join-key";
import { JoinSheet } from "../join/join-sheets";
import { presetFor } from "../join/preset";
import { viewAfterJoinError, type JoinView } from "../join/join-view";
import { useJoin, type JoinCallbacks } from "../join/use-join";
import { useSmsReminders } from "../join/use-sms-reminders";
import { pendingTopups as appPendingTopups, type PendingTopups } from "../topup/pending-topup";
import { checkTopup, useTopup } from "../topup/use-topup";
import { detailCta, type DetailCta } from "./cta";
import { DetailContent } from "./detail-content";
import { useShareDrop } from "./use-share";

export interface DetailDeps {
  api?: ApiClient;
  session?: Session;
  /** Where the join's key is kept (the app: this tab's sessionStorage). */
  keys?: JoinKeyStore;
  /** Where a top-up telebirr may still pay is kept (the app: this tab's sessionStorage). */
  topups?: PendingTopups;
  loadBridge?: () => Promise<TelebirrBridge>;
  /** The top-up's polling (the app: 1 s × 60). */
  pollMs?: number;
  pollLimit?: number;
}

/** The contract's `DropId` is a UUID: anything else is not fetched (it would only answer 422). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** How long the share toast stays. */
const TOAST_MS = 4000;

/**
 * `/drop?id=` (static export: the id is a query param, read with `useSearchParams` inside `<Suspense>`). The exported
 * HTML shows the loading state with the page's sr-only heading until the script runs.
 */
export function DetailRoute(deps: DetailDeps) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <DetailFromUrl {...deps} />
    </Suspense>
  );
}

function DetailFromUrl(deps: DetailDeps) {
  const id = useSearchParams().get("id");
  // Another drop is another page: nothing of this one's join carries over.
  return <DropDetailScreen key={id ?? ""} id={id} {...deps} />;
}

/** Where Back goes: the Home tab the drop is listed on (Home keeps its tab in the URL; 0.5.0: POSTPONED is a result). */
function backFor(status: Schemas["DropStatus"]) {
  switch (status) {
    case "SCHEDULED":
    case "DRAFT":
      return "/?tab=upcoming";
    case "LIVE":
    case "PAUSED":
      return "/?tab=live";
    default:
      return "/?tab=results";
  }
}

/**
 * The page around every state: the top bar (back · the drop's time badge · share) and, until the drop's own name is
 * the heading, an sr-only `h1` (the exported HTML and every read state have one).
 */
function Shell({
  back = "/",
  badge,
  onShare,
  heading,
  bar,
  children,
}: {
  back?: string;
  badge?: ReactNode;
  onShare?: () => void;
  /** An sr-only h1, for states that don't show the product's name. */
  heading?: ReactNode;
  bar?: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <main
      className={`mx-auto flex min-h-dvh max-w-md flex-col bg-paper px-4 ${bar ? ACTION_BAR_SPACE : "pb-6"}`}
    >
      <header className="flex min-h-14 items-center justify-between gap-2">
        <Link
          href={back}
          prefetch={false}
          aria-label={t("common.back")}
          className="-ml-3 flex size-12 shrink-0 items-center justify-center rounded-full text-indigo focus-visible:outline-2 focus-visible:outline-indigo"
        >
          <ChevronLeftIcon className="size-6" />
        </Link>
        <p className="min-w-0 text-center text-small font-bold text-indigo">{badge}</p>
        {onShare ? (
          <button
            type="button"
            aria-label={t("detail.share")}
            onClick={onShare}
            className="-mr-3 flex size-12 shrink-0 items-center justify-center rounded-full text-indigo focus-visible:outline-2 focus-visible:outline-indigo"
          >
            <ShareIcon className="size-6" />
          </button>
        ) : (
          <span aria-hidden="true" className="-mr-3 size-12 shrink-0" />
        )}
      </header>
      {heading ? <h1 className="sr-only">{heading}</h1> : null}
      {children}
      {bar}
    </main>
  );
}

function DetailLoading() {
  const t = useT();
  return (
    <Shell heading={t("detail.title")}>
      <States state="loading" count={1} />
    </Shell>
  );
}

/** No such drop (a 404, a 422, an id that isn't one): nothing to show but the way to other drops. */
function NotFound() {
  const t = useT();
  return (
    <section className="flex flex-col items-center gap-6 py-8 text-center">
      <h2 className="text-title text-indigo">{t("detail.notFound")}</h2>
      <Link href="/?tab=upcoming" prefetch={false} className={buttonClass({})}>
        {t("states.nextDrops")}
      </Link>
    </section>
  );
}

/**
 * A3 Detail (design-spec §4): reads `GET /drops/{dropId}` once the session has settled (with a token the answer says
 * `isRegistered`). G1 while it loads, G3 when it got no answer, "not available" for a 404 or an id that isn't a UUID,
 * the generic error otherwise; a drop already shown stays while a refetch fails.
 */
export function DropDetailScreen({ id, ...deps }: { id: string | null } & DetailDeps) {
  const { api = appApi, session = appSession } = deps;
  const t = useT();
  const { settled, signedIn } = useSettledSession(session);
  const valid = id !== null && UUID.test(id);
  const drop = useQuery({ ...dropQuery(api, id ?? "", signedIn), enabled: settled && valid });

  if (!valid) {
    return (
      <Shell heading={t("detail.title")}>
        <NotFound />
      </Shell>
    );
  }
  if (drop.data) return <DropDetail drop={drop.data} signedIn={signedIn} deps={deps} />;
  if (drop.isError) {
    const code = toProblem(drop.error).code;
    const retry = () => void drop.refetch();
    return (
      <Shell heading={t("detail.title")}>
        {code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={drop.isFetching} />
        ) : code === "NOT_FOUND" || code === "VALIDATION" ? (
          <NotFound />
        ) : (
          <GenericError onRetry={retry} busy={drop.isFetching} />
        )}
      </Shell>
    );
  }
  return <DetailLoading />;
}

/**
 * One drop and its join (plan decisions 1–12). The join, the top-up and their keys belong to this page, not to a sheet:
 * the button stays busy through a 429's wait, and the same key goes on every resend, "Try again" and the re-join after
 * a top-up. Which sheet or page shows comes from the server's answers only (`JoinView`).
 */
function DropDetail({
  drop,
  signedIn,
  deps,
}: {
  drop: Schemas["DropDetail"];
  signedIn: boolean;
  deps: DetailDeps;
}) {
  const {
    api = appApi,
    session = appSession,
    keys,
    topups: pending = appPendingTopups,
    loadBridge,
    pollMs,
    pollLimit,
  } = deps;
  const t = useT();
  const router = useRouter();
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  // `/me` changes only through the app's own writes, which invalidate it.
  const me = useQuery({ ...meQuery(api), enabled: signedIn, staleTime: Infinity });
  const queryClient = useQueryClient();
  const acting = useActingAs(session);
  const join = useJoin(drop.id, { api, keys, session });
  const topup = useTopup({ api, loadBridge, pollMs, pollLimit });
  const sms = useSmsReminders({ api, session });
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const share = useShareDrop(drop.id, { api, enabled: signedIn });
  const [view, setView] = useState<JoinView>({ view: "none" });
  const [joinClosed, setJoinClosed] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [toast, setToast] = useState<"copied" | "failed" | null>(null);
  // The shared ticker: only so "Joining opens …" turns into the join when the time comes (phone's clock, request 010).
  // It is null only in the exported HTML and the hydration render, which never reach here (a drop has loaded); were it
  // null, the bar would offer the join — the server decides on the tap either way.
  const now = useNow(10_000);
  const cta = detailCta(drop, { signedIn, nowMs: now ?? Number.POSITIVE_INFINITY, joinClosed });
  const id = encodeURIComponent(drop.id);
  const fee = drop.entryFeeSantim;

  useEffect(() => {
    if (cta.kind === "ended") router.replace(`/drop/result/?id=${id}`);
  }, [cta.kind, id, router]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  // A join's answer that replaces the drop with a page (G3, the generic error, G6, G5): the sheet and the bar that
  // opened it are gone, so that page takes focus (review A1).
  const pageRef = useRef<HTMLDivElement>(null);
  const focusPage = useRef(false);
  const answer: JoinCallbacks = {
    onSuccess: () => setView({ view: "joined" }),
    onError: (error) => {
      if (toProblem(error).code === "JOIN_CLOSED") setJoinClosed(true);
      const next = viewAfterJoinError(error);
      focusPage.current = true;
      // Back in A4b with an order telebirr may still pay (after a reload too): its button checks that order.
      const kept = pending.get();
      setView(
        next.view === "low" && kept
          ? { ...next, amountSantim: kept.amountSantim, note: "pending" }
          : next,
      );
    },
  };
  const pay = () => join.join(answer);
  const lowBusy = preparing || topup.isPending || join.isPending;

  /**
   * A4b's button and G4's retry. Never two orders telebirr may both pay (review M1):
   * 1. An order left PENDING (kept for the whole wallet, across drops and reloads) is looked at first — PAID: the join with its kept key;
   *    FAILED or EXPIRED: G4, whose retry may start a new one; still PENDING (or no answer): the note again, nothing new.
   * 2. Otherwise the wallet is read: unreadable → nothing is started (review Q3); it already covers the fee → A4, which
   *    says what will happen (review M2).
   * 3. Then a new top-up with its own key; PAID → the join with the join's kept key.
   *
   * It is the tap's (F04c K4): after the check and after the wallet read it goes no further if this screen is gone or
   * the session handed over. What the check said about the kept order is recorded either way.
   */
  const topUpAndJoin = async (low: Extract<JoinView, { view: "low" }>) => {
    if (lowBusy) return;
    const here = () => mounted.current && acting.current();
    setPreparing(true);
    let kept = pending.get();
    // "Check again", but the order it named was released meanwhile, by a check this screen didn't make.
    const staleNote = !kept && low.note === "pending";
    let order: Awaited<ReturnType<typeof checkTopup>> | null = null;
    if (kept) {
      try {
        order = await checkTopup(api, kept.orderId, acting);
        if (order.status === "PAID" || order.status === "FAILED" || order.status === "EXPIRED") {
          pending.clear();
        }
        // Also when this screen is gone: the one now showing reads the new balance and puts the price on its button.
        if (order.status === "PAID") {
          void queryClient.invalidateQueries({ queryKey: queryKeys.wallet });
        }
      } catch (error) {
        // A 404: not this user's order (contract request 007), so it no longer holds the button. No answer: still pending.
        if (toProblem(error).code === "NOT_FOUND") {
          pending.clear();
          kept = null;
        }
      }
      if (!here()) return;
    }
    if (kept) {
      if (order?.status === "PAID") {
        setPreparing(false);
        return pay();
      }
      if (order?.status === "FAILED" || order?.status === "EXPIRED") {
        setPreparing(false);
        return setView({
          view: "paymentFailed",
          amountSantim: kept.amountSantim,
          shortfallSantim: low.shortfallSantim,
        });
      }
      const fresh = await wallet.refetch();
      setPreparing(false);
      if (fresh.isSuccess && fresh.data.balanceSantim >= fee) return setView({ view: "pay" });
      return setView({ ...low, amountSantim: kept.amountSantim, note: "pending" });
    }
    const fresh = await wallet.refetch();
    if (!here()) return;
    setPreparing(false);
    if (!fresh.isSuccess) return setView({ ...low, note: "topupError" });
    if (fresh.data.balanceSantim >= fee) return setView({ view: "pay" });
    // A button without an amount never starts a payment (rule 7): show the priced one, for a tap of its own.
    if (staleNote) {
      return setView({ ...low, amountSantim: presetFor(low.shortfallSantim), note: undefined });
    }
    topup.mutate(
      { key: newIdempotencyKey(), amountSantim: low.amountSantim, as: acting },
      {
        onSuccess: ({ order, sheet }) => {
          if (order.status === "PAID") return pay();
          if (order.status === "FAILED" || order.status === "EXPIRED") {
            return setView({
              view: "paymentFailed",
              amountSantim: low.amountSantim,
              shortfallSantim: low.shortfallSantim,
            });
          }
          // Still PENDING. A cancelled sheet took no PIN: nothing to wait for, a new tap may start a new order. Any
          // other sheet may yet be paid: keep the order, and the button checks it from now on.
          if (sheet === "cancelled") return setView({ ...low, note: undefined });
          pending.set({ orderId: order.id, amountSantim: low.amountSantim });
          setView({ ...low, note: "pending" });
        },
        onError: () => setView({ ...low, note: "topupError" }),
      },
    );
  };

  const close = () => setView({ view: "none" });
  /** A sheet whose opener is gone hands focus back to the bar's current button or link (review A2, A3). */
  const barFocus = () =>
    document.querySelector<HTMLElement>("[data-action-bar] a, [data-action-bar] button");
  const toLimits = () => router.push("/settings/limits/");
  const onShare = signedIn
    ? () =>
        void share().then((outcome) => {
          if (outcome === "copied" || outcome === "failed") setToast(outcome);
        })
    : undefined;

  // The pages a join's answer leads to, in place of the drop: no new join can start from them.
  const page =
    view.view === "offline" ? (
      <States
        state="offline"
        onRetry={() => join.retry(answer)}
        retryBusy={join.isPending}
        retryAmountSantim={fee > 0 ? fee : undefined}
      />
    ) : view.view === "unknown" ? (
      <GenericError
        body={t("join.errorBody")}
        onRetry={() => join.retry(answer)}
        busy={join.isPending}
        retryAmountSantim={fee}
      />
    ) : view.view === "onBreak" ? (
      // No server clock outside the live room: G6 without its countdown (contract request 010).
      <States state="onBreak" breakUntil={null} serverOffsetMs={0} onLimits={toLimits} />
    ) : cta.kind === "closed" ? (
      <States
        state="joinClosed"
        onWatch={() => router.push(`/drop/live/?id=${id}`)}
        onUpcoming={() => router.push("/?tab=upcoming")}
      />
    ) : cta.kind === "ended" ? (
      <States state="loading" count={1} />
    ) : null;

  const pageShown = page !== null;
  useEffect(() => {
    if (!pageShown || !focusPage.current) return;
    focusPage.current = false;
    // Only when focus was lost with the sheet, never taken from where the user put it (Home's A2 pattern).
    const active = document.activeElement;
    if (!active || active === document.body || !active.isConnected) pageRef.current?.focus();
  }, [pageShown]);

  // A4b turns back into A4 once the server's balance covers the fee (a late top-up), unless a top-up is running.
  const covered =
    view.view === "low" &&
    !lowBusy &&
    wallet.data !== undefined &&
    wallet.data.balanceSantim >= fee;
  const sheetView =
    covered || view.view === "pay"
      ? { view: "pay" as const, note: view.view === "pay" ? view.note : undefined }
      : view.view === "low" || view.view === "joined"
        ? view
        : null;

  return (
    <Shell
      back={backFor(drop.status)}
      badge={<DropBadge drop={drop} />}
      onShare={onShare}
      heading={page ? drop.product.name : undefined}
      bar={
        page ? undefined : (
          <ActionBar>
            <DetailBar cta={cta} drop={drop} onJoin={() => setView({ view: "pay" })} />
          </ActionBar>
        )
      }
    >
      {page ? (
        <div ref={pageRef} tabIndex={-1} className="outline-none">
          {page}
        </div>
      ) : (
        <DetailContent drop={drop} />
      )}

      {sheetView && !page ? (
        <JoinSheet
          drop={drop}
          view={sheetView}
          wallet={wallet.data}
          me={me.data}
          payBusy={join.isPending}
          lowBusy={lowBusy}
          sms={sms}
          onPay={pay}
          onLimits={toLimits}
          onAmount={(amountSantim) =>
            view.view === "low" && setView({ ...view, amountSantim, note: undefined })
          }
          onTopUp={() => view.view === "low" && void topUpAndJoin(view)}
          onWaiting={() => router.push(`/drop/wait/?id=${id}`)}
          onOther={() => router.push("/?tab=upcoming")}
          onClose={close}
          returnFocus={barFocus}
        />
      ) : null}
      {view.view === "paymentFailed" ? (
        <States
          state="paymentFailed"
          open
          onClose={close}
          returnFocus={barFocus}
          amountSantim={view.amountSantim}
          retryBusy={lowBusy}
          onRetry={() =>
            void topUpAndJoin({
              view: "low",
              amountSantim: view.amountSantim,
              shortfallSantim: view.shortfallSantim,
            })
          }
          onChangeAmount={() =>
            setView({
              view: "low",
              amountSantim: view.amountSantim,
              shortfallSantim: view.shortfallSantim,
            })
          }
        />
      ) : null}

      <ToastSlot className="fixed inset-x-4 bottom-44 z-20 mx-auto max-w-md">
        {toast ? (
          <Toast
            tone={toast === "copied" ? "success" : "info"}
            title={toast === "copied" ? t("detail.copied") : t("detail.shareFailed")}
          />
        ) : null}
      </ToastSlot>
    </Shell>
  );
}

/** The pinned bar's content by state (plan decision 1): the priced join, when joining opens, the waiting room, … */
function DetailBar({
  cta,
  drop,
  onJoin,
}: {
  cta: DetailCta;
  drop: Schemas["DropDetail"];
  onJoin: () => void;
}) {
  const t = useT();
  const etb = useFormatEtb();
  const formatDate = useFormatDate();
  const id = encodeURIComponent(drop.id);
  const line = "text-center text-small text-balance text-text-2";
  switch (cta.kind) {
    case "join": {
      // A date and time never split across the line ("2:51" / "AM").
      const time = noBreak(formatDate(drop.registrationClosesAt, "startsAt"));
      return (
        <>
          <Button onClick={onJoin}>
            {cta.feeSantim === 0
              ? t("detail.ctaFree")
              : t("detail.cta", { fee: etb(cta.feeSantim) })}
          </Button>
          <p className={line}>
            {cta.feeSantim === 0 ? t("detail.closesFree", { time }) : t("detail.closes", { time })}
          </p>
        </>
      );
    }
    case "opensAt":
      return (
        <p className="py-3 text-center text-body font-bold text-indigo">
          {t("detail.opensAt", { time: noBreak(formatDate(cta.at, "startsAt")) })}
        </p>
      );
    case "joined":
      return (
        <Link href={`/drop/wait/?id=${id}`} prefetch={false} className={buttonClass({})}>
          {t("join.toWaiting")}
        </Link>
      );
    case "postponed":
      return (
        <>
          <p className="text-center text-body font-bold text-indigo">{t("detail.postponed")}</p>
          <Link
            href="/?tab=upcoming"
            prefetch={false}
            className={buttonClass({ variant: "secondary", size: "md" })}
          >
            {t("states.nextDrops")}
          </Link>
        </>
      );
    case "signIn":
      return <p className="py-3 text-center text-body text-text-2">{t("detail.openInTelebirr")}</p>;
    case "closed":
    case "ended":
      return null;
  }
}

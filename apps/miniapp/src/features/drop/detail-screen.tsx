"use client";

import {
  dropQuery,
  meQuery,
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
import { useRouter } from "next/navigation";
import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { DropBadge } from "../../components/drop-badge";
import { GenericError } from "../../components/generic-error";
import { useActingAs } from "../../lib/acting-as";
import { answerBy, deadlineIn, type Deadline } from "../../lib/answer-by";
import { api as appApi, session as appSession } from "../../lib/api";
import { ownerOf } from "../../lib/owner";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import type { JoinKeys } from "../join/join-key";
import { JoinSheet } from "../join/join-sheets";
import { viewAfterJoinError, type JoinView } from "../join/join-view";
import { useJoin, type JoinCallbacks } from "../join/use-join";
import { useSmsReminders } from "../join/use-sms-reminders";
import {
  pendingTopups as appPendingTopups,
  type PendingTopup,
  type PendingTopups,
} from "../topup/pending-topup";
import { TOPUP_MAX_WAIT_MS, checkTopup, endsOrder, useTopup } from "../topup/use-topup";
import { TOPUP_MAX_SANTIM, chipFor, chipsWithin, topupLimit } from "../topup/amounts";
import { A4B_PRESETS_SANTIM } from "../join/preset";
import { useJoined, withJoinedDrop } from "../drops/use-joined";
import { detailCta, type DetailCta } from "./cta";
import { DetailContent } from "./detail-content";
import { useShareDrop } from "./use-share";
import { useV1DropId } from "../../lib/use-drop-id";

export interface DetailDeps {
  api?: ApiClient;
  session?: Session;
  /** Where the join's key is kept (the app: this tab's sessionStorage). */
  keys?: JoinKeys;
  /** Where a top-up telebirr may still pay is kept (the app: this tab's sessionStorage). */
  topups?: PendingTopups;
  loadBridge?: () => Promise<TelebirrBridge>;
  /** The top-up's polling (the app: 1 s × 60). */
  pollMs?: number;
  pollLimit?: number;
  /** The longest wait for the server before telebirr's sheet, and after it (the app: a minute). */
  maxWaitMs?: number;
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
  const id = useV1DropId();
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
        <p className="min-w-0 text-center text-caption font-bold text-indigo">{badge}</p>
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
      <h2 className="text-v2-title text-indigo">{t("detail.notFound")}</h2>
      <Link href="/?tab=upcoming" prefetch={false} className={buttonClass({})}>
        {t("states.nextDrops")}
      </Link>
    </section>
  );
}

/**
 * A3 Detail (design-spec §4): reads `GET /drops/{dropId}` once the session has settled (token-less since B31: "joined"
 * from the user's own `/me/drops`, which the page waits for, F64). G1 while it loads, G3 when it got no answer, "not available" for a 404 or an id that isn't a UUID,
 * the generic error otherwise; a drop already shown stays while a refetch fails.
 */
export function DropDetailScreen({ id, ...deps }: { id: string | null } & DetailDeps) {
  const { api = appApi, session = appSession } = deps;
  const t = useT();
  const { settled, signedIn } = useSettledSession(session);
  const valid = id !== null && UUID.test(id);
  const drop = useQuery({ ...dropQuery(api, id ?? ""), enabled: settled && valid });
  const joined = useJoined({ api, session });
  const data = drop.data;
  const { ids, complete } = joined;
  const mine = useMemo(
    () => (data ? withJoinedDrop(data, { ids, complete }) : data),
    [data, ids, complete],
  );

  if (!valid) {
    return (
      <Shell heading={t("detail.title")}>
        <NotFound />
      </Shell>
    );
  }
  if (mine && !joined.pending) return <DropDetail drop={mine} signedIn={signedIn} deps={deps} />;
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

type LowView = Extract<JoinView, { view: "low" }>;
/** What A4b's button does, or is doing: only look at an order, or top up this amount. */
interface LowAction {
  check: boolean;
  amountSantim: number;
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
    maxWaitMs = TOPUP_MAX_WAIT_MS,
  } = deps;
  const t = useT();
  const router = useRouter();
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  // `/me` changes only through the app's own writes, which invalidate it.
  const me = useQuery({ ...meQuery(api), enabled: signedIn, staleTime: Infinity });
  const queryClient = useQueryClient();
  const acting = useActingAs(session);
  const join = useJoin(drop.id, { api, keys, session, maxWaitMs });
  const topup = useTopup({ api, loadBridge, pollMs, pollLimit, maxWaitMs });
  const sms = useSmsReminders({ api, session });
  const mounted = useRef(false);
  /** A page (G5, the result's loading…) took the sheet's place: no telebirr sheet opens over it (money M5). */
  const replaced = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const share = useShareDrop(drop, { api });
  const [view, setView] = useState<JoinView>({ view: "none" });
  const [joinClosed, setJoinClosed] = useState(false);
  /** This screen's check or top-up, before the top-up itself runs. */
  const [preparing, setPreparing] = useState<LowAction | null>(null);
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
      const { code } = toProblem(error);
      if (code === "JOIN_CLOSED") setJoinClosed(true);
      // G6 reads the break's or the exclusion's end from `/me` too, which a refused join may have outdated.
      if (code === "ON_BREAK" || code === "EXCLUDED")
        void queryClient.invalidateQueries({ queryKey: queryKeys.me });
      focusPage.current = true;
      setView(viewAfterJoinError(error));
    },
  };
  const pay = () => join.join(answer);

  // A4b's label, amount and handler come from the order itself, kept or running, never from a copy of it in `view`
  // (F04d D2), and only its owner's.
  const owner = signedIn ? me.data?.userId : undefined;
  const own = owner ? pending.of(owner) : null;
  const record = useSyncExternalStore(
    pending.subscribe,
    () => own?.record() ?? null,
    () => null,
  );
  const kept = record && "orderId" in record ? record : null;
  // Only a create locks another screen (D3): once there is a sheet, the order is the guard.
  const creating = record && "key" in record && topup.isSending(record.key) ? record : null;
  const lowBusy = preparing !== null || topup.isPending || creating !== null || join.isPending;
  const action: LowAction | null =
    preparing ??
    (topup.isPending
      ? { check: false, amountSantim: topup.variables.amountSantim }
      : creating
        ? { check: false, amountSantim: creating.amountSantim }
        : kept
          ? { check: true, amountSantim: kept.amountSantim }
          : null);
  /** The tap's screen and identity still hold (F04c K4). */
  const here = () => mounted.current && acting.current();

  /** The wallet as the server says by `until`, else null. */
  const readWallet = async (until: Deadline) => {
    try {
      const fresh = await answerBy(until, async () => {
        // Never join a read that left before this tap or before a PAID (money M3): a first load isn't replaced by
        // `refetch` alone.
        await queryClient.cancelQueries({ queryKey: queryKeys.wallet });
        return wallet.refetch();
      });
      return fresh.isSuccess ? fresh.data : null;
    } catch {
      // One that never answers would hold the next tap's read too. The next identity's is left alone.
      if (here()) void queryClient.cancelQueries({ queryKey: queryKeys.wallet });
      return null;
    }
  };

  /**
   * "Check again", the button without an amount (rule 7): it has no way to order, open telebirr's sheet or join.
   * PAID → A4 with the price (Q2); FAILED or EXPIRED → G4, whose priced retry may order again (contract request 014);
   * a 404, not this user's order (request 007) → the priced button (Q1); anything else keeps the order.
   * What the server said about the order is recorded even if this screen is gone by then.
   */
  const checkAgain = async (low: LowView, order: PendingTopup) => {
    if (lowBusy || !own) return;
    const until = deadlineIn(maxWaitMs);
    setPreparing({ check: true, amountSantim: order.amountSantim });
    let status: Schemas["TopupOrder"]["status"] | "gone" | null = null;
    try {
      const look = await answerBy(until, (signal) =>
        checkTopup(api, order.orderId, acting, signal),
      );
      status = look.status;
    } catch (error) {
      if (toProblem(error).code === "NOT_FOUND") status = "gone";
    }
    if (status === "gone" || (status && endsOrder(status))) own.release(order.orderId);
    // An ended order no longer holds its amount of the room (review Q2). PAID and a 404 read the wallet below.
    if (status === "FAILED" || status === "EXPIRED") {
      void queryClient.invalidateQueries({ queryKey: queryKeys.wallet });
    }
    if (!here()) {
      // The screen now showing reads the new balance and puts the price on its button. This one reads it below.
      if (status === "PAID") void queryClient.invalidateQueries({ queryKey: queryKeys.wallet });
      return;
    }
    if (status === "FAILED" || status === "EXPIRED") {
      setPreparing(null);
      return setView({
        view: "paymentFailed",
        amountSantim: order.amountSantim,
        shortfallSantim: low.shortfallSantim,
      });
    }
    const fresh = await readWallet(until);
    if (!here()) return;
    setPreparing(null);
    const covers = fresh ? fresh.balanceSantim >= fee : status === "PAID";
    if (covers) return setView({ view: "pay" });
    setView({ ...low, note: undefined });
  };

  /**
   * The priced button, A4b's and G4's retry: a top-up of exactly the amount shown, or nothing.
   * 1. Whose it is and the balance: unreadable → nothing is started (review Q3); covered → A4 (review M2).
   * 2. An order kept meanwhile → nothing new: the button now reads "Check again".
   * 3. The create is written down, or nothing is sent (Q5). Then the top-up; PAID while this screen shows → the join
   *    with the join's kept key.
   */
  const topUpAndJoin = async (low: LowView) => {
    if (lowBusy) return;
    const until = deadlineIn(maxWaitMs);
    const { amountSantim } = low;
    setPreparing({ check: false, amountSantim });
    const [whose, fresh] = await Promise.all([
      ownerOf(queryClient, api, acting, until).catch(() => null),
      readWallet(until),
    ]);
    if (!here()) return;
    setPreparing(null);
    if (fresh && fresh.balanceSantim >= fee) return setView({ view: "pay" });
    if (!whose || !fresh) return setView({ ...low, note: "topupError" });
    const topups = pending.of(whose);
    if (topups.get()) return setView({ ...low, note: undefined });
    const sending = topups.opening();
    if (sending && topup.isSending(sending.key)) return;
    const key = topups.begin(amountSantim);
    if (!key) return setView({ ...low, note: "topupError" });
    topup.mutate(
      {
        key,
        amountSantim,
        as: acting,
        pending: topups,
        onScreen: () => mounted.current && !replaced.current,
        until,
      },
      {
        onSuccess: ({ order }) => {
          if (!here()) return;
          if (order.status === "PAID") return pay();
          if (order.status === "FAILED" || order.status === "EXPIRED") {
            return setView({
              view: "paymentFailed",
              amountSantim,
              shortfallSantim: low.shortfallSantim,
            });
          }
          // Still PENDING: kept, and the button checks it. A cancelled sheet released it: the priced button.
          setView({ ...low, note: undefined });
        },
        // BALANCE_CAP: the room moved (`useTopup` reads the wallet again), and A4b says what fits.
        onError: (error) =>
          setView({
            ...low,
            note: toProblem(error).code === "BALANCE_CAP" ? "topupCap" : "topupError",
          }),
      },
    );
  };

  const close = () => setView({ view: "none" });
  /** A sheet whose opener is gone hands focus back to the bar's current button or link (review A2, A3). */
  const barFocus = () =>
    document.querySelector<HTMLElement>("[data-action-bar] a, [data-action-bar] button");
  const toLimits = () => router.push("/me/limits/");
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
        retryBusy={join.isPending || join.retryHeld}
        retryAmountSantim={fee > 0 ? fee : undefined}
      />
    ) : view.view === "unknown" ? (
      <GenericError
        body={t("join.errorBody")}
        onRetry={() => join.retry(answer)}
        busy={join.isPending || join.retryHeld}
        retryAmountSantim={fee}
      />
    ) : view.view === "onBreak" ? (
      // No server clock outside the live room: G6's end as a date and time in Addis (contract request 010, F10a D2).
      <States
        state="onBreak"
        breakUntil={
          view.excluded
            ? (me.data?.excludedUntil ?? null)
            : (view.breakUntil ?? me.data?.breakUntil ?? null)
        }
        excluded={view.excluded}
        serverOffsetMs={null}
        onLimits={toLimits}
      />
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
    replaced.current = pageShown;
  }, [pageShown]);
  useEffect(() => {
    if (!pageShown || !focusPage.current) return;
    focusPage.current = false;
    // Only when focus was lost with the sheet, never taken from where the user put it (Home's A2 pattern).
    const active = document.activeElement;
    if (!active || active === document.body || !active.isConnected) pageRef.current?.focus();
  }, [pageShown]);

  // A4b's chips within the server's room (contract: a preset never above it; F07b gate Q4 c). Before `/wallet` answers
  // the server's 409 still guards it. The chosen chip, else the one for the shortfall: one amount for the label and
  // the tap, so the button never orders what it doesn't show.
  const roomSantim = wallet.data ? topupLimit(wallet.data.topupRoomSantim) : TOPUP_MAX_SANTIM;
  // A room under the shortfall can't take a top-up that joins: none is offered (contract: "at least max(100,
  // shortfallSantim) … If the room is less than that minimum, don't offer a new top-up"; review M2).
  const lowShortfall = view.view === "low" ? (view.shortfallSantim ?? 0) : 0;
  const lowChips = roomSantim < lowShortfall ? [] : chipsWithin(A4B_PRESETS_SANTIM, roomSantim);
  const lowAmount =
    view.view !== "low"
      ? null
      : lowChips.includes(view.amountSantim)
        ? view.amountSantim
        : chipFor(view.shortfallSantim, lowChips);

  // A4b turns back into A4 once the server's balance covers the fee (a late top-up), unless a top-up is running.
  const covered =
    view.view === "low" &&
    !lowBusy &&
    wallet.data !== undefined &&
    wallet.data.balanceSantim >= fee;
  const sheetView =
    covered || view.view === "pay"
      ? { view: "pay" as const, note: view.view === "pay" ? view.note : undefined }
      : view.view === "low"
        ? { ...view, amountSantim: action?.amountSantim ?? lowAmount ?? view.amountSantim }
        : view.view === "joined"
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
          lowChips={lowChips}
          roomSantim={roomSantim}
          checkOnly={action?.check === true}
          // Only this screen's own top-up goes on to join (Q2, Q3).
          joinsAfter={action?.check !== true && (creating === null || topup.isPending)}
          sms={sms}
          onPay={() => {
            // An auto-covered A4 is A4 from the tap: its sending mustn't flip it back to A4b (M22).
            if (view.view !== "pay") setView({ view: "pay" });
            pay();
          }}
          onLimits={toLimits}
          onAmount={(amountSantim) =>
            view.view === "low" && setView({ ...view, amountSantim, note: undefined })
          }
          onTopUp={() => {
            // What this render's label said: "Check again" only checks, a priced label orders that amount.
            if (view.view !== "low") return;
            if (action?.check && kept) void checkAgain(view, kept);
            else if (!action && lowAmount !== null)
              void topUpAndJoin({ ...view, amountSantim: lowAmount });
          }}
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
  const line = "text-center text-caption text-balance text-text-3";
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
        <p className="py-3 text-center text-v2-para font-bold text-indigo">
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
          <p className="text-center text-v2-para font-bold text-indigo">{t("detail.postponed")}</p>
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
      return (
        <p className="py-3 text-center text-v2-para text-text-3">{t("detail.openInTelebirr")}</p>
      );
    case "closed":
    case "ended":
      return null;
  }
}

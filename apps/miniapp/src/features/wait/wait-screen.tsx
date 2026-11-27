"use client";

import {
  dropMeQuery,
  dropQuery,
  meQuery,
  queryKeys,
  toProblem,
  walletQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { useLiveDrop, useLiveResync, type LiveDrop } from "@drop/live";
import {
  Button,
  ChevronLeftIcon,
  ProductRow,
  SheetRows,
  StartCountdown,
  States,
  Switch,
  buttonClass,
  noBreak,
} from "@drop/ui";
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import { reloadPage } from "../../lib/reload";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { useV1DropId } from "../../lib/use-drop-id";
import { useSmsReminders } from "../join/use-sms-reminders";
import { TopupSheet } from "../topup/topup-sheet";
import type { TopupFlowDeps } from "../topup/use-topup-flow";
import { RoomBoundary } from "../live/room-boundary";
import { useRoomUser } from "../live/use-room-user";
import type { UserState } from "../live/user-state";
import { waitLeaveFor } from "./leave-for";
import { readiness } from "./readiness";

export interface WaitDeps {
  api?: ApiClient;
  session?: Session;
  /** The top-up sheet's bridge, kept orders and polling (the app's by default). */
  topup?: Omit<TopupFlowDeps, "api" | "session">;
}
type Deps = Required<Omit<WaitDeps, "topup">> & Pick<WaitDeps, "topup">;

/** The contract's `DropId` is a UUID: anything else is neither fetched nor followed. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Back goes to the Home tab a scheduled drop is listed on (as Detail's Back, plan D10). */
const BACK = "/?tab=upcoming";

/**
 * `/drop/wait?id=` (static export: the id is a query param, read with `useSearchParams` inside `<Suspense>`). The
 * exported HTML shows the loading state with the page's heading until the script runs.
 */
export function WaitRoute(deps: WaitDeps) {
  return (
    <Suspense fallback={<WaitLoading />}>
      <WaitFromUrl {...deps} />
    </Suspense>
  );
}

/** The sign-in error with Try again, which signs in again (the live socket follows a session). */
function NoSession({ session }: { session: Session }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  return (
    <GenericError
      body={t("session.errorBody")}
      busy={busy}
      onRetry={() => {
        setBusy(true);
        void session.retry().finally(() => setBusy(false));
      }}
    />
  );
}

function WaitFromUrl(deps: WaitDeps) {
  // F21c's one reader of the drop in the URL (F23a): "" is a drop that isn't available (a `?code=` until F25).
  const id = useV1DropId();
  // Another drop is another waiting room: nothing of this one's state carries over.
  return <WaitScreen key={id ?? ""} dropId={id} {...deps} />;
}

/**
 * B1 (design-spec §4, plan D1–D11): the page from `GET /drops/{id}`, refined by the live socket — its status and
 * count win, its server offset runs the countdown, its `you` feeds the readiness card. Nothing on it charges.
 */
export function WaitScreen({
  dropId,
  api = appApi,
  session = appSession,
  topup,
}: { dropId: string | null } & WaitDeps) {
  if (dropId === null || !UUID.test(dropId)) {
    return (
      <Shell>
        <NotFound />
      </Shell>
    );
  }
  return <WaitGate dropId={dropId} api={api} session={session} topup={topup} />;
}

/**
 * Whether the query had a successful answer since this component mounted: its `dataUpdateCount` grew. A failed fetch
 * doesn't count (TanStack keeps the old data on an error), nor does what the cache held before.
 */
function useAnsweredHere(queryKey: QueryKey): boolean {
  const client = useQueryClient();
  const [atMount] = useState(() => client.getQueryState(queryKey)?.dataUpdateCount ?? 0);
  return (client.getQueryState(queryKey)?.dataUpdateCount ?? 0) > atMount;
}

/**
 * Decides what shows: the waiting room, a read state, or nothing but the way out (plan D3, D4). Once it leaves it
 * never shows the waiting room again, whatever arrives before the next page (AC 2).
 */
function WaitGate({ dropId, api, session, topup }: { dropId: string } & Deps) {
  const router = useRouter();
  const { settled, signedIn } = useSettledSession(session);
  const drop = useQuery({ ...dropQuery(api, dropId, signedIn), enabled: settled });
  const dropMe = useQuery({ ...dropMeQuery(api, dropId), enabled: signedIn });
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  // REST says SCHEDULED and not registered: that `sub` gets lifecycle messages only (0.13.0), no snapshot to wait for.
  const dropMeHere = useAnsweredHere(queryKeys.dropMe(dropId));
  const lifecycleOnly =
    drop.data?.status === "SCHEDULED" && dropMeHere && dropMe.data?.isRegistered === false;
  const live = useLiveDrop(dropId, { lifecycleOnly });
  const resync = useLiveResync(dropId);
  // Started here, not in the waiting room below: `/wallet` and `/me` go out with the drop's read, not after it (perf P3).
  const room = useRoomUser(dropId, live, { api, session });
  // REST's word only once it answered *for this page*: a cached answer can be from before the join (the live room's,
  // watching), the join's refetch may still be on its way, and a failed refetch keeps the old data (money M1, quality Q1).
  const walletHere = useAnsweredHere(queryKeys.wallet);

  const snapshot = live.snapshot;
  const status = live.status ?? drop.data?.status ?? null;
  const registeredNow = dropMeHere ? dropMe.data?.isRegistered : undefined;
  // D4: not registered only when every source that answered says so (outside telebirr nobody is), and only once the
  // drop's status is known, so a started drop's room comes first (live-clock L2).
  const restSaysNot = signedIn ? registeredNow === false : settled;
  const notRegistered =
    status !== null && restSaysNot && (snapshot === null || !snapshot.isRegistered);
  const target =
    waitLeaveFor({ status, end: live.end }, dropId) ??
    (notRegistered ? `/drop/?id=${dropId}` : null);
  // The card's user: the socket's `you`, or REST's once both its reads answered for this page and say joined.
  const user = room.user;
  const cardUser =
    user !== null && user.isRegistered && (user.source === "you" || (dropMeHere && walletHere))
      ? user
      : null;

  // Sticky: from the render that decides to leave, the waiting room is gone for good (AC 2's "no flash").
  const [leaving, setLeaving] = useState<string | null>(null);
  if (target !== null && target !== leaving) setLeaving(target);
  const replaced = useRef<string | null>(null);
  useEffect(() => {
    if (leaving === null || replaced.current === leaving) return;
    replaced.current = leaving; // once per target, however often this runs (AC 2's "once")
    router.replace(leaving);
  }, [leaving, router]);

  // D5: the socket gives the lobby (0.13.0), or a non-player's snapshot (before B21), while REST says joined (joined
  // meanwhile): ask it again for the room, once per visit.
  const resynced = useRef(false);
  const askAgain =
    (live.mode === "lobby" || snapshot?.isRegistered === false) && registeredNow === true;
  useEffect(() => {
    if (!askAgain || resynced.current) return;
    resynced.current = true;
    resync();
  }, [askAgain, resync]);

  if (leaving !== null) return <Leaving toLive={leaving.startsWith("/drop/live/")} />;
  if (live.stopped === "noSession") {
    // No session, so no live ticket (0.13.0, F23 Q2): the sign-in error; Try again signs in again.
    return (
      <Shell>
        <NoSession session={session} />
      </Shell>
    );
  }
  if (live.stopped === "notFound") {
    return (
      <Shell>
        <NotFound focusTitle />
      </Shell>
    );
  }
  if (live.stopped === "replaced") {
    // 4409: the server closed this connection and the contract says not to reconnect, so no `started` can come.
    return (
      <Shell>
        <GenericError
          busy={false}
          focusTitle
          onRetry={() => {
            if (navigator.onLine) reloadPage();
          }}
        />
      </Shell>
    );
  }
  if (drop.data) {
    return (
      <WaitingRoom
        drop={drop.data}
        live={live}
        dropId={dropId}
        user={cardUser}
        userFailed={room.failed}
        onUserRetry={room.retry}
        userRetrying={room.retrying}
        // A top-up has no live event: the socket is asked again for `you` (contract; plan D7).
        onPaid={resync}
        api={api}
        session={session}
        topup={topup}
      />
    );
  }
  if (drop.isError) {
    const code = toProblem(drop.error).code;
    const retry = () => void drop.refetch();
    return (
      <Shell>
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
  return <WaitLoading />;
}

/** The page around every state: Back and the visible `h1`. */
function Shell({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper px-4 pb-6">
      <header className="grid min-h-14 grid-cols-[3rem_minmax(0,1fr)_3rem] items-center gap-2">
        <Link
          href={BACK}
          prefetch={false}
          aria-label={t("common.back")}
          className="-ml-3 flex size-12 items-center justify-center rounded-full text-indigo focus-visible:outline-2 focus-visible:outline-indigo"
        >
          <ChevronLeftIcon className="size-6" />
        </Link>
        <h1 className="text-center text-title text-indigo">{t("wait.title")}</h1>
        <span aria-hidden="true" />
      </header>
      {children}
    </main>
  );
}

function WaitLoading() {
  return (
    <Shell>
      <States state="loading" count={1} />
    </Shell>
  );
}

/**
 * On the way out (AC 2): nothing of the waiting room. On the way to the live room it is the live room's own loading
 * state (its sr-only heading, the skeleton), so the next page takes over without a change.
 */
function Leaving({ toLive }: { toLive: boolean }) {
  const t = useT();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper px-4 pb-6">
      <div className="min-h-13" />
      <h1 className="sr-only">{toLive ? t("live.roomTitle") : t("wait.title")}</h1>
      <States state="loading" count={1} />
    </main>
  );
}

/** No such drop (a 404, a 422, an id that isn't one, the socket's NOT_FOUND). */
function NotFound({ focusTitle = false }: { focusTitle?: boolean }) {
  const t = useT();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusTitle) heading.current?.focus({ preventScroll: true });
  }, [focusTitle]);
  return (
    <section className="flex flex-col items-center gap-6 py-8 text-center">
      <h2
        ref={heading}
        tabIndex={focusTitle ? -1 : undefined}
        className="text-title text-indigo outline-none"
      >
        {t("detail.notFound")}
      </h2>
      <Link href={BACK} prefetch={false} className={buttonClass({ variant: "text", size: "md" })}>
        {t("states.nextDrops")}
      </Link>
    </section>
  );
}

/** B1 itself: the product, the countdown and count, the readiness card, the SMS switch. */
function WaitingRoom({
  drop,
  live,
  dropId,
  user,
  userFailed,
  onUserRetry,
  userRetrying,
  onPaid,
  api,
  session,
  topup,
}: {
  drop: Schemas["DropDetail"];
  live: LiveDrop;
  dropId: string;
  /** The user's state for the card, from the server for this page (WaitGate), or null while it isn't. */
  user: UserState | null;
  userFailed: boolean;
  onUserRetry: () => void;
  userRetrying: boolean;
  onPaid: () => void;
} & Deps) {
  const t = useT();
  const router = useRouter();
  const formatDate = useFormatDate();
  const { signedIn } = useSettledSession(session);
  // The socket's state wins where it has one (plan D1): the count moves with `registered`.
  const snapshot = live.snapshot;
  const startAt = snapshot?.startAt ?? drop.startAt;
  const count = snapshot?.registeredCount ?? drop.registeredCount;
  const rules = snapshot ?? drop;
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  const sms = useSmsReminders({ api, session });
  const smsOn = sms.saved ?? me.data?.preferences.smsReminders;
  /** B2 over the waiting room, opened from the card with what it says is missing (gate Q1). */
  const [topupFor, setTopupFor] = useState<number | null>(null);
  // The user waits here for minutes: have the live room's page ready, so the start isn't a fetch on 3G (perf P1).
  useEffect(() => {
    router.prefetch(`/drop/live/?id=${dropId}`);
  }, [router, dropId]);

  return (
    <Shell>
      <div data-waiting className="flex flex-col gap-4">
        <ProductRow
          imageUrl={drop.product.image}
          name={drop.product.name}
          sub={t("wait.startsAt", { time: formatDate(startAt, "startsAt") })}
        />
        <section className="rounded-card bg-white px-4 py-6">
          {/* The product line has the date: no second one here before the server's clock (a11y A6). */}
          <StartCountdown startAt={startAt} serverOffsetMs={live.serverOffsetMs} showDate={false} />
          <p className="mt-2 text-center text-small text-v1-secondary">
            {t("home.joined", { count })}
          </p>
        </section>
        <RoomBoundary>
          <ReadinessCard
            ladderSantim={rules.ladderSantim}
            entryFeeSantim={rules.entryFeeSantim}
            user={user}
            failed={userFailed}
            onRetry={onUserRetry}
            retrying={userRetrying}
            onTopUp={setTopupFor}
          />
        </RoomBoundary>
        {smsOn === undefined ? null : (
          <div className="rounded-card bg-white px-4">
            <Switch label={t("join.sms")} checked={smsOn} onChange={sms.set} busy={sms.isPending} />
            {/* Always in the tree, so a failed save is read out; the switch still shows the server's value. */}
            <p role="status" className="text-small text-outbid">
              {sms.isError ? <span className="block pb-3">{t("join.smsError")}</span> : null}
            </p>
          </div>
        )}
        <p className="text-center text-small text-v1-secondary">{t("wait.note")}</p>
      </div>
      <TopupSheet
        open={topupFor !== null}
        onClose={() => setTopupFor(null)}
        neededSantim={topupFor ?? undefined}
        signedIn={signedIn}
        onPaid={onPaid}
        // The card's button goes once the balance covers every bid: then its heading takes focus (review A1).
        returnFocus={() =>
          document.querySelector<HTMLElement>("[data-readiness] button") ??
          document.querySelector<HTMLElement>("[data-readiness] h2")
        }
        deps={{ api, session, ...topup }}
      />
    </Shell>
  );
}

/**
 * The readiness card (plan D6, AC 1): what the rest of the drop can cost (core-ts `maxSpend − spent`) against the
 * balance, and how many bids that covers. No number before the user's state answers. When the balance falls short,
 * "Top up with telebirr" opens B2 with what is missing (F07b, gate Q1): the button itself charges nothing.
 */
function ReadinessCard({
  ladderSantim,
  entryFeeSantim,
  user,
  failed,
  onRetry,
  retrying,
  onTopUp,
}: {
  ladderSantim: readonly number[];
  entryFeeSantim: number;
  user: UserState | null;
  failed: boolean;
  onRetry: () => void;
  retrying: boolean;
  /** Opens the top-up sheet for this amount. */
  onTopUp: (neededSantim: number) => void;
}) {
  const t = useT("wait");
  const tc = useT("common");
  const etb = useFormatEtb();
  const titleId = useId();
  const ready = user
    ? readiness({
        ladderSantim,
        entryFeeSantim,
        spentSantim: user.spentSantim,
        bidsUsed: user.bidsUsed,
        balanceSantim: user.balanceSantim,
      })
    : null;
  // The server's numbers don't add up, or no bid is left to place: no card rather than a made-up line.
  if (user && (ready === null || ready.total === 0)) return null;

  let line: ReactNode;
  if (ready) {
    const amount = noBreak(etb(ready.neededSantim));
    line =
      ready.covered === ready.total
        ? t("readyAll", { total: ready.total })
        : ready.covered === 0
          ? t("readyNone", { amount, total: ready.total })
          : t("readySome", { covered: ready.covered, total: ready.total, amount });
  } else {
    line = failed ? t("readyError") : t("readyChecking");
  }

  return (
    <section data-readiness aria-labelledby={titleId} className="rounded-card bg-white p-4">
      <h2 id={titleId} tabIndex={-1} className="text-title text-indigo outline-none">
        {t("readyTitle")}
      </h2>
      {/* The line is read out when it changes (a new balance, the answer after "Checking…"). */}
      <p role="status" className="mt-2 text-body text-v1-body">
        {line}
      </p>
      {ready ? (
        <div className="mt-3">
          <SheetRows
            rows={[
              { label: t("balance"), value: noBreak(etb(ready.balanceSantim)) },
              {
                label: t("allBids", { total: ready.total }),
                value: noBreak(etb(ready.remainingSantim)),
                tone: "strong",
              },
            ]}
          />
          {ready.neededSantim > 0 ? (
            <Button
              variant="secondary"
              size="md"
              onClick={() => onTopUp(ready.neededSantim)}
              className="mt-3 w-full"
            >
              {t("topup")}
            </Button>
          ) : null}
        </div>
      ) : failed ? (
        <Button
          variant="text"
          size="md"
          onClick={onRetry}
          busy={retrying}
          busyLabel={tc("busy")}
          className="mt-2"
        >
          {tc("tryAgain")}
        </Button>
      ) : null}
    </section>
  );
}

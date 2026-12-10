"use client";

// C1 Detail (`/drop?code=`; the boards V2Detail, V2DetailLow, V2DetailJoined, A3cLive; F27b), with C1b
// (`?sheet=prices`) and C2 (`?sheet=join`) over it. What the drop can cost comes before anything else; the sticky bar is
// F27a's `detailBar` on the server's now; the join is F27a's `useJoin`, owned here so its key and its Retry-After hold
// outlive the sheet. A pay join lands on You're in (C4, F27c); a live join lands in the room with the toast and no extra
// sheet (design-spec §2.8). Nothing shows joined, a lower balance or a charge before the server
// says so. The drop's socket (lifecycle or lobby) gives the server's now and, on a start, pause or end, a fresh read.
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
import { serverNowMs } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { useLiveDrop } from "@drop/live";
import { ChevronLeftIcon, States, useNow } from "@drop/ui";
import { Button, EmptyState, STICKY_ACTION_BAR_SPACE, Skeleton } from "@drop/ui/kit";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import { dropHref } from "../../lib/links";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { useSettledSession } from "../../lib/use-settled-session";
import { useToasts } from "../../state/toasts";
import { JoinSheet } from "../join/join-sheet";
import { joinRefusal, type JoinRefusal } from "../join/join-view";
import { useJoin } from "../join/use-join";
import { markPayTap } from "../join/pay-tap";
import { useJoined, withJoinedDrop } from "../drops/use-joined";
import { isEndedStatus } from "../drops/ended-statuses";
import { shareLinkFor } from "../share/share-link";
import { LazyPricesSheet, LazyShareSheet, useSheetsReady } from "./detail-sheets-lazy";
import { detailBar } from "./cta";
import {
  closedAnswer,
  joinClosedHolds,
  saysNothingCharged,
  withRead,
  type ClosedAnswer,
} from "./join-closed";
import { DetailBar } from "./detail-bar";
import { DetailStage } from "./detail-stage";
import { DISPLAY_UNTIL_CONFIG } from "./content";
import { DetailHead, WhenCard } from "./detail-facts";
import { LazyDetailMore } from "./detail-more-lazy";
import { chatHref } from "../help/support-links";
import {
  BackLink,
  closeSheet,
  dropSheetFromUrl,
  onSheetEntry,
  pushSheet,
  stackSheet,
} from "../../lib/back";
import { isFreeEntry } from "../join/entry-label";
import { DropLookupError } from "../../components/drop-lookup-error";
import { LazyBoundary } from "../../components/lazy-boundary";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { LazyDesktopDetail } from "./desktop/desktop-detail-lazy";
import { LazyJoinedPopup } from "../join/desktop/joined-popup-lazy";
import { DetailSkeleton } from "./desktop/detail-skeleton";
import { useSlow } from "../home/use-slow";

export interface DropDetailDeps {
  api?: ApiClient;
  session?: Session;
}

/** Detail's sheets; `joined` is the desktop join pop-up's "You're in!" step (F107b), drawn from 1024 px only. */
type Sheet = "join" | "prices" | "share" | "joined" | null;
const SHEETS: readonly NonNullable<Sheet>[] = ["join", "prices", "share", "joined"];

/** The route: the drop from the URL (`?code=`; an old `?id=` link is sent on to it, F41), read inside `<Suspense>` (static export). */
export function DropDetailRoute(deps: DropDetailDeps) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <DetailFromUrl {...deps} />
    </Suspense>
  );
}

function DetailFromUrl({ api = appApi, session = appSession }: DropDetailDeps) {
  const drop = useDropId(api);
  switch (drop.kind) {
    case "id":
      return <DropDetailScreen key={drop.id} id={drop.id} api={api} session={session} />;
    case "resolving":
      return <DetailLoading />;
    case "error":
      return (
        <Page>
          <DropLookupError drop={drop} />
        </Page>
      );
    case "none":
    case "unavailable":
      return <NotFound />;
  }
}

/**
 * How old B31's shared drop answer may be (the contract's `s-maxage=5` for `GET /drops/{id}`), with a second's margin:
 * a read this long after the last one is past the server's copy.
 */
export const SHARED_DROP_AGE_MS = 6_000;
/** How many reads past the shared age, per disagreement with the socket, before Detail waits for the next event. */
const LATE_LOOKS = 2;

function DropDetailScreen({ id, api, session }: { id: string; api: ApiClient; session: Session }) {
  const { settled, signedIn } = useSettledSession(session);
  const drop = useQuery({ ...dropQuery(api, id), enabled: settled });
  // The drop's read is the shared, token-less one (B31): "joined" comes from the user's own active drops (F64), and the
  // page waits for it, so the bar never offers a Join on a drop the user is in.
  const joined = useJoined({ api, session });
  const data = drop.data;
  // The desktop skeleton's slow note after G1's 3 s without the drop (F98 plan D8; the phone's loading has none).
  const slow = useSlow((drop.isPending || joined.pending) && !drop.isError);
  const { ids, complete } = joined;
  const mine = useMemo(
    () => (data ? withJoinedDrop(data, { ids, complete }) : data),
    [data, ids, complete],
  );
  if (mine && !joined.pending) {
    return (
      <Detail
        drop={mine}
        readAt={drop.dataUpdatedAt}
        signedIn={signedIn}
        api={api}
        session={session}
      />
    );
  }
  if (drop.isError) {
    const code = toProblem(drop.error).code;
    const retry = () => void drop.refetch();
    if (code === "NOT_FOUND" || code === "VALIDATION") return <NotFound />;
    return (
      <Page>
        {code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={drop.isFetching} />
        ) : (
          <GenericError onRetry={retry} busy={drop.isFetching} />
        )}
      </Page>
    );
  }
  return <DetailLoading slow={slow} />;
}

function Detail({
  drop: readDrop,
  readAt,
  signedIn,
  api,
  session,
}: {
  drop: Schemas["DropDetail"];
  /** When the drop was last read: a JOIN_CLOSED answer holds only until it is read again. */
  readAt: number;
  signedIn: boolean;
  api: ApiClient;
  session: Session;
}) {
  const join_ = useT("join");
  const etb = useFormatEtb();
  const router = useRouter();
  const params = useSearchParams();
  // From 1024 px (F95 plan D1): the desktop body, in its own chunk (below).
  const desktop = useDesktopLayout();
  /**
   * The server said the user is in (the 201, or the re-read that confirmed an unconfirmed join) and this page stays (the
   * desktop pop-up's "You're in!" step, F107b): the drop is drawn joined from that answer, without a read (F57c D1: the
   * answer stands in; the join marked the drop's reads stale for their next reader). At any width once said (review
   * Q1, M1, L2): a window narrowed below 1024 px after the 201 never offers Join again.
   */
  const [inByServer, setInByServer] = useState(false);
  const drop = useMemo(
    () =>
      inByServer && readDrop.isRegistered !== true ? { ...readDrop, isRegistered: true } : readDrop,
    [inByServer, readDrop],
  );
  const sheet: Sheet = SHEETS.find((name) => name === params.get("sheet")) ?? null;
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  const config = useConfig(api);
  const running = drop.status === "LIVE" || drop.status === "PAUSED";
  // The lobby (a running drop, design-spec §2.7) or its lifecycle (a scheduled one), for the clock and the server's now.
  // A drop in a final status has nothing left to follow: no socket, no ticket (F57, the audit's finding 4).
  const follows = signedIn && (running || drop.status === "SCHEDULED");
  const live = useLiveDrop(follows ? drop.id : null, { lifecycleOnly: !running });
  // The bar's state and the dates switch on the 1 s tick; the countdowns (the chip, the boxes, the bar's) read the
  // shared 250 ms ticker (review L3, L4). The server's now via core-ts (rule 4). Before the first pong (or signed out: no socket) the phone's clock.
  const clientNow = useNow(1000);
  const serverNow =
    clientNow === null
      ? null
      : serverNowMs({ clientNowMs: clientNow, serverOffsetMs: live.serverOffsetMs ?? 0 });
  // V2 Detail moves on after a 200/201: the answer stands in, nothing re-read here (F57c D1).
  const join = useJoin(drop.id, { api, session, leavesOnSuccess: true });
  const [refusal, setRefusal] = useState<(JoinRefusal & { nothingCharged: boolean }) | null>(null);
  /**
   * A join of this screen whose answer couldn't say (lost, or a code that may have acted): the server's re-read decides.
   * Registered → on as a 201 goes (F28b AC5); the toast's entry is the server's (`GET /drops/{id}/me`), never the tap.
   */
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [closed, setClosed] = useState<ClosedAnswer | null>(null);
  // G6's link (F31b): signed out too; none for a drop G6 doesn't share or without a code or a bare `shareHost`.
  // Only the server's host: the fallback's example host would hand out a link the server never gave (review C1, Q1).
  const shareLink = shareLinkFor(drop, config.fromServer ? config.links.shareHost : "");
  const push = useToasts((state) => state.push);
  const queryClient = useQueryClient();
  // What the page shows when an answer comes (a refetch may land while the join is in flight).
  const shown = useRef({ readAt, status: drop.status, serverNow });
  useEffect(() => {
    shown.current = { readAt, status: drop.status, serverNow };
  });

  // The socket says the drop started, paused, resumed or moved and the drop's read still says otherwise: read it again,
  // the server's drop decides the stage, the pill and the bar (review L2). Once per change: the read that agrees (or not)
  // changes none of these. An end reads nothing (F75b, the review's R5: no REST read to confirm an end, every player's
  // same second): its facts reach the drop's read through the live store's writer.
  const ended = live.end !== null || (live.status !== null && isEndedStatus(live.status));
  const liveStatus = ended ? null : live.status;
  const movedTo = live.moved?.startAt ?? null;
  useEffect(() => {
    const disagrees =
      (liveStatus !== null && liveStatus !== drop.status) ||
      (movedTo !== null && movedTo !== drop.startAt);
    if (disagrees) void queryClient.invalidateQueries({ queryKey: queryKeys.dropAll(drop.id) });
  }, [liveStatus, movedTo, drop.status, drop.startAt, drop.id, queryClient]);
  // That read is the shared, token-less answer (B31), which may be up to its shared age old: one that still disagrees
  // with the socket may be from before the event. Read once more past that age, at most twice per disagreement (F64
  // review L1); a read that agrees ends it.
  const stillDisagrees =
    (liveStatus !== null && liveStatus !== drop.status) ||
    (movedTo !== null && movedTo !== drop.startAt);
  const lateLooks = useRef(0);
  useEffect(() => {
    if (!stillDisagrees) {
      lateLooks.current = 0;
      return;
    }
    if (lateLooks.current >= LATE_LOOKS) return;
    const timer = window.setTimeout(() => {
      lateLooks.current += 1;
      void queryClient.invalidateQueries({ queryKey: queryKeys.drop(drop.id) });
    }, SHARED_DROP_AGE_MS);
    return () => window.clearTimeout(timer);
  }, [stillDisagrees, readAt, drop.id, queryClient]);

  // The first read after a JOIN_CLOSED answer (F27a's join refetches the drop) is the one `closedBody` waits for:
  // recorded as it renders (state from a new read, not an effect).
  if (closed !== null && closed.reread === null && readAt > closed.readAt) {
    setClosed(withRead(closed, { status: drop.status, readAt }));
  }

  const balance = wallet.data?.balanceSantim ?? null;
  const joinClosed = joinClosedHolds(closed, {
    status: drop.status,
    opensAtMs: Date.parse(drop.registrationOpensAt),
    serverNowMs: serverNow,
  });
  const barContext = {
    signedIn,
    balanceSantim: balance,
    topupOn: config.flags.topup,
    // Before the shared ticker's first tick (the exported HTML): the opening itself, so the server decides on the tap.
    nowMs: serverNow ?? Date.parse(drop.registrationOpensAt),
    joinClosed,
  };
  const bar = detailBar(drop, barContext);
  // From 1024 px (F95 plan D1): the desktop body, in its own chunk, from the same values; a guest's panel shows the
  // button a member would see (plan D3), which opens sign-in. A desktop chunk that failed on this visit: the phone page.
  const desktopFailed = useDesktopFailed();
  const desktopLoading = useDesktopLoading();
  const asMember =
    bar.kind === "signIn"
      ? detailBar(drop, { ...barContext, signedIn: true, balanceSantim: null })
      : null;
  /**
   * The server said the user is in and the page is on its way to You're in (or the room): until the route changes, the
   * sheet stays drawn and busy and the bar busy, so a double tap's second touch lands on nothing (F66a, QA2).
   */
  const [goingOn, setGoingOn] = useState(false);
  /** The balance the last Pay was tapped on: what the held sheet keeps showing, not the wallet's re-read (review M1). */
  const [paidFrom, setPaidFrom] = useState<number | null>(null);
  const joinable = goingOn || bar.kind === "join" || bar.kind === "joinLive" || bar.kind === "low";
  /**
   * The sheet the page draws (`?sheet=join` on a drop you can't join, or share without a link, draws none; You're in only
   * on desktop: the phone's is its own page, F107b).
   */
  const drawn: Sheet =
    sheet === "join"
      ? joinable
        ? sheet
        : null
      : sheet === "share"
        ? shareLink
          ? sheet
          : null
        : sheet === "joined"
          ? desktop
            ? sheet
            : null
          : sheet;
  // Whatever closed the sheet (✕, the backdrop, Escape, phone Back: a Back never calls onClose), an unconfirmed join no
  // longer goes on by itself and its refusal goes with it (review Q6; F58). The URL's sheet, not the drawn one: a join
  // the re-read confirms stops drawing the sheet (the drop is joined) and must still go on. Adjusted as the page renders,
  // so no render shows a closed sheet over an unconfirmed join.
  const [lastSheet, setLastSheet] = useState(sheet);
  /** A close asked for (✕, the backdrop, Escape, JOIN_CLOSED) whose Back hasn't landed yet (design review D1). */
  const [closing, setClosing] = useState(false);
  /**
   * The same, for a close asked for by an answer that outlived the render it started in (a JOIN_CLOSED after ✕, while
   * that close's Back is still on its way): its `setSheet` holds the `closing` of the Pay tap's render (F72, F12h Q2).
   */
  const closingNow = useRef(false);
  useEffect(() => {
    closingNow.current = closing;
  });
  if (lastSheet !== sheet) {
    setLastSheet(sheet);
    setClosing(false);
    if (sheet === null) {
      setUnconfirmed(false);
      setRefusal(null);
    }
    // The pop-up's "You're in!" step has the page now (F107b): the hold after the 201 ends, so the panel isn't left busy.
    if (sheet === "joined") setGoingOn(false);
  }
  // A sheet that arrived in the URL (a card's Join link, the room's, a reload, a link opened first) is stacked over
  // Detail without it, so phone Back closes it (F58). A tick later, after this commit's own effects (Next's history
  // patch is in place by the time Detail draws: it mounts after the drop's read; the tick only keeps it so).
  useEffect(() => {
    if (drawn === null) return;
    const timer = window.setTimeout(() => stackSheet(window), 0);
    return () => window.clearTimeout(timer);
  }, [drawn]);
  const links = useMemo(
    () => ({
      // Every link by the drop's code (F41).
      wait: dropHref("/drop/wait", drop) ?? "/",
      live: dropHref("/drop/live", drop) ?? "/",
      joined: dropHref("/drop/joined", drop) ?? "/",
      result: dropHref("/drop/result", drop) ?? "/",
      // Where the sign-in sheet goes once signed in: this drop's join sheet (F79; F33's `next`, F36).
      signInNext: dropHref("/drop", drop, { sheet: "join" }) ?? "/",
    }),
    [drop],
  );

  /**
   * Opens a sheet as its own entry over Detail, or closes it as phone Back would (F58, the owner: "Yes, close the
   * sheet"); the reset an unconfirmed join needs runs for any close (above).
   */
  const setSheet = (next: Sheet) => {
    if (next) {
      pushSheet(next); // the URL's sheet changes, so a close still on its way is forgotten (above)
      return;
    }
    // While a close's Back is on its way, the sheet is already shut: a second close goes nowhere (never two Backs:
    // design D1, security SEC1, quality Q1). Opens still go (a Back that never lands mustn't lock the page).
    if (closing || closingNow.current) return;
    // At once on ✕ (review Q6), before the Back lands; a phone Back gets the same reset as the URL changes (above).
    setUnconfirmed(false);
    setRefusal(null);
    closingNow.current = true;
    setClosing(true);
    closeSheet();
  };
  /** The sheet open now: the URL's, unless a close is on its way (it shuts at once, the history follows). */
  const showing: Sheet = closing ? null : sheet;
  /** Whether the join sheet is open when an answer lands (an answer outlives the render that sent it). */
  const joinOpen = useRef(showing === "join");
  useEffect(() => {
    joinOpen.current = showing === "join";
  });

  /**
   * After the server said the user is in: a live drop's room with the join toast, else You're in (C4, F27c). On the join
   * sheet's own entry it is replaced, so Back from there lands on Detail without the sheet, never a second Detail (F40,
   * F58); an answer that comes after a Back closed the sheet goes on from Detail (a push, as before). From 1024 px an
   * upcoming drop's You're in is the pop-up's own step over this page (F107b): the join sheet's entry becomes
   * `?sheet=joined` (`pushSheet` switches in place; a push after a close), and the drop shows joined behind it.
   */
  const goOn = (entryPaidSantim: number) => {
    setGoingOn(true);
    if (desktop && drop.status !== "LIVE") {
      setInByServer(true);
      pushSheet("joined");
      return;
    }
    const target = drop.status === "LIVE" ? links.live : links.joined;
    if (drop.status === "LIVE")
      push({
        title: join_("sheet.toastTitle"),
        body: isFreeEntry(entryPaidSantim)
          ? join_("sheet.toastFree")
          : join_("sheet.toastBody", { entry: etb(entryPaidSantim) }),
        tone: "success",
      });
    if (onSheetEntry()) {
      router.replace(target);
    } else {
      dropSheetFromUrl();
      router.push(target);
    }
  };

  // The join's own refetch (`useJoin`'s settle reads My drops again) brings the drop as registered: the user is in, as a
  // 201 says.
  const mine = useQuery({
    ...dropMeQuery(api, drop.id),
    enabled: signedIn && unconfirmed && drop.isRegistered === true,
  });
  const confirmedEntry = unconfirmed && drop.isRegistered === true ? mine.data : undefined;
  // This render's drop and links, for the answer that confirms (as `shown` above).
  const latestGoOn = useRef(goOn);
  useEffect(() => {
    latestGoOn.current = goOn;
  });
  /** The confirmed join went on already: once per Pay. */
  const wentOn = useRef(false);
  useEffect(() => {
    if (!confirmedEntry?.isRegistered || wentOn.current) return;
    wentOn.current = true;
    latestGoOn.current(confirmedEntry.entryPaidSantim);
  }, [confirmedEntry]);

  const pay = (acknowledge: boolean) => {
    // The server said the user is in: the key is spent, so a tap now must not join again (review M4).
    if (goingOn) return;
    markPayTap(); // You're in waits out a double tap's window from here (F66a, QA2)
    setPaidFrom(balance);
    setRefusal(null);
    // A new tap's own answer decides: an earlier tap's re-read doesn't go on while it is out (review M1).
    setUnconfirmed(false);
    wentOn.current = false;
    join.join(
      {
        onSuccess: (result) => {
          setUnconfirmed(false);
          // One way on per Pay, whichever answer comes first (the 201 or the re-read).
          if (wentOn.current) return;
          wentOn.current = true;
          goOn(result.entryFeeSantim);
        },
        onError: (error, variables) => {
          const answer = joinRefusal(error, variables.attempts.mayHaveCharged);
          // An answer that may have charged: the re-read says whether the user is in (above). Only while the sheet is
          // still open: after a close (a phone Back mid-join) nothing goes on by itself (scope 5, review Q6; F58 M1). A
          // 201 still goes on (the server's own word, D5).
          setUnconfirmed(!answer.nothingCharged && joinOpen.current);
          if (answer.view === "closed") {
            const now = shown.current;
            setClosed(
              closedAnswer({
                atMs: now.serverNow ?? Date.parse(drop.registrationOpensAt),
                status: now.status,
                readAt: now.readAt,
                nothingCharged: answer.nothingCharged,
              }),
            );
            setSheet(null);
          } else {
            setRefusal(answer);
          }
        },
      },
      { acknowledge },
    );
  };

  // Stable for the lazy lower blocks (memo): the page re-renders on its 1 s tick, they have nothing on the clock.
  // An open only pushes the sheet's entry (setSheet's open path).
  const openPrices = useCallback(() => pushSheet("prices"), []);
  const sheetsReady = useSheetsReady();
  const navigate = useCallback((href: `/${string}`) => router.push(href), [router]);

  const busy = join.isPending || join.retryHeld || goingOn;
  const display = (config.fromServer ? config.display : null) ?? DISPLAY_UNTIL_CONFIG;
  const chatUrl = config.fromServer ? chatHref(config.support.chatUrl) : null;
  const closedNote = saysNothingCharged(closed) ? join_("sheet.closedBody") : null;
  const smsReminders = me.data?.preferences.smsReminders === true;
  const reminderNowMs = live.serverOffsetMs === null ? null : serverNow;
  const phone = (hidden: boolean) => (
    <div
      className={`flex min-h-dvh flex-col bg-paper ${STICKY_ACTION_BAR_SPACE} ${hidden ? "lg:hidden" : ""}`}
    >
      <DetailStage
        drop={drop}
        serverOffsetMs={live.serverOffsetMs}
        onShare={shareLink && sheetsReady ? () => setSheet("share") : null}
      />
      <main className="flex flex-col px-s-7">
        <DetailHead drop={drop} />
        <WhenCard
          drop={drop}
          live={live}
          // A 0.13.40 server's `/config` has no `display` (until then, launch mode's rule).
          display={display}
        />
        <LazyDetailMore
          drop={drop}
          api={api}
          // The balance line (plan D1): signed in, not joined and the join open (the bar offers Join).
          balanceSantim={bar.kind === "join" ? balance : null}
          onPrices={sheetsReady ? openPrices : null}
          shareLink={shareLink}
          chatUrl={chatUrl}
          navigate={navigate}
        />
      </main>
      <DetailBar
        bar={bar}
        drop={drop}
        balanceSantim={balance}
        smsReminders={smsReminders}
        nowMs={serverNow ?? Date.parse(drop.startAt)}
        serverOffsetMs={live.serverOffsetMs}
        reminderNowMs={reminderNowMs}
        busy={busy}
        leaving={goingOn}
        closedNote={closedNote}
        onJoin={() => setSheet("join")}
        links={links}
      />
    </div>
  );

  return (
    <>
      {desktop ? (
        <LazyBoundary
          fallback={phone(false)}
          holding={<DetailSkeleton />}
          onFail={reportDesktopFailure}
        >
          <LazyDesktopDetail
            api={api}
            drop={drop}
            live={live}
            signedIn={signedIn}
            bar={bar}
            asMember={asMember}
            balanceSantim={balance}
            busy={busy}
            leaving={goingOn}
            links={links}
            onJoin={() => setSheet("join")}
            onPrices={sheetsReady ? openPrices : null}
            shareLink={shareLink}
            chatUrl={chatUrl}
            navigate={navigate}
            closedNote={closedNote}
            smsReminders={smsReminders}
            reminderNowMs={reminderNowMs}
            nowMs={serverNow ?? Date.parse(drop.startAt)}
            display={display}
            ownHandle={signedIn ? (me.data?.handle ?? null) : null}
          />
        </LazyBoundary>
      ) : (
        <>
          {phone(!desktopFailed)}
          {desktopLoading ? (
            <div className="hidden lg:block">
              <DetailSkeleton />
            </div>
          ) : null}
        </>
      )}
      <LazyPricesSheet
        open={showing === "prices"}
        drop={drop}
        onClose={() => setSheet(null)}
        modal={desktop}
      />
      {shareLink ? (
        <LazyShareSheet
          open={showing === "share"}
          onClose={() => setSheet(null)}
          drop={drop}
          link={shareLink}
          sharer={signedIn ? (me.data?.handle ?? null) : null}
          serverOffsetMs={live.serverOffsetMs}
          modal={desktop}
        />
      ) : null}
      {desktop ? (
        <LazyJoinedPopup
          open={showing === "joined"}
          onClose={() => setSheet(null)}
          drop={drop}
          status={live.status ?? drop.status}
          serverOffsetMs={live.serverOffsetMs}
          smsReminders={me.data ? me.data.preferences.smsReminders : me.isError ? false : null}
          signedIn={signedIn}
          api={api}
        />
      ) : null}
      {joinable ? (
        <JoinSheet
          open={showing === "join"}
          onClose={() => setSheet(null)}
          drop={drop}
          mode={drop.status === "LIVE" ? "live" : "pay"}
          // Held after the 201: the balance it was paid from, never the re-read's taken off again (review M1).
          balanceSantim={goingOn ? paidFrom : balance}
          acknowledged={me.data?.entryFeeAcknowledged === true}
          saferPlay={config.flags.saferPlay}
          limits={me.data?.limits ?? null}
          refusal={refusal}
          busy={busy}
          nowMs={serverNow ?? Date.parse(drop.startAt)}
          onPay={pay}
          modal={desktop}
        />
      ) : null}
    </>
  );
}

/** Back where the user came from in this visit, else Home (a drop link opened first; F40). */
function DetailBack() {
  const t = useT("dropDetail");
  return (
    <BackLink
      href="/"
      aria-label={t("back")}
      className="flex size-12 items-center justify-center rounded-full text-text focus-ring"
    >
      <ChevronLeftIcon className="size-6" />
    </BackLink>
  );
}

/** The page around a state with no drop to show (loading, not found, error, offline): its title and, but while it
 * loads, the way back (review D4, D5). */
function Page({ children, back = true }: { children: React.ReactNode; back?: boolean }) {
  const detail = useT("detail");
  return (
    // From 1024 px (the desktop chrome around it, F95 plan D15): the phone's markup, centred at 480 px.
    <div className="flex min-h-dvh flex-col bg-white lg:mx-auto lg:w-full lg:max-w-[480px]">
      <div className="flex h-13 items-center px-s-2">{back ? <DetailBack /> : null}</div>
      <main className="flex flex-col px-s-6">
        <h1 className="sr-only">{detail("title")}</h1>
        {children}
      </main>
    </div>
  );
}

/**
 * While the drop is read (and the exported HTML): the phone's loading, and from 1024 px the desktop page's skeleton by CSS
 * (F98 plan D2), never the phone's there. A phone, or any width after a desktop chunk failed: the phone's alone.
 */
function DetailLoading({ slow }: { slow?: boolean }) {
  const desktopLoading = useDesktopLoading();
  return (
    <>
      <div className={desktopLoading ? "lg:hidden" : undefined}>
        <Page back={false}>
          <div aria-busy="true">
            <Skeleton variant="card" />
            <Skeleton variant="line" count={3} className="mt-s-6" />
          </div>
        </Page>
      </div>
      {desktopLoading ? (
        <div className="hidden lg:block">
          <DetailSkeleton slow={slow} />
        </div>
      ) : null}
    </>
  );
}

function NotFound() {
  const detail = useT("detail");
  const states = useT("states");
  // The page's h1 stays its title (as in the exported HTML and every read state); the visible heading says why, and
  // the list of drops is the way on.
  return (
    <Page>
      <EmptyState
        title={detail("notFound")}
        cta={
          <Button href="/drops/" Link={Link} variant="secondary">
            {states("nextDrops")}
          </Button>
        }
      />
    </Page>
  );
}

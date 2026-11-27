"use client";

// C1 Detail (`/drop?code=`, else `?id=`; the boards V2Detail, V2DetailLow, V2DetailJoined, A3cLive; F27b), with C1b
// (`?sheet=prices`) and C2 (`?sheet=join`) over it. What the drop can cost comes before anything else; the sticky bar is
// F27a's `detailBar` on the server's now; the join is F27a's `useJoin`, owned here so its key and its Retry-After hold
// outlive the sheet. A pay join lands on the waiting room (You're in is F27c's); a live join lands in the room with the toast
// and no extra sheet (design-spec §2.8). Nothing shows joined, a lower balance or a charge before the server says so.
// (A pay join lands on You're in once F27c builds it; until then on the waiting room.)
import {
  dropQuery,
  meQuery,
  toProblem,
  walletQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { useLiveDrop } from "@drop/live";
import { ChevronLeftIcon, ShareIcon, States, noBreak, useNow } from "@drop/ui";
import { EmptyState, STICKY_ACTION_BAR_SPACE, Skeleton, SupportRow } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { API_MODE, api as appApi, session as appSession } from "../../lib/api";
import { dropHref } from "../../lib/links";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { useSettledSession } from "../../lib/use-settled-session";
import { useToasts } from "../../state/toasts";
import { JoinSheet } from "../join/join-sheet";
import { joinRefusal, type JoinRefusal } from "../join/join-view";
import { sendsAckIn, useJoin } from "../join/use-join";
import { BidPricesSheet } from "./components/bid-prices-sheet";
import { detailBar } from "./cta";
import { DetailBar } from "./detail-bar";
import { DetailStage } from "./detail-stage";
import { useShareDrop } from "./use-share";

export interface DropDetailDeps {
  api?: ApiClient;
  session?: Session;
  /** Whether the server takes the tick's body (tests; the app's default is `useJoin`'s). */
  sendsAck?: boolean;
}

type Sheet = "join" | "prices" | null;

/** The route: the drop from the URL (`?code=` or `?id=`), read inside `<Suspense>` (static export). */
export function DropDetailRoute(deps: DropDetailDeps) {
  return (
    <Suspense fallback={<DetailLoading />}>
      <DetailFromUrl {...deps} />
    </Suspense>
  );
}

function DetailFromUrl({ api = appApi, session = appSession, sendsAck }: DropDetailDeps) {
  const drop = useDropId(api);
  switch (drop.kind) {
    case "id":
      return (
        <DropDetailScreen
          key={drop.id}
          id={drop.id}
          api={api}
          session={session}
          sendsAck={sendsAck}
        />
      );
    case "resolving":
      return <DetailLoading />;
    case "error":
      return (
        <Page>
          <States state="offline" onRetry={drop.retry} retryBusy={false} />
        </Page>
      );
    case "none":
    case "unavailable":
      return <NotFound />;
  }
}

function DropDetailScreen({
  id,
  api,
  session,
  sendsAck,
}: {
  id: string;
  api: ApiClient;
  session: Session;
  sendsAck?: boolean;
}) {
  const { settled, signedIn } = useSettledSession(session);
  const drop = useQuery({ ...dropQuery(api, id, signedIn), enabled: settled });
  if (drop.data) {
    return (
      <Detail
        drop={drop.data}
        readAt={drop.dataUpdatedAt}
        signedIn={signedIn}
        api={api}
        session={session}
        sendsAck={sendsAck}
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
  return <DetailLoading />;
}

function Detail({
  drop,
  readAt,
  signedIn,
  api,
  session,
  sendsAck,
}: {
  drop: Schemas["DropDetail"];
  /** When the drop was last read: a JOIN_CLOSED answer holds only until it is read again. */
  readAt: number;
  signedIn: boolean;
  api: ApiClient;
  session: Session;
  sendsAck?: boolean;
}) {
  const t = useT("dropDetail");
  const join_ = useT("join");
  const detail = useT("detail");
  const etb = useFormatEtb();
  const router = useRouter();
  const params = useSearchParams();
  const sheet: Sheet =
    params.get("sheet") === "join" ? "join" : params.get("sheet") === "prices" ? "prices" : null;
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  const config = useConfig(api);
  const running = drop.status === "LIVE" || drop.status === "PAUSED";
  // The lobby (a running drop, design-spec §2.7) or its lifecycle (a scheduled one), for the clock and the server's now.
  const live = useLiveDrop(signedIn ? drop.id : null, { lifecycleOnly: !running });
  const clientNow = useNow(1000);
  const serverNow = clientNow === null ? null : clientNow + (live.serverOffsetMs ?? 0);
  const join = useJoin(drop.id, { api, session, ...(sendsAck === undefined ? {} : { sendsAck }) });
  const [refusal, setRefusal] = useState<(JoinRefusal & { nothingCharged: boolean }) | null>(null);
  const [closed, setClosed] = useState<{ readAt: number; nothingCharged: boolean } | null>(null);
  const share = useShareDrop(drop.id, { api, enabled: signedIn });
  const push = useToasts((state) => state.push);

  const balance = wallet.data?.balanceSantim ?? null;
  // A JOIN_CLOSED answer closes the bar until the drop is read again (F27a's join refetches it) — or until the server's
  // now passes the opening, for a refusal that came before it (review L3).
  const joinClosed =
    closed !== null &&
    closed.readAt === readAt &&
    !(serverNow !== null && serverNow >= Date.parse(drop.registrationOpensAt) && !running);
  const bar = detailBar(drop, {
    signedIn,
    balanceSantim: balance,
    topupOn: config.flags.topup,
    // Before the shared ticker's first tick (the exported HTML): the opening itself, so the server decides on the tap.
    nowMs: serverNow ?? Date.parse(drop.registrationOpensAt),
    joinClosed,
  });
  const joinable = bar.kind === "join" || bar.kind === "joinLive" || bar.kind === "low";
  const links = useMemo(
    () => ({
      // The V1 waiting room and live room read `?id=` until F29 and F28 (the PM's call, 27 Nov 2026).
      wait: `/drop/wait/?id=${drop.id}`,
      live: `/drop/live/?id=${drop.id}`,
      result: dropHref("/drop/result", drop) ?? "/",
    }),
    [drop],
  );

  const setSheet = (next: Sheet) => {
    const query = new URLSearchParams(params.toString());
    if (next) query.set("sheet", next);
    else query.delete("sheet");
    router.replace(`/drop/?${query.toString()}`, { scroll: false });
  };

  const pay = (acknowledge: boolean) => {
    setRefusal(null);
    join.join(
      {
        onSuccess: (result) => {
          if (drop.status === "LIVE") {
            push({
              title: join_("sheet.toastTitle"),
              body: join_("sheet.toastBody", { entry: etb(result.entryFeeSantim) }),
              tone: "success",
            });
            router.push(links.live);
          } else {
            // You're in (C4) is F27c's: until it lands, a pay join goes on to the waiting room (plan D9).
            router.push(links.wait);
          }
        },
        onError: (error, variables) => {
          const answer = joinRefusal(error, variables.attempts.mayHaveCharged);
          if (answer.view === "closed") {
            setClosed({ readAt, nothingCharged: answer.nothingCharged });
            setSheet(null);
          } else {
            setRefusal(answer);
          }
        },
      },
      { acknowledge },
    );
  };

  const onShare = () => {
    void share().then((outcome) => {
      if (outcome === "copied") push({ title: detail("copied") });
      else if (outcome === "failed") push({ title: detail("shareFailed"), tone: "error" });
    });
  };

  const ladder = drop.ladderSantim;
  const about = [
    ...Object.entries(drop.product.specs ?? {}).map(([name, value]) => `${name} · ${value}`),
    ...(drop.product.warranty ? [drop.product.warranty] : []),
    ...(drop.product.deliveryTerms ? [drop.product.deliveryTerms] : []),
  ];

  return (
    <div className={`flex min-h-dvh flex-col bg-white ${STICKY_ACTION_BAR_SPACE}`}>
      <div className="flex h-13 items-center justify-between px-s-2">
        <Link
          href="/"
          aria-label={t("back")}
          className="flex size-12 items-center justify-center rounded-full text-text focus-ring"
        >
          <ChevronLeftIcon className="size-6" />
        </Link>
        {signedIn ? (
          <button
            type="button"
            onClick={onShare}
            aria-label={t("share")}
            className="flex size-12 items-center justify-center rounded-full text-text focus-ring"
          >
            <ShareIcon className="size-5" />
          </button>
        ) : null}
      </div>
      <main className="flex flex-col px-s-6">
        <DetailStage drop={drop} live={live} clientNowMs={clientNow} serverNowMs={serverNow} />
        <section
          className="mt-s-6 rounded-v2-card bg-paper px-s-6 py-s-5"
          aria-labelledby="cost-title"
        >
          <h2 id="cost-title" className="text-caption font-normal text-text-3">
            {t("costTitle")}
          </h2>
          <p className="mt-s-2 text-v2-body font-bold text-text tabular-nums">
            {t("costLine", {
              entry: noBreak(etb(drop.entryFeeSantim)),
              minBid: noBreak(etb(Math.min(...ladder))),
              maxBid: etb(Math.max(...ladder)).replace(/^ETB\s/, ""),
              maxSpend: noBreak(etb(drop.maxSpendSantim)),
            })}
          </p>
          <button
            type="button"
            onClick={() => setSheet("prices")}
            className="mt-s-2 min-h-12 text-v2-body font-bold text-link focus-ring"
          >
            {t("seePrices")} ›
          </button>
        </section>
        {about.length > 0 ? (
          <>
            <h2 className="mt-s-6 text-v2-body font-bold text-text">{t("aboutTitle")}</h2>
            <ul className="mt-s-3 flex flex-col gap-s-2">
              {about.map((line) => (
                <li key={line} className="flex gap-s-4 text-v2-body text-text-2">
                  <span
                    aria-hidden="true"
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-text"
                  />
                  {line}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <div className="mt-s-6">
          <SupportRow
            code={drop.code ?? drop.id}
            sub={t("problemSub")}
            navigate={(href) => router.push(href)}
          />
        </div>
      </main>
      <DetailBar
        bar={bar}
        drop={drop}
        balanceSantim={balance}
        smsReminders={me.data?.preferences.smsReminders === true}
        nowMs={serverNow ?? Date.parse(drop.startAt)}
        busy={join.isPending || join.retryHeld}
        closedNote={closed?.nothingCharged ? join_("sheet.closedBody") : null}
        onJoin={() => setSheet("join")}
        links={links}
      />
      <BidPricesSheet open={sheet === "prices"} drop={drop} onClose={() => setSheet(null)} />
      {joinable ? (
        <JoinSheet
          open={sheet === "join"}
          onClose={() => {
            setRefusal(null);
            setSheet(null);
          }}
          drop={drop}
          mode={drop.status === "LIVE" ? "live" : "pay"}
          balanceSantim={balance}
          acknowledged={me.data?.entryFeeAcknowledged === true}
          remembersTick={sendsAck ?? sendsAckIn(API_MODE)}
          saferPlay={config.flags.saferPlay}
          limits={me.data?.limits ?? null}
          refusal={refusal}
          busy={join.isPending || join.retryHeld}
          nowMs={serverNow ?? Date.parse(drop.startAt)}
          onPay={pay}
        />
      ) : null}
    </div>
  );
}

function Page({ children }: { children: React.ReactNode }) {
  const detail = useT("detail");
  return (
    <main className="flex min-h-dvh flex-col bg-white px-s-6 pt-s-6">
      <h1 className="sr-only">{detail("title")}</h1>
      {children}
    </main>
  );
}

function DetailLoading() {
  return (
    <Page>
      <div aria-busy="true">
        <Skeleton variant="card" />
        <Skeleton variant="line" count={3} className="mt-s-6" />
      </div>
    </Page>
  );
}

function NotFound() {
  const detail = useT("detail");
  // The page's h1 stays its title (as in the exported HTML and every read state); the visible heading says why.
  return (
    <Page>
      <div className="pt-s-6">
        <EmptyState title={detail("notFound")} />
      </div>
    </Page>
  );
}

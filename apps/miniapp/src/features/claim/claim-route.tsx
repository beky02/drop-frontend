"use client";

// The claim's three pages (F32b; routes.md H4–H6): `/claim`, `/claim/called`, `/claim/status`, each with `?code=` (an
// old `?id=` link is sent on to it, F41), read with `useDropId()` inside `<Suspense>` (static export). Each reads the winner's claim
// (`GET /awards/{dropId}`, every 30 s while it can still change) and the drop (its product), then shows its screen, or
// replaces the URL with the page the claim belongs on (plan D1). Only the winner gets an answer: signed out, a 403 or a
// link that isn't a drop all read "Only the winner can see this prize".
import { awardQuery, dropQuery, toProblem, type ApiClient, type Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { BackBar, Button, Skeleton } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import { dropHref } from "../../lib/links";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { belongsOn, claimPollMs, pathFor, type ClaimPath } from "./claim-view";
import { BackLink } from "../../lib/back";
import { DropLookupError } from "../../components/drop-lookup-error";

export interface ClaimDeps {
  api?: ApiClient;
  session?: Session;
}

/** What each screen gets: the claim, its drop, how to link to the claim's other pages, and the app's wiring. */
export interface ClaimScreenProps {
  claim: Schemas["Claim"];
  drop: Schemas["DropDetail"];
  /** A link to another of this claim's pages, by its code (or id), with `query`. */
  linkTo: (path: ClaimPath | "/claim/status", query?: Record<string, string>) => string;
  api: ApiClient;
  session: Session;
}

/** Back from H4 and H6: the finished drops, where the won card is (never a link built from data). */
const BACK = "/me/drops/?tab=finished";

/**
 * The page around every state: H4's and H6's back bar (its h1). H5's board has no bar: its screen draws its own h1
 * under the illustration, so the frame draws the heading only around H5's other states (`titled`), the exported HTML's
 * loading state included.
 */
export function ClaimFrame({
  path,
  titled = true,
  children,
}: {
  path: ClaimPath;
  titled?: boolean;
  children: ReactNode;
}) {
  const confirm = useT("claimConfirm");
  const called = useT("claimCallBack");
  const status = useT("claimStatus");
  return (
    // H4's and H5's boards sit on white (their cards and pill are the grey); H6 and G7 on paper (design D4).
    <div
      className={`flex min-h-dvh flex-col ${path === "/claim/status" ? "bg-paper" : "bg-white"}`}
    >
      {path === "/claim/called" ? (
        titled ? (
          <h1 className="px-page-x pt-s-10 text-center text-h1 text-text">{called("title")}</h1>
        ) : null
      ) : (
        <BackBar
          title={path === "/claim" ? confirm("title") : status("title")}
          backTo={BACK}
          Link={BackLink}
        />
      )}
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}

/** A claim page: its drop from the URL, inside `<Suspense>` (the exported HTML shows the frame and the loading state). */
export function ClaimPage({
  path,
  screen,
  api = appApi,
  session = appSession,
}: {
  path: ClaimPath;
  screen: (props: ClaimScreenProps) => ReactNode;
} & ClaimDeps) {
  return (
    <Suspense
      fallback={
        <ClaimFrame path={path}>
          <Loading />
        </ClaimFrame>
      }
    >
      <FromUrl path={path} screen={screen} api={api} session={session} />
    </Suspense>
  );
}

function FromUrl({
  path,
  screen,
  api,
  session,
}: {
  path: ClaimPath;
  screen: (props: ClaimScreenProps) => ReactNode;
  api: ApiClient;
  session: Session;
}) {
  const drop = useDropId(api, session);
  if (drop.kind === "id") {
    // Another drop is another claim: nothing of this one's state carries over.
    return (
      <ClaimGate
        key={drop.id}
        path={path}
        dropId={drop.id}
        code={drop.code}
        screen={screen}
        api={api}
        session={session}
      />
    );
  }
  return (
    <ClaimFrame path={path}>
      {drop.kind === "resolving" ? (
        <Loading />
      ) : drop.kind === "error" ? (
        <DropLookupError drop={drop} />
      ) : (
        <NotYours />
      )}
    </ClaimFrame>
  );
}

function ClaimGate({
  path,
  dropId,
  code,
  screen,
  api,
  session,
}: {
  path: ClaimPath;
  dropId: string;
  code: string | null;
  screen: (props: ClaimScreenProps) => ReactNode;
  api: ApiClient;
  session: Session;
}) {
  const router = useRouter();
  const refused = useSearchParams().get("refused") === "1";
  const { settled, signedIn } = useSettledSession(session);
  const enabled = settled && signedIn;
  const award = useQuery({
    ...awardQuery(api, dropId),
    enabled,
    // The screen follows the call desk while it is open (F09 AC 2); a 403 is final, and so are DELIVERED and FORFEITED.
    refetchInterval: (query) =>
      toProblem(query.state.error).code === "FORBIDDEN" || !query.state.data
        ? false
        : claimPollMs(query.state.data.status),
  });
  // The product's name and photo: the claim has none, and they never change.
  const drop = useQuery({ ...dropQuery(api, dropId, true), enabled, staleTime: Infinity });

  const claim = award.data;
  const linkTo = (to: ClaimPath, query: Record<string, string> = {}) =>
    dropHref(to, { id: dropId, code: drop.data?.code ?? code }, query) ?? BACK; // the page's code until the read (F41 L1)
  // The page this claim belongs on, when it isn't this one (plan D1): replaced, so Back never returns to a stale form.
  const elsewhere = claim && !belongsOn(path, claim) ? pathFor(claim) : null;
  const target = elsewhere && drop.data ? linkTo(elsewhere, refused ? { refused: "1" } : {}) : null;
  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  const forbidden =
    (settled && !signedIn) ||
    (award.isError && ["FORBIDDEN", "VALIDATION"].includes(toProblem(award.error).code ?? ""));
  const frame = (body: ReactNode, titled = true) => (
    <ClaimFrame path={path} titled={titled}>
      {body}
    </ClaimFrame>
  );
  if (forbidden) return frame(<NotYours />);
  const failed = claim ? (drop.isError ? drop.error : null) : award.isError ? award.error : null;
  if (failed && !(claim && drop.data)) {
    const busy = award.isFetching || drop.isFetching;
    const retry = () => {
      if (award.isError) void award.refetch();
      if (drop.isError) void drop.refetch();
    };
    return frame(
      toProblem(failed).code === "NETWORK" ? (
        <div className="flex flex-1 flex-col px-page-x">
          <States state="offline" onRetry={retry} retryBusy={busy} />
        </div>
      ) : (
        <GenericError onRetry={retry} busy={busy} />
      ),
    );
  }
  if (!claim || !drop.data || elsewhere) return frame(<Loading />);
  return frame(screen({ claim, drop: drop.data, linkTo, api, session }), false);
}

function Loading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-s-5 px-page-x pt-s-4">
      <Skeleton variant="card" />
      <Skeleton variant="row" />
      <Skeleton variant="row" />
    </div>
  );
}

/** Not the winner, no award, an unknown drop, no session: the answer never says which (F09 D9). */
function NotYours() {
  const t = useT("claimStatus");
  const states = useT("states");
  return (
    <section className="flex flex-col items-center gap-s-7 px-page-x py-s-10 text-center">
      <h2 className="text-h3 text-text">{t("notYoursTitle")}</h2>
      <Button variant="secondary" href="/drops/" Link={ShellLink}>
        {states("nextDrops")}
      </Button>
    </section>
  );
}

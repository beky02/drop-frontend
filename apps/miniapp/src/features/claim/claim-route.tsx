"use client";

// The claim's three pages (F32b; routes.md H4–H6): `/claim`, `/claim/called`, `/claim/status`, each with `?code=` (an
// old `?id=` link is sent on to it, F41), read with `useDropId()` inside `<Suspense>` (static export). Each reads the winner's claim
// (`GET /awards/{dropId}`, when the page opens, never on an interval: F57b) and the drop (its product), then shows its screen, or
// replaces the URL with the page the claim belongs on (plan D1). Only the winner gets an answer: signed out, a 403 or a
// link that isn't a drop all read "Only the winner can see this prize".
// From 1024 px (F109; the owner's Desktop row 6) every state is drawn by the desktop page, its own lazy chunk
// (desktop/desktop-claim.tsx, the phone page in its place if it can't load); below, the phone pages (row 12). The
// exported HTML and every loading state carry the desktop skeleton too, shown by CSS from 1024 px (F98's first paint).
import { awardQuery, dropQuery, toProblem, type ApiClient, type Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { ChevronLeftIcon, States } from "@drop/ui";
import { BackBar, Button, Skeleton } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { DropLookupError } from "../../components/drop-lookup-error";
import { GenericError } from "../../components/generic-error";
import { LazyBoundary } from "../../components/lazy-boundary";
import { api as appApi, session as appSession } from "../../lib/api";
import { BackLink } from "../../lib/back";
import { dropHref } from "../../lib/links";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { useSettledSession } from "../../lib/use-settled-session";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { ShellLink } from "../../shell/shell-link";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { belongsOn, pathFor, type ClaimPath } from "./claim-view";
import styles from "./claim.module.css";
import { ClaimSkeleton } from "./desktop/claim-skeleton";
import { LazyDesktopClaim, type DesktopClaimContent } from "./desktop/desktop-claim-lazy";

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

/** Back from H4 and H5, and Not now: the finished drops, where the won card is (never a link built from data). */
export const BACK = "/me/drops/?tab=finished";
/** Back from H6 (the board's V2Me), and the desktop breadcrumb's "Your account" (F109 plan D7). */
export const ACCOUNT = "/me/";

/**
 * The phone page around every state: H4's and H6's back bar (its h1). H5's board has the back arrow alone: its screen
 * draws its own h1 under the illustration, so the frame draws the heading only around H5's other states (`titled`), the
 * exported HTML's loading state included. `hidden`: hidden from 1024 px, where the desktop page (or its skeleton) shows.
 */
export function ClaimFrame({
  path,
  titled = true,
  hidden = false,
  children,
}: {
  path: ClaimPath;
  titled?: boolean;
  hidden?: boolean;
  children: ReactNode;
}) {
  const common = useT("common");
  const confirm = useT("claimConfirm");
  const called = useT("claimCallBack");
  const status = useT("claimStatus");
  return (
    // The three boards sit on paper (F109).
    <div className={`flex min-h-dvh flex-col ${styles.page} ${hidden ? "lg:hidden" : ""}`}>
      {path === "/claim/called" ? (
        <>
          <div className={styles.bar}>
            <BackLink
              href={BACK}
              aria-label={common("back")}
              className={`${styles.back} focus-ring`}
            >
              <ChevronLeftIcon />
            </BackLink>
          </div>
          {titled ? (
            <h1 className="px-page-x text-center text-h1 text-text">{called("title")}</h1>
          ) : null}
        </>
      ) : (
        <BackBar
          title={path === "/claim" ? confirm("title") : status("title")}
          backTo={path === "/claim" ? BACK : ACCOUNT}
          Link={BackLink}
        />
      )}
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}

/**
 * One state of a claim page at its width. From 1024 px the desktop page (`desk`: the screen's values, or the state's
 * own node in the desktop frame), holding its skeleton while the chunk loads; a loading state is the skeleton alone.
 * Below (and before the width is known) the phone page, hidden from 1024 px, with the skeleton beside it while loading
 * (CSS shows it there: the exported HTML is desktop-shaped from the first paint). After a desktop chunk failed, the
 * phone page at every width.
 */
function ClaimBody({
  path,
  phone,
  desk,
  titled = true,
}: {
  path: ClaimPath;
  phone: ReactNode;
  /** What the desktop page draws; null while loading. */
  desk: DesktopClaimContent | null;
  titled?: boolean;
}) {
  const desktop = useDesktopLayout();
  const failed = useDesktopFailed();
  const desktopLoading = useDesktopLoading();
  if (desktop) {
    if (desk === null) return <ClaimSkeleton path={path} />;
    return (
      <LazyBoundary
        fallback={
          <ClaimFrame path={path} titled={titled}>
            {phone}
          </ClaimFrame>
        }
        holding={<ClaimSkeleton path={path} />}
        onFail={reportDesktopFailure}
      >
        <LazyDesktopClaim path={path} content={desk} />
      </LazyBoundary>
    );
  }
  return (
    <>
      <ClaimFrame path={path} titled={titled} hidden={!failed}>
        {phone}
      </ClaimFrame>
      {desk === null && desktopLoading ? (
        <div className="hidden lg:block">
          <ClaimSkeleton path={path} />
        </div>
      ) : null}
    </>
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
    <Suspense fallback={<ClaimBody path={path} phone={<Loading />} desk={null} />}>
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
  const drop = useDropId(api);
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
  if (drop.kind === "resolving") return <ClaimBody path={path} phone={<Loading />} desk={null} />;
  const state = drop.kind === "error" ? <DropLookupError drop={drop} /> : <NotYours />;
  return <ClaimBody path={path} phone={state} desk={{ state }} />;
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
  // Read when a claim page opens, and on a return after 30 s away past its 2-minute lifetime; never on an interval (the
  // owner, 3 Dec 2026: "On open only"; F57b): the team's change shows the next time the page opens.
  const award = useQuery({ ...awardQuery(api, dropId), enabled, refetchOnMount: "always" });
  // The product's name and photo: the claim has none, and they never change.
  const drop = useQuery({ ...dropQuery(api, dropId), enabled, staleTime: Infinity });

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
  const state = (node: ReactNode) => <ClaimBody path={path} phone={node} desk={{ state: node }} />;
  if (forbidden) return state(<NotYours />);
  const failed = claim ? (drop.isError ? drop.error : null) : award.isError ? award.error : null;
  if (failed && !(claim && drop.data)) {
    const busy = award.isFetching || drop.isFetching;
    const retry = () => {
      if (award.isError) void award.refetch();
      if (drop.isError) void drop.refetch();
    };
    return state(
      toProblem(failed).code === "NETWORK" ? (
        <div className="flex flex-1 flex-col px-page-x">
          <States state="offline" onRetry={retry} retryBusy={busy} />
        </div>
      ) : (
        <GenericError onRetry={retry} busy={busy} />
      ),
    );
  }
  if (!claim || !drop.data || elsewhere) {
    return <ClaimBody path={path} phone={<Loading />} desk={null} />;
  }
  const props: ClaimScreenProps = { claim, drop: drop.data, linkTo, api, session };
  return <ClaimBody path={path} phone={screen(props)} desk={{ screen: props }} titled={false} />;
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

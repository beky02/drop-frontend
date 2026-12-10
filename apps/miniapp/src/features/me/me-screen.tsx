"use client";

// H0 Me (the boards V2Me, V2MeStates, V2MeLanguage; F30a; F104: the owner's row 11 "Final · Me" at 360 px and "Desktop ·
// Your account" from 1024 px). The phone page in the shell's titled AppHeader: the profile card with the one smart
// button (mint in every state), then the groups (Play, Money, Play safe while safer play is on, Account with three
// switches and Prize delivery while a claim is open, Help), Log out and the footer. From 1024 px the desktop board in its
// own lazy chunk (desktop/), the phone page if it can't load. The language sheet at `?sheet=language` and the rename
// sheet at `?sheet=handle` (F30c) open over either. Every value from the server (me-groups.tsx). Without a session only
// what needs no account (the language and Help).
import { meQuery, toProblem, type ApiClient, type Schemas } from "@drop/api";
import { useT, type LocaleStore } from "@drop/i18n";
import { States } from "@drop/ui";
import { Skeleton } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { GenericError } from "../../components/generic-error";
import { LazyBoundary } from "../../components/lazy-boundary";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { LiveSlotsProvider } from "../drops/live-slots";
import { HandleSheet } from "./components/handle-sheet";
import { LanguageSheet } from "./components/language-sheet";
import { ProfileCard } from "./components/profile-card";
import { LazyDesktopMe } from "./desktop/desktop-me-lazy";
import { MeSkeleton } from "./desktop/me-skeleton";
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
} from "./me-groups";

export interface MeDeps {
  api?: ApiClient;
  session?: Session;
  /** The app's locale store by default (a test passes its page's). */
  store?: LocaleStore;
}

type Me = Schemas["Me"];

/** What the page shows: its skeleton, its error (offline or not), or the page (`me` without a session: undefined). */
export type MeState =
  | { kind: "loading" }
  | { kind: "failed"; offline: boolean; retry: () => void; busy: boolean }
  | { kind: "ready"; me: Me | undefined };

/** The phone's profile card with its smart button. */
function Profile({ me, api, onEdit }: { me: Me; api: ApiClient; onEdit: () => void }) {
  const { flags } = useConfig(api);
  const { balanceSantim, demo } = useBalance(api);
  return (
    <ProfileCard
      me={me}
      balanceSantim={balanceSantim}
      telebirrLogin={flags.telebirrLogin}
      demo={demo}
      onEdit={onEdit}
    >
      <MeSmartButton me={me} api={api} />
    </ProfileCard>
  );
}

function PhoneBody({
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
  if (state.kind === "loading") {
    return (
      <div className="mt-s-6 flex flex-col gap-s-7" aria-busy="true">
        <Skeleton variant="card" count={1} />
        <Skeleton variant="row" count={3} />
      </div>
    );
  }
  if (state.kind === "failed") {
    return (
      <div className="mt-s-9">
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
      {me ? <Profile me={me} api={api} onEdit={onEdit} /> : null}
      {me ? (
        <>
          <div className="mt-s-8">
            <PlayGroup me={me} />
          </div>
          <div className="mt-s-8">
            <MoneyGroup api={api} />
          </div>
          <SafeSlot me={me} api={api} />
        </>
      ) : null}
      <div className="mt-s-8">
        <AccountGroup me={me} api={api} session={session} />
      </div>
      <div className="mt-s-8">
        <HelpGroup />
      </div>
      {me ? <LogOut session={session} /> : null}
      <Footer api={api} />
    </>
  );
}

/** Play safe with its gap, only while it shows (safer play on). */
function SafeSlot({ me, api }: { me: Me; api: ApiClient }) {
  const { flags } = useConfig(api);
  if (!flags.saferPlay) return null;
  return (
    <div className="mt-s-8">
      <SafeGroup me={me} api={api} />
    </div>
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
    enabled: signedIn,
  });
  const failed = useDesktopFailed();
  const desktop = useDesktopLayout();
  const desktopLoading = useDesktopLoading();

  const state: MeState =
    !settled || (signedIn && me.isPending)
      ? { kind: "loading" }
      : signedIn && !me.data
        ? {
            kind: "failed",
            offline: toProblem(me.error).code === "NETWORK",
            retry: () => void me.refetch(),
            busy: me.isFetching,
          }
        : { kind: "ready", me: me.data };
  const onEdit = () => router.replace("/me/?sheet=handle");

  const phone = (hidden: boolean) => (
    <main
      data-me-phone=""
      className={`mx-auto flex max-w-md flex-col px-page-x pt-s-2 pb-s-7 ${hidden ? "lg:hidden" : ""}`}
    >
      <PhoneBody state={state} api={api} session={session} onEdit={onEdit} />
    </main>
  );

  return (
    <>
      {/* The profile's first load failing, read out once, politely (as Home and Drops). */}
      <p role="status" className="sr-only">
        {signedIn && me.isError && !me.data ? common("errorTitle") : ""}
      </p>
      {desktop ? (
        <LazyBoundary
          fallback={phone(false)}
          holding={<MeSkeleton />}
          onFail={reportDesktopFailure}
        >
          <LazyDesktopMe state={state} api={api} session={session} onEdit={onEdit} />
        </LazyBoundary>
      ) : (
        <>
          {phone(!failed)}
          {desktopLoading ? (
            <div className="hidden lg:block">
              <MeSkeleton />
            </div>
          ) : null}
        </>
      )}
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
    </>
  );
}

/** Before the URL is read: the phone's skeleton, and from 1024 px the desktop's (F98: CSS, before the width is known). */
function Loading() {
  const desktopLoading = useDesktopLoading();
  const failed = useDesktopFailed();
  return (
    <>
      <main
        className={`mx-auto flex max-w-md flex-col px-page-x pt-s-2 pb-s-7 ${failed ? "" : "lg:hidden"}`}
      >
        <div className="mt-s-6 flex flex-col gap-s-7" aria-busy="true">
          <Skeleton variant="card" count={1} />
          <Skeleton variant="row" count={3} />
        </div>
      </main>
      {desktopLoading ? (
        <div className="hidden lg:block">
          <MeSkeleton />
        </div>
      ) : null}
    </>
  );
}

export function MeScreen({ api = appApi, session = appSession, store }: MeDeps) {
  return (
    <LiveSlotsProvider>
      <Suspense fallback={<Loading />}>
        <MeBody api={api} session={session} store={store} />
      </Suspense>
    </LiveSlotsProvider>
  );
}

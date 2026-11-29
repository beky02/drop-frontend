"use client";

// I3 My limits (`/me/limits`; F34b): today's limits screen, unchanged (no restyle until P5), only while `/config` says
// safer play is on (`flags.saferPlay`, off in phase 1: design-spec §2.10). Off, the route sends to Me. It waits for the
// server's answer, so a flag that is on never flashes a redirect. No answer (offline) shows the offline state with Try
// again, not a redirect (a phase-2 user who tapped "Daily limit" in a blip); any other failure reads as off (phase 1's).
import { configQuery, toProblem, type ApiClient } from "@drop/api";
import { States } from "@drop/ui";
import { Skeleton } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { LimitsScreen } from "./limits-screen";

export interface LimitsRouteDeps {
  api?: ApiClient;
  session?: Session;
}

export function LimitsRoute({ api = appApi, session = appSession }: LimitsRouteDeps) {
  const router = useRouter();
  const config = useQuery(configQuery(api));
  const offline = config.isError && !config.data && toProblem(config.error).code === "NETWORK";
  const decided = !config.isPending && !offline;
  const on = config.data?.flags.saferPlay === true;
  useEffect(() => {
    if (decided && !on) router.replace("/me/");
  }, [decided, on, router]);
  if (on) return <LimitsScreen api={api} session={session} />;
  if (offline) {
    return (
      <div className="flex min-h-dvh flex-col bg-paper px-page-x pt-s-8">
        <States
          state="offline"
          onRetry={() => void config.refetch()}
          retryBusy={config.isFetching}
        />
      </div>
    );
  }
  return (
    <div aria-busy="true" className="flex min-h-dvh flex-col gap-s-5 bg-paper px-page-x pt-s-8">
      <Skeleton variant="row" count={3} />
    </div>
  );
}

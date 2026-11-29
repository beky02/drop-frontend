"use client";

// I3 My limits (`/me/limits`; F34b): today's limits screen, unchanged (no restyle until P5), only while `/config` says
// safer play is on (`flags.saferPlay`, off in phase 1: design-spec §2.10). Off, the route sends to Me. It waits for the
// server's answer, so a flag that is on never flashes a redirect; a failed `/config` reads as off (phase 1's default).
import { configQuery, type ApiClient } from "@drop/api";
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
  const decided = !config.isPending;
  const on = config.data?.flags.saferPlay === true;
  useEffect(() => {
    if (decided && !on) router.replace("/me/");
  }, [decided, on, router]);
  if (on) return <LimitsScreen api={api} session={session} />;
  return (
    <div aria-busy="true" className="flex min-h-dvh flex-col gap-s-5 bg-paper px-page-x pt-s-8">
      <Skeleton variant="row" count={3} />
    </div>
  );
}

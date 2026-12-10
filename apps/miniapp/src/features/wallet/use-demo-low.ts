"use client";

// Phase 1's demo-low line (F34b; the owner, 29 Nov 2026: Me's own rule, `isDemoLow`), for both wallet layouts (F105): a
// demo balance that can't cover the cheapest open drop's entry. The open drops as Me reads them, known only when both
// lists have loaded (Me's review M3), "joined" from the user's own active drops (the lists are token-less, F64). Never
// with `flags.topup` on (a player tops up then).
import { dropsQuery, type ApiClient } from "@drop/api";
import { useQuery } from "@tanstack/react-query";
import { useConfig } from "../../config/use-config";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { cheapestOpenFeeSantim } from "../drops/cheapest-fee";
import { merged } from "../drops/drops-filter";
import { useJoined, withJoined } from "../drops/use-joined";
import { isDemoLow } from "../me/smart-button";

export function useDemoLow({
  api,
  session,
  balanceSantim,
}: {
  api: ApiClient;
  session: Session;
  /** The server's balance (undefined until it is read). */
  balanceSantim: number | undefined;
}): boolean {
  const { settled } = useSettledSession(session);
  const joined = useJoined({ api, session });
  const live = useQuery({ ...dropsQuery(api, "live"), enabled: settled });
  const upcoming = useQuery({ ...dropsQuery(api, "upcoming"), enabled: settled });
  const { money, flags } = useConfig(api);
  return isDemoLow({
    balanceSantim,
    cheapestFeeSantim:
      live.isSuccess && upcoming.isSuccess && joined.known
        ? cheapestOpenFeeSantim(
            withJoined({ items: merged(live.data.items, upcoming.data.items) }, joined).items,
          )
        : undefined,
    topup: flags.topup,
    demo: money.demo,
  });
}

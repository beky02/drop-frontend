"use client";

// The prize card's won line on `/claim` (F109 plan D3; the boards' "Won on 12 Nov · 4 bids · spent ETB 28"): the claim
// and the drop don't carry it, the drop's result does (`GET /drops/{dropId}/result`): when it closed, and the caller's
// own part (`mine.bidsUsed`, `mine.spentSantim`, the server's gross spend, formatted once: rule 3). The shared result
// query and its lifetime (final data: the result page has usually cached it), read only where the line shows, never
// polled. Pending, failed or without `mine`: no line, and the claim goes on without it.
import { resultQuery, type ApiClient } from "@drop/api";
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { noBreak } from "@drop/ui";
import { useQuery } from "@tanstack/react-query";

export function useWonLine({ api, dropId }: { api: ApiClient; dropId: string }): string | null {
  const t = useT("claimConfirm");
  const formatDate = useFormatDate();
  const etb = useFormatEtb();
  // The signed-in answer (`mine`): the claim pages are the winner's only (the gate has checked the session).
  const result = useQuery(resultQuery(api, dropId, true));
  const data = result.data;
  const mine = data?.mine;
  const at = data?.closedAt ?? data?.endedAt ?? null;
  if (!mine || at === null) return null;
  return t("wonLine", {
    date: formatDate(at, "day"),
    bids: mine.bidsUsed,
    spent: noBreak(etb(mine.spentSantim)), // "ETB 15" on one line (design review D2)
  });
}

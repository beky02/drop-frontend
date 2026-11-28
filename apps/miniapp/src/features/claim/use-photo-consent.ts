"use client";

import {
  newIdempotencyKey,
  putPhotoConsent,
  queryKeys,
  rateLimitDelayMs,
  shouldRetryMutation,
  shouldRetryRateLimited,
  type ApiClient,
  type IdempotencyKey,
} from "@drop/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import type { Session } from "../../lib/session";

const retry = (failures: number, error: unknown) =>
  shouldRetryMutation(failures, error) || shouldRetryRateLimited(failures, error);
const retryDelay = (_failures: number, error: unknown) => rateLimitDelayMs(error) ?? 0;

/**
 * H6's delivery-photo switch (F32b plan D7; O24): `PUT /awards/{id}/photo-consent {show}` with one Idempotency-Key per
 * tap, kept by TanStack's resends, sent as the identity that tapped. The switch stays busy until the claim is read
 * again (whatever the outcome), so it shows the server's value, never the tap's (rule 2).
 */
export function usePhotoConsent({
  api,
  session,
  dropId,
}: {
  api: ApiClient;
  session: Session;
  dropId: string;
}) {
  const queryClient = useQueryClient();
  const acting = useActingAs(session);
  const mutation = useMutation({
    mutationFn: ({ show, key, as }: { show: boolean; key: IdempotencyKey; as: Acting }) =>
      putPhotoConsent(api, { dropId, key, show, middleware: as.middleware }),
    retry,
    retryDelay,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.award(dropId) }),
  });
  const { mutate } = mutation;
  const set = useCallback(
    (show: boolean) => mutate({ show, key: newIdempotencyKey(), as: acting }),
    [mutate, acting],
  );
  return { set, busy: mutation.isPending, failed: mutation.isError && !mutation.isPending };
}

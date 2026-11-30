"use client";

import {
  keyedWriteResendDelayMs,
  newIdempotencyKey,
  putPhotoConsent,
  queryKeys,
  resendKeyedWrite,
  type ApiClient,
  type IdempotencyKey,
} from "@drop/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import type { Session } from "../../lib/session";

/**
 * H6's delivery-photo switch (F32b plan D7; O24; on the server since 0.13.30, B23c): `PUT /awards/{id}/photo-consent
 * {show}` with one Idempotency-Key per tap, sent as the identity that tapped. Resent once with the same key after no
 * answer, a short 429 or the busy 503 (KeyBusy: the same key's first request still running), as every keyed write
 * (F50). `show: true` may answer 403 CONSENT_REQUIRED: the app's QueryClient asks for the consent, and A1 takes the
 * page's place (the switch mounts afresh after it); `show: false` is never gated. The switch stays busy until the claim is read again (whatever the
 * outcome), so it shows the server's value, never the tap's (rule 2).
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
    retry: resendKeyedWrite,
    retryDelay: keyedWriteResendDelayMs,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.award(dropId) }),
  });
  const { mutate } = mutation;
  const set = useCallback(
    (show: boolean) => mutate({ show, key: newIdempotencyKey(), as: acting }),
    [mutate, acting],
  );
  return { set, busy: mutation.isPending, failed: mutation.isError && !mutation.isPending };
}

"use client";

import {
  idempotencyHeader,
  isOutcomeUnknown,
  newIdempotencyKey,
  queryKeys,
  rateLimitDelayMs,
  shouldRetryMutation,
  shouldRetryRateLimited,
  toProblem,
  unwrap,
  type ApiClient,
  type IdempotencyKey,
} from "@drop/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import type { Session } from "../../lib/session";

/** How a write ended, for the screen (plan D9): done, refused by the claim's state, or neither. */
export type WriteOutcome = "done" | "invalidState" | "failed";

/**
 * Both resends the contract allows: the first, once, when no answer came (a same-key retry replays the stored answer,
 * 0.11.0), and once after a short 429. The same variables, so the same key.
 */
const retry = (failures: number, error: unknown) =>
  shouldRetryMutation(failures, error) || shouldRetryRateLimited(failures, error);
const retryDelay = (_failures: number, error: unknown) => rateLimitDelayMs(error) ?? 0;

/** A coded answer that changed nothing because of where the claim stands, or who asks: read the claim again. */
const rereads = (error: unknown) => {
  const { code } = toProblem(error);
  return code === "INVALID_STATE" || code === "FORBIDDEN";
};

/**
 * E1's and G7's writes (plan D7, D8): `POST /awards/{id}/claim {contactPhone}` and `POST /awards/{id}/callback`. One
 * Idempotency-Key per action, made at the tap; after an unknown outcome it is kept, and the next tap of the same
 * action (the same number, or "Call me again") sends it again. Any definitive answer ends the action. A 200 re-reads
 * the claim and the write stays pending until the re-read lands, so the old screen's button never comes back in
 * between; a 409 or 403 re-reads it too. Nothing is patched from the answer.
 */
export function useClaimWrites({
  api,
  session,
  dropId,
}: {
  api: ApiClient;
  session: Session;
  dropId: string;
}) {
  const acting = useActingAs(session);
  const queryClient = useQueryClient();
  const reread = useCallback(
    () => queryClient.invalidateQueries({ queryKey: queryKeys.award(dropId) }),
    [queryClient, dropId],
  );
  /** The open claim action whose outcome is unknown: its number and key. */
  const openClaim = useRef<{ contactPhone: string; key: IdempotencyKey } | null>(null);
  /** The open "Call me again" whose outcome is unknown. */
  const openCallback = useRef<IdempotencyKey | null>(null);

  const claim = useMutation({
    mutationFn: ({
      key,
      contactPhone,
      as,
    }: {
      key: IdempotencyKey;
      contactPhone: string;
      as: Acting;
    }) =>
      unwrap(
        api.POST("/awards/{dropId}/claim", {
          params: { path: { dropId }, header: idempotencyHeader(key) },
          body: { contactPhone },
          middleware: as.middleware,
        }),
      ),
    retry,
    retryDelay,
    onSuccess: () => reread(),
    onError: (error) => (rereads(error) ? reread() : undefined),
    onSettled: (_data, error, { key }) => {
      if (openClaim.current?.key === key && !(error && isOutcomeUnknown(error))) {
        openClaim.current = null;
      }
    },
  });

  const callback = useMutation({
    mutationFn: ({ key, as }: { key: IdempotencyKey; as: Acting }) =>
      unwrap(
        api.POST("/awards/{dropId}/callback", {
          params: { path: { dropId }, header: idempotencyHeader(key) },
          middleware: as.middleware,
        }),
      ),
    retry,
    retryDelay,
    onSuccess: () => reread(),
    onError: (error) => (rereads(error) ? reread() : undefined),
    onSettled: (_data, error, { key }) => {
      if (openCallback.current === key && !(error && isOutcomeUnknown(error))) {
        openCallback.current = null;
      }
    },
  });

  const { mutateAsync: sendClaim, reset: resetClaim } = claim;
  const { mutateAsync: sendCallback, reset: resetCallback } = callback;

  /** E1's "Confirm details" and the change form's "Save number", with the number in the contract's form. */
  const confirm = useCallback(
    async (contactPhone: string): Promise<WriteOutcome> => {
      resetCallback();
      const open = openClaim.current;
      const key = open?.contactPhone === contactPhone ? open.key : newIdempotencyKey();
      openClaim.current = { contactPhone, key };
      return outcome(sendClaim({ key, contactPhone, as: acting }));
    },
    [acting, sendClaim, resetCallback],
  );

  /** G7's "Call me again". */
  const callAgain = useCallback(async (): Promise<WriteOutcome> => {
    resetClaim();
    const key = openCallback.current ?? newIdempotencyKey();
    openCallback.current = key;
    return outcome(sendCallback({ key, as: acting }));
  }, [acting, sendCallback, resetClaim]);

  /** Forget a finished write's error (a form closed, another screen opened). */
  const clear = useCallback(() => {
    resetClaim();
    resetCallback();
  }, [resetClaim, resetCallback]);

  return {
    confirm,
    callAgain,
    clear,
    claimPending: claim.isPending,
    callbackPending: callback.isPending,
    claimError: claim.error,
    callbackError: callback.error,
  };
}

export type ClaimWrites = ReturnType<typeof useClaimWrites>;

async function outcome(write: Promise<unknown>): Promise<WriteOutcome> {
  try {
    await write;
    return "done";
  } catch (error) {
    return toProblem(error).code === "INVALID_STATE" ? "invalidState" : "failed";
  }
}

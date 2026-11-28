"use client";

// The rename's save (F30c; rule 5): `PATCH /me/handle` with one Idempotency-Key per tap. The key is kept for a resend
// of the same nickname while the outcome is unknown (no answer, a 429, the busy 503: nothing was stored, and an error
// is never stored, so the same key decides again), and dropped by any coded answer or a different nickname (the same
// key with another body is 422). A short wait (`Retry-After` ≤ 10 s, or no answer) is resent once on its own. After
// the 200 `/me` is read again before the sheet says anything (rule 2: never patched); after no answer too, since the
// rename may have landed: when `/me` then has the nickname sent, it is saved.
import {
  ApiError,
  RATE_LIMIT_MAX_WAIT_S,
  isOutcomeUnknown,
  newIdempotencyKey,
  patchHandle,
  queryKeys,
  rateLimitDelayMs,
  shouldRetryMutation,
  toProblem,
  type ApiClient,
  type IdempotencyKey,
  type Schemas,
} from "@drop/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { useActingAs, type Acting } from "../../../lib/acting-as";
import type { Session } from "../../../lib/session";

/** The busy answer's wait (503 `INTERNAL` with `Retry-After`: nothing changed), when short enough to wait through. */
function busyDelayMs(error: unknown): number | null {
  const problem = toProblem(error);
  const seconds =
    error instanceof ApiError && problem.code === "UNKNOWN" ? problem.retryAfterS : undefined;
  return seconds !== undefined && seconds <= RATE_LIMIT_MAX_WAIT_S ? seconds * 1000 : null;
}

const resendDelayMs = (error: unknown) => rateLimitDelayMs(error) ?? busyDelayMs(error);

/** A 429 or the busy 503: the server asked to come back (nothing was changed). */
export function isBusy(error: unknown): boolean {
  const problem = toProblem(error);
  return (
    problem.code === "RATE_LIMITED" ||
    (error instanceof ApiError && problem.code === "UNKNOWN" && problem.retryAfterS !== undefined)
  );
}

type Vars = { handle: string; key: IdempotencyKey; as: Acting };

export function useHandleSave({
  api,
  session,
  onSaved,
}: {
  api: ApiClient;
  session: Session;
  /** After the 200 and `/me`'s re-read, for the identity that tapped. */
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const acting = useActingAs(session);
  const kept = useRef<{ handle: string; key: IdempotencyKey } | null>(null);
  const mutation = useMutation({
    mutationFn: ({ handle, key, as }: Vars) =>
      patchHandle(api, { key, handle, middleware: as.middleware }),
    // Once, with the same variables (the same key): no answer, or a short 429 / busy 503 after its wait.
    retry: (failures, error) =>
      failures < 1 && (shouldRetryMutation(failures, error) || resendDelayMs(error) !== null),
    retryDelay: (_failures, error) => resendDelayMs(error) ?? 0,
    onSuccess: async (_answer, { as }) => {
      kept.current = null;
      await queryClient.invalidateQueries({ queryKey: queryKeys.me });
      if (as.current()) onSaved();
    },
    onError: async (error, { handle, as }) => {
      if (!isOutcomeUnknown(error)) {
        kept.current = null;
        return;
      }
      if (isBusy(error)) return;
      // No answer, or one without a code: the rename may have landed. `/me`'s re-read says which (rule 2): its
      // nickname is the one sent, so it did: saved, as after a 200 (review Q1). The sheet stays busy until then.
      await queryClient.invalidateQueries({ queryKey: queryKeys.me });
      if (queryClient.getQueryData<Schemas["Me"]>(queryKeys.me)?.handle !== handle) return;
      kept.current = null;
      if (as.current()) onSaved();
    },
  });
  const { mutate, reset } = mutation;
  const save = useCallback(
    (handle: string) => {
      const key = kept.current?.handle === handle ? kept.current.key : newIdempotencyKey();
      kept.current = { handle, key };
      mutate({ handle, key, as: acting });
    },
    [mutate, acting],
  );
  const clear = useCallback(() => {
    kept.current = null;
    reset();
  }, [reset]);
  return {
    save,
    /** Forget the last answer and its key (the sheet closed). */
    clear,
    busy: mutation.isPending,
    error: mutation.error,
    /** The nickname the last answer was for. */
    sentHandle: mutation.variables?.handle,
  };
}

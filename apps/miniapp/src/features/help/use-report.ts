"use client";

// I5's send (F34c; rule 5): `POST /support/cases` with one Idempotency-Key per report, made at the Send tap. The key
// is kept for a resend of the same report while its outcome is unknown (no answer, a 429, the busy 503: nothing was
// stored, or the stored 201 comes back), and dropped by the 201, by any other coded answer, or by a changed report (the
// same key with another body is 422). A short wait (`Retry-After` ≤ 10 s, or no answer) is resent once on its own; the
// busy 503 is matched on its status and code (`UNKNOWN` from `INTERNAL`, with `Retry-After`), never on `detail`
// (contract 0.13.22). Nothing is shown as sent before the 201 (rule 2), and no read lists cases, so nothing to refresh.
import {
  ApiError,
  RATE_LIMIT_MAX_WAIT_S,
  isOutcomeUnknown,
  newIdempotencyKey,
  postSupportCase,
  rateLimitDelayMs,
  shouldRetryMutation,
  toProblem,
  type ApiClient,
  type IdempotencyKey,
  type SupportCaseBody,
} from "@drop/api";
import { useMutation } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import type { Session } from "../../lib/session";

/** The busy answer's wait (503 `INTERNAL` with `Retry-After`: nothing changed), when short enough to wait through. */
function busyDelayMs(error: unknown): number | null {
  const problem = toProblem(error);
  const seconds =
    error instanceof ApiError && problem.code === "UNKNOWN" ? problem.retryAfterS : undefined;
  return seconds !== undefined && seconds <= RATE_LIMIT_MAX_WAIT_S ? seconds * 1000 : null;
}

const resendDelayMs = (error: unknown) => rateLimitDelayMs(error) ?? busyDelayMs(error);

type Vars = { body: SupportCaseBody; key: IdempotencyKey; as: Acting };

export function useReport({ api, session }: { api: ApiClient; session: Session }) {
  const acting = useActingAs(session);
  const kept = useRef<{ print: string; key: IdempotencyKey } | null>(null);
  const mutation = useMutation({
    mutationFn: ({ body, key, as }: Vars) =>
      postSupportCase(api, { key, body, middleware: as.middleware }),
    // Once, with the same variables (the same key): no answer, or a short 429 / busy 503 after its wait.
    retry: (failures, error) =>
      failures < 1 && (shouldRetryMutation(failures, error) || resendDelayMs(error) !== null),
    retryDelay: (_failures, error) => resendDelayMs(error) ?? 0,
    onSuccess: () => {
      kept.current = null;
    },
    onError: (error) => {
      if (!isOutcomeUnknown(error)) kept.current = null;
    },
  });
  const { mutate, reset } = mutation;
  const send = useCallback(
    (body: SupportCaseBody) => {
      const print = JSON.stringify(body);
      const key = kept.current?.print === print ? kept.current.key : newIdempotencyKey();
      kept.current = { print, key };
      mutate({ body, key, as: acting });
    },
    [mutate, acting],
  );
  const clear = useCallback(() => {
    kept.current = null;
    reset();
  }, [reset]);
  return {
    send,
    /** Forget the answer and its key (the sheet closed after "Sent"). */
    clear,
    busy: mutation.isPending,
    error: mutation.isError ? mutation.error : null,
    /** The server's case, after the 201. */
    sent: mutation.data ?? null,
  };
}

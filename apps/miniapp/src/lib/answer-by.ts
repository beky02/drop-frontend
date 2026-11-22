import { ApiError } from "@drop/api";

const noAnswer = () =>
  new ApiError({ code: "NETWORK" }, { cause: new Error("no answer by the deadline") });

/**
 * `run`'s answer, or NETWORK at the deadline (F04d D4): the outcome is unknown, so nothing is released by it.
 * The race is for a wait that ignores the signal (a token refresh that hangs, the bridge's load). The abort is for
 * the request: pass the signal to it, and one still waiting for its token then is never sent.
 */
export async function answerBy<T>(
  deadline: number,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const left = deadline - Date.now();
  if (left <= 0) throw noAnswer();
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(noAnswer());
      controller.abort();
    }, left);
  });
  try {
    return await Promise.race([run(controller.signal), late]);
  } finally {
    clearTimeout(timer);
  }
}

// Whose a kept order, a join key or an open send is (F04d D1, D5): `Me.userId`. The session's identity is only a
// number of this page load; the user id is what still holds after a hand-over back to the same person, and a reload.
import { ApiError, meQuery, queryKeys, type ApiClient } from "@drop/api";
import type { QueryClient } from "@tanstack/react-query";
import type { Acting } from "./acting-as";
import { answerBy } from "./answer-by";

const noOwner = (why: string) => new ApiError({ code: "UNKNOWN" }, { cause: new Error(why) });

/**
 * The tap's owner if `/me` has already said. The cache is the current identity's (`forgetPreviousUser`), so it
 * answers only for an action that still holds the session.
 */
export function knownOwner(queryClient: QueryClient, api: ApiClient, as: Acting): string | null {
  if (!as.current()) return null;
  return queryClient.getQueryData(meQuery(api).queryKey)?.userId || null;
}

/** The tap's owner, read if need be, by the deadline. Rejects rather than answering with somebody else. */
export async function ownerOf(
  queryClient: QueryClient,
  api: ApiClient,
  as: Acting,
  deadline: number,
): Promise<string> {
  if (!as.current()) throw noOwner("the session handed over after the tap");
  try {
    const { userId } = await answerBy(deadline, () => queryClient.ensureQueryData(meQuery(api)));
    if (!as.current()) throw noOwner("the session handed over while /me was read");
    if (!userId) throw noOwner("/me without a userId");
    return userId;
  } catch (error) {
    // A read that never answers would hold the next tap's too. The next identity's read is left alone.
    if (as.current() && Date.now() >= deadline) {
      void queryClient.cancelQueries({ queryKey: queryKeys.me });
    }
    throw error;
  }
}

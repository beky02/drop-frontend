// The sessions the mock has handed out.

export const createStore = () => ({
  /**
   * Sessions (F02b): access tokens `mock-access-<n>` with `n` below `accessTokensValidFrom` answer 401
   * UNAUTHENTICATED on user operations (any other token passes); each refresh token works once (reuse revokes the
   * family, drop-backend B04). Expire every session so far: `db.auth.accessTokensValidFrom = db.counters.session + 1`.
   */
  auth: { accessTokensValidFrom: 0, usedRefreshTokens: [] as string[] },
});

/** The sessions handed out so far (`mock-access-<n>`, `mock-refresh-<n>`). */
export const createCounters = () => ({ session: 0 });

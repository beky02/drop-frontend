// Generated from contracts/openapi.yaml (contract VERSION 0.12.1) by `pnpm contract:sync`.
// Do not edit: change the contract in drop-backend, then sync (contracts/SYNC.md).

export interface paths {
    "/auth/telebirr": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Exchange a telebirr mini-app auth code for a DROP session */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        authCode: string;
                    };
                };
            };
            responses: {
                /** @description Session issued */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Session"];
                    };
                };
                /** @description UNAUTHENTICATED (telebirr refused the auth code, or its phone number is not an Ethiopian mobile) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description AGE_RESTRICTED (telebirr KYC date of birth is under 18, or there is no date of birth and the KYC level is below 2; no account is created) | FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (missing, empty or too long authCode, or an unknown field) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                /** @description INTERNAL (telebirr could not be reached or answered something unusable; retry with a fresh auth code) */
                502: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INTERNAL: the server is briefly busy, e.g. too many telebirr exchanges in flight (the auth code was not sent) or a lock wait timed out after the exchange (the code was used). Retry once after `Retry-After` with the same code; if that answers 401, get a fresh code from the telebirr bridge and log in again. */
                503: {
                    headers: {
                        "Retry-After": components["headers"]["RetryAfter"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Rotate the refresh token and get a new access token */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        refreshToken: string;
                    };
                };
            };
            responses: {
                /** @description New session */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Session"];
                    };
                };
                /** @description UNAUTHENTICATED (unknown, expired or revoked refresh token, or the account is no longer active; a reused token revokes the session). Log in again with POST /auth/telebirr. */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (missing, empty or too long refreshToken, or an unknown field) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description RATE_LIMITED (per client IP or per session). The refresh token was **not used**: retry once with the same token after `Retry-After`. */
                429: {
                    headers: {
                        "Retry-After": components["headers"]["RetryAfter"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INTERNAL: briefly busy (a lock wait timed out); the transaction rolled back and the token was **not used**: retry once with the same token after `Retry-After`. */
                503: {
                    headers: {
                        "Retry-After": components["headers"]["RetryAfter"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Profile, limits, today's spend, preferences, break status */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Me */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Me"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/consent": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Accept rules, 18+ and privacy (A1) */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /**
                         * @description The rules version shown to the user; must equal `Me.currentConsentVersion`
                         * @example 2026-11-19
                         */
                        version: string;
                        /** @constant */
                        isAdult: true;
                    };
                };
            };
            responses: {
                /** @description Recorded (also when this version was already accepted) */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (version is not the current one, isAdult missing, or Idempotency-Key reused) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/preferences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update settings (F2) */
        patch: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["PreferencesPatch"];
                };
            };
            responses: {
                /** @description Updated */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Preferences"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description CONSENT_REQUIRED | FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (empty body, unknown field, or Idempotency-Key reused) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
            };
        };
        trace?: never;
    };
    "/me/limits": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Change daily/monthly limits (lower = immediate, raise = after 24 h)
         * @description A value at or below the current limit applies at once and cancels a pending raise of that limit. A higher value becomes `pending*` and applies at `pendingEffectiveAt` (24 h later). Both limits share one `pendingEffectiveAt`, so a new raise restarts the wait for any pending raise. A raise to a value at or below the one already pending keeps the existing time. The maximums are the defaults (ETB 300/day, ETB 2,000/month).
         */
        put: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        dailyLimitSantim?: number;
                        monthlyLimitSantim?: number;
                    };
                };
            };
            responses: {
                /** @description Current and pending limits */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Limits"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description CONSENT_REQUIRED | FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (empty body, value out of range, or Idempotency-Key reused) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/break": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Take a break or self-exclude (F5)
         * @description 24h, 7d and 30d are breaks; 6m is the 6-month self-exclusion (6 calendar months, Addis time). A break never shortens an existing one (`breakUntil` is the later of the two) and can't be ended early. While it lasts, join, bid and a new top-up return 409 `ON_BREAK` with `breakUntil`, and a replayed top-up hands out no payment sheet.
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @enum {string} */
                        duration: "24h" | "7d" | "30d" | "6m";
                    };
                };
            };
            responses: {
                /** @description Break set */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** Format: date-time */
                            breakUntil: string;
                        };
                    };
                };
                401: components["responses"]["Problem"];
                /** @description CONSENT_REQUIRED | FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (unknown duration, or Idempotency-Key reused) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/drops": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists for Home tabs (A2)
         * @description live = LIVE, PAUSED (oldest start first); upcoming = SCHEDULED (soonest start first); results = CLOSED, AWARDED, NO_WINNER, FULFILLED, FORFEITED, CANCELLED, POSTPONED (newest start first: every final status, so a postponed drop never stays among the upcoming ones). DRAFT drops are never listed. Pages of 20; pass `nextCursor` back as `cursor` with the same `status`. The bearer token is optional: with a valid one, every item carries `isRegistered`.
         */
        get: {
            parameters: {
                query: {
                    status: "live" | "upcoming" | "results";
                    cursor?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Page of drops */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            items: components["schemas"]["DropSummary"][];
                            nextCursor: string | null;
                        };
                    };
                };
                /** @description UNAUTHENTICATED (a bearer token was sent but is invalid, expired or revoked; omit it or refresh) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description FORBIDDEN (a token was sent for a suspended or closed account) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (unknown status, or a cursor that is malformed or from another status) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/drops/{dropId}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        /**
         * Drop detail with product, ladder, phases and rules (A3)
         * @description The bearer token is optional; with a valid one the body carries `isRegistered`.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Drop */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DropDetail"];
                    };
                };
                /** @description UNAUTHENTICATED (a bearer token was sent but is invalid, expired or revoked) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description FORBIDDEN (a token was sent for a suspended or closed account) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such drop, or not published yet) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/drops/{dropId}/registrations": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Join the drop and pay the entry fee from DROP balance (A4)
         * @description Open from `registrationOpensAt` until `registrationClosesAt` (the start) while the drop is SCHEDULED. The entry fee is charged once and counts toward the daily and monthly limits. After a 409 INSUFFICIENT_FUNDS (A4b): top up at least max(100, shortfallSantim) and at most `Wallet.topupRoomSantim` (a preset never above that room) with that top-up's **own** key. If the room is less than that minimum, don't offer a new top-up: reopen a pending one with its key, or say what fills the room. Wait until the order is PAID with `notCreditedReason` null, then call again with this join's **original** Idempotency-Key. Failures are not stored, so the retry is evaluated again and the user can never be charged twice. The top-up can itself be refused (e.g. TOPUP_CLOSED_FINAL_PHASE, if the user is in another drop's final phase). While one join of the user to this drop is in progress, another one with a different key answers 503 `INTERNAL` with `Retry-After` at once (nothing charged or stored); retry it with its key. A join that finds the user's wallet busy waits at most 50 ms for it, then answers the same 503.
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description ALREADY_JOINED: the user was already registered (a different Idempotency-Key). Nothing is charged; the body describes the existing registration and `balanceAfterSantim` is the current balance. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["JoinResult"];
                    };
                };
                /** @description Joined. A retry with the same Idempotency-Key returns this stored response again (status 201, same body). */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["JoinResult"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description CONSENT_REQUIRED | FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such drop, or not published yet) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description JOIN_CLOSED (not SCHEDULED, already started, or registration not open yet) | INSUFFICIENT_FUNDS (with shortfallSantim) | LIMIT_REACHED_DAILY | LIMIT_REACHED_MONTHLY | ON_BREAK (with breakUntil) | EXCLUDED | FLAG_OFF (paid entry while paid bidding is off). Nothing was charged or stored. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID, missing or malformed Idempotency-Key, or the key was used for a different request) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
            };
        };
        /** Leave before start (only if no entry fee was paid) */
        delete: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Left (also when the user was not registered) */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Problem"];
                /** @description CONSENT_REQUIRED | FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such drop, or not published yet) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description JOIN_CLOSED (the drop is no longer open for registration) | CANNOT_LEAVE_PAID (an entry fee was paid) */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID, missing or malformed Idempotency-Key, or the key was used for a different request) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/drops/{dropId}/me": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        /** My state in this drop */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description State */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MyDropState"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such drop, or not published yet) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/drops/{dropId}/bids": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        /**
         * Public bid log (paged by sequence)
         * @description No session needed (an Authorization header is ignored). The drop's accepted bids with `seq` greater than `afterSeq`, in `seq` order, at most `limit` of them: page on with the last item's `seq`. Fewer than `limit` items means the log ends there for now (a LIVE drop gets more). Each bid carries what its hash covers (`handle` as hashed, `bidNumber`, `acceptedAt`), its `prevHash` and its `hash`: the rows of `GET /public/drops/{dropId}/log.csv` (TDD §8.1). Any published drop: a SCHEDULED or POSTPONED drop has no bids. `phoneMask` follows the bidder's current choice (null unless they opted in).
         */
        get: {
            parameters: {
                query?: {
                    afterSeq?: number;
                    limit?: number;
                };
                header?: never;
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Bids */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            items: components["schemas"]["PublicBid"][];
                        };
                    };
                };
                /** @description NOT_FOUND (no such drop, or not published yet) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID, `afterSeq` below 0, `limit` outside 1–500, not an integer) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["Busy"];
            };
        };
        put?: never;
        /**
         * Place a bid (one tap; client locks the button until this answers)
         * @description The server looks up the fee (`ladderSantim[expectedBidNumber - 1]`); the client never sends an amount. Every check runs on the database clock under the drop's lock, so a bid and the close can never both win: a bid accepted before the deadline resets the clock, and anything after it is TOO_LATE. **Idempotency (bids differ from the global rule):** the first decision for a key is final. A retry with the same key returns the stored answer, 201 or 409, with the same status and body, even if things have changed since (e.g. a 409 INSUFFICIENT_FUNDS stays 409 after a top-up). Use a new key per tap, and reuse it only to retry a request whose answer you didn't get. 401, 403, 404, 422, 429 and 503 are never stored: a retry is evaluated again. Bid keys are their own namespace: a key used on another route isn't compared with a bid's. **Free tokens:** `useFreeToken: true` uses the token that expires first. If none is usable (or the only one is held by another of your bids at that moment), the bid is paid from the balance instead (at the same fee), which needs paid bidding on (else 409 FLAG_OFF). A token bid moves no money: it doesn't count toward the spend limits, `spentSantim` doesn't include it, and `balanceAfterSantim` is the unchanged balance.
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["BidRequest"];
                };
            };
            responses: {
                /** @description Accepted. A retry with the same Idempotency-Key returns this stored response again (status 201, same body). */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BidAccepted"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description CONSENT_REQUIRED | FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such drop, or not published yet) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description Rejected; never charged. Checked in this order, and the first that applies is the code: NOT_LIVE (not LIVE: not started, paused or over) | TOO_LATE (with lateByMs: how long after the deadline the server decided) | ALREADY_LEADING | NOT_REGISTERED (spectator, or the registration was refunded) | NO_BIDS_LEFT | FEE_CHANGED (expectedBidNumber isn't the next bid number: the UI showed a stale fee; refresh `GET /drops/{dropId}/me`) | EXCLUDED | ON_BREAK (with breakUntil) | INSUFFICIENT_FUNDS (with shortfallSantim) | LIMIT_REACHED_DAILY | LIMIT_REACHED_MONTHLY. FLAG_OFF (paid bidding, or free tokens for `useFreeToken: true`, is switched off) is checked before all of these and again when the fee is paid; while a flag is off it may answer even for a drop that doesn't exist. A retry with the same Idempotency-Key returns this stored response again. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID, a body that isn't exactly BidRequest, missing or malformed Idempotency-Key, or the key was used for a different request: another body or another drop) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                /** @description INTERNAL: briefly busy, a lock didn't come free in time. Nothing was changed or stored: retry after `Retry-After` with the same Idempotency-Key. The causes include a busy drop (other bids, the engine, an admin command) and the bidder's own wallet held by something else: one of their top-ups being settled or credited, their bid or join in another drop, the refunds of a cancelled or postponed drop (which hold each refunded participant's wallet until all of them commit), or telebirr's report of a refund being recorded. A bid never waits for that wallet while it holds the drop: it lets the drop go and tries twice more within about 70 ms, so the drop's other bids never wait for it. Each try is decided when it runs, so one that runs after the deadline is 409 TOO_LATE. Each try counts against the per-user cap across drops (see Rate limits): once that is used up, the bid answers this 503 without trying again. */
                503: {
                    headers: {
                        "Retry-After": components["headers"]["RetryAfter"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/drops/{dropId}/result": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        /**
         * Result (D1-D4)
         * @description For a drop that is over: AWARDED, NO_WINNER, FULFILLED, FORFEITED, CANCELLED or POSTPONED. Any other status is 409 `INVALID_STATE` (no result yet). Public without a session; with one, the response adds the caller's `mine` and `refundedSantim`. An Authorization header that doesn't verify → 401 (call without one).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Result */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DropResult"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (with a session, when the account is suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such drop, or not published yet) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INVALID_STATE (SCHEDULED, LIVE or PAUSED, so the drop isn't over) */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/drops/{dropId}/share": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        /**
         * Deep link and share text in the user's locale
         * @description `url` opens the drop page in the mini-app (the deep link format is configurable until telebirr confirms it). `text` is in the user's locale (`om` falls back to English for now) and names the product, the start time (Addis) and the entry fee.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Share */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** Format: uri */
                            url: string;
                            text: string;
                        };
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such drop, or not published yet) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wallet": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Balance, free tokens, today's spend (F1) */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Wallet */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Wallet"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wallet/ledger": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * History in plain language
         * @description The caller's own entries, newest first, 50 a page. Omit `cursor` for the first page and pass `nextCursor` back unchanged for the next (treat it as opaque); entries added meanwhile never shift the pages. `label` is in the user's saved locale (am, en; om gets English for now). A top-up waiting for room appears only when it is credited (`Wallet.waitingTopupSantim` until then).
         */
        get: {
            parameters: {
                query?: {
                    cursor?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Entries (newest first) */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            items: components["schemas"]["LedgerEntry"][];
                            nextCursor: string | null;
                        };
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (a malformed or empty cursor; omit it for the first page) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wallet/topups": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Create a telebirr top-up order (B2/B3)
         * @description Creates an order and returns the payload for the telebirr payment sheet. We ask telebirr to take no payment after `payableUntil` (15 minutes after the order was created). **A top-up can't be returned to telebirr:** say so before the sheet opens. Nothing is credited here and the client never decides success: after the sheet closes, poll `GET /wallet/topups/{orderId}`. **Crediting:** the balance is credited when telebirr confirms a payment of the order's amount that can be applied and it fits, unless telebirr reported the order refunded: a refund notify, whatever status it carries, or a settlement refund row (see Cap). telebirr's notify says so, or the server finds out by asking. It asks from about 2 minutes after the order was created until it has processed telebirr's answer to a query sent once the order is 24 hours old. A query that failed, or whose answer it couldn't read or process, is repeated at any age. It stops earlier when the order is PAID, or when a fresh notify or an answer reports a payment that can't be applied (another amount, a trade number another PAID order has), or an answer reports a pending order failed or expired with another amount. It starts asking again at any age, also after it stopped, if the order isn't PAID and either a payment notify that the server processes (not a later copy: see the webhook's Copies) comes with an old, future-dated or unreadable `notifyTime`, or the daily settlement check (the last three days) lists a payment of the order's amount. That check never credits by itself. A credit usually takes a few minutes but has no time bound (longer under load or in a telebirr outage), so don't promise one. There is no live event: refetch `GET /wallet`, and send `sub` again in a live drop to refresh `you`. **Cap:** the amount must fit `Wallet.topupRoomSantim`. An open order holds its amount of that room until it is no longer PENDING or is 20 minutes old (5 minutes after `payableUntil`: it may still be paid later), so after a failed attempt to open the sheet retry with the same key instead of creating another. A payment that doesn't fit when it arrives (for example, a drop's refund came in meanwhile) waits: PAID with `notCreditedReason`, and it is credited automatically once the balance has room. A payment for an order that telebirr reported refunded from its side (as above) before it was credited waits too, also if it fits, and is never credited: finance has to settle it (no tool does that yet: show "contact support"). **Final phase:** while the user is registered in a drop that is LIVE or PAUSED in the last of its `phases` (the whole drop if it has one), every new top-up of that user is refused, on any screen, and a replay hands out no payload. An order created earlier is still credited.
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        amountSantim: number;
                    };
                };
            };
            responses: {
                /** @description Order created, or this key's order continued. Open the sheet only if `telebirrPayload` is not null: it is null when a retry continued an order that is already paid, closed or past `payableUntil`. **A retry with the same Idempotency-Key** returns this stored response again (201, same order), with every field as it was except `telebirrPayload`: that is returned only if the order is still PENDING, before `payableUntil` and passes the checks listed under 409 now. Otherwise it is null, still 201 and with no reason, and it can come back if the top-up becomes allowed again before `payableUntil`. The other fields of a replay can be old (`status` still PENDING after the payment): poll the order. **To reopen a sheet, send this POST again with the same key** and open only what it returns: not a payload you kept. If you compare `payableUntil`, do it on server time (`pong.serverTime` of the live socket), never on the device's clock. A new attempt (also after FAILED or EXPIRED) takes a new key. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TopupOrder"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description CONSENT_REQUIRED | FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description FLAG_OFF (top-ups are switched off) | EXCLUDED | ON_BREAK (with breakUntil) | TOPUP_CLOSED_FINAL_PHASE (registered in a drop that is in its final phase) | BALANCE_CAP (more than `Wallet.topupRoomSantim`, which open orders use up too). Checked for a new order and for a retry that continues a payable order, before and again after the call to telebirr (a retry doesn't count its own order). A replay of a stored 201 never answers these: its payload is null instead. This answer moved no money and holds no payload. An order may already be recorded for the key (a check failed after the call, or this is a retry): it keeps the key and holds its room as Cap says, so retry with the same key. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (amountSantim outside 100..100000, or the Idempotency-Key rules) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                /** @description INTERNAL (telebirr could not be reached or refused the order). This answer moved no money and holds no payload. The order is recorded: it keeps the key, and holds its room as Cap says. Retry with the **same** Idempotency-Key: it continues the same order, so there can never be two. */
                502: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INTERNAL (briefly busy). This answer moved no money and holds no payload. An order may already be recorded for the key, and then holds its room as Cap says. Retry after `Retry-After` with the same Idempotency-Key: that order is continued. */
                503: {
                    headers: {
                        "Retry-After": components["headers"]["RetryAfter"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wallet/topups/{orderId}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: string;
            };
            cookie?: never;
        };
        /** Poll top-up status after the payment sheet closes (B4/G4) */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    orderId: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Order */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TopupOrder"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such order of this user) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (orderId is not a UUID) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/awards/{dropId}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        /**
         * Prize claim status for the winner (E1–E3, G7)
         * @description Only the winner of the drop gets an answer. Everyone else gets 403 FORBIDDEN, also for a drop that has no award (not closed yet, no winner, cancelled) or doesn't exist: the answer never says which. While UNCLAIMED, `recipientName` is the account's telebirr KYC name and `contactPhone` the account's own number (the prefill for E1).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Claim */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Claim"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (not the winner of this drop, or the account is suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/awards/{dropId}/claim": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Confirm details (E1); the name comes from telebirr KYC and cannot be changed
         * @description The first call confirms the details: the recipient name is copied from the account's telebirr KYC name (it is checked against an ID at handover) and `contactPhone` is the number the call desk will call (it may differ from the account's number) → DETAILS_CONFIRMED (E2). Later calls change the contact phone while the status is DETAILS_CONFIRMED, CALLING, CALLBACK_REQUESTED or UNREACHABLE; a call while UNREACHABLE (a new number or the same one) also asks for a call (CALLBACK_REQUESTED). From DELIVERY_AGREED on, the number can only be changed on the phone with the call desk. Not after `claimDeadline`. A retry with the same Idempotency-Key returns the stored response, with `recipientName`, `contactPhone` and `agreedSlot.place` as they are now (the server doesn't keep personal data with the key: after the 90-day deletion they are empty).
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description An Ethiopian mobile number in E.164 form (+2519… or +2517…), ASCII digits */
                        contactPhone: string;
                    };
                };
            };
            responses: {
                /** @description Claim */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Claim"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description CONSENT_REQUIRED | FORBIDDEN (not the winner of this drop, or the account is suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INVALID_STATE: the claim is past DETAILS_CONFIRMED, CALLING, CALLBACK_REQUESTED and UNREACHABLE (from DELIVERY_AGREED on, or ended), or `claimDeadline` has passed. Nothing was changed. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID, a contactPhone that isn't an Ethiopian mobile number, another field, a missing or malformed Idempotency-Key, or the key was used for a different request) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                503: components["responses"]["Busy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/awards/{dropId}/callback": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * "Call me again" (G7)
         * @description From UNREACHABLE or CALLING → CALLBACK_REQUESTED: the call desk calls again, and two more unanswered calls are needed before the claim is UNREACHABLE again. While DETAILS_CONFIRMED or CALLBACK_REQUESTED a call is already due: 200 with nothing changed. Not after `claimDeadline`. Takes no body. A retry with the same Idempotency-Key returns the stored response, with the personal fields as they are now (see `…/claim`).
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Claim */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Claim"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description CONSENT_REQUIRED | FORBIDDEN (not the winner of this drop, or the account is suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INVALID_STATE: UNCLAIMED (confirm the details first), from DELIVERY_AGREED on, ended, or `claimDeadline` has passed. Nothing was changed. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID, missing or malformed Idempotency-Key, or the key was used for a different request) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                503: components["responses"]["Busy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/support/cases": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Report a problem (F6), optionally with bid receipt ids
         * @description Consent-gated and rate limited per user. `bidIds` are receipt ids (`BidAccepted.bidId`) of the caller's own bids: at most 10, no repeats. An id that isn't one of the caller's bids, or doesn't exist, is 422 `VALIDATION` (the same answer either way). With `dropId`, every listed bid must be in that drop; a `dropId` that isn't a published drop is 422 too. `message`: 1–2000 characters, not only spaces; control characters other than line breaks and tabs → 422. The case is kept for the support team, who may contact the user; the message is never shown to other users. A retry with the same Idempotency-Key returns the stored 201.
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @enum {string} */
                        category: "BID" | "PAYMENT" | "PRIZE" | "ACCOUNT" | "OTHER";
                        /** Format: uuid */
                        dropId?: string;
                        bidIds?: string[];
                        message: string;
                    };
                };
            };
            responses: {
                /** @description Case created. A retry with the same Idempotency-Key returns this stored response. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** Format: uuid */
                            caseId: string;
                            /** Format: date-time */
                            createdAt: string;
                        };
                    };
                };
                401: components["responses"]["Problem"];
                /** @description CONSENT_REQUIRED | FORBIDDEN (account suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (a body that isn't exact, a bid id that isn't the caller's, bids of another drop, an unknown drop, a bad message, a missing or malformed Idempotency-Key, or the key was used for a different request) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                503: components["responses"]["Busy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/live/ticket": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * One-time WebSocket ticket (60 s). Open its url (wss://…/v1/live?ticket=…)
         * @description Get one ticket per connection, right before connecting: it works once, within 60 s
         *     (`ws-events.schema.json` has the messages and close codes).
         *     - No Authorization header → a spectator ticket: public messages only.
         *     - With a session → a ticket bound to it. The connection also gets your own `you` messages for drops you
         *       are registered in, and is closed (4401) when the session ends or the account stops being active.
         *       Consent isn't needed. An Authorization header that doesn't verify → 401 (call without one to watch
         *       as a spectator).
         *     - No Idempotency-Key: every call returns a new ticket. Rate limited per user (without a session, per
         *       client IP).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Ticket */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @description The one-time ticket alone */
                            ticket: string;
                            /** @description The URL to open, ticket included (`wss://…/v1/live?ticket=…`) */
                            url: string;
                            /**
                             * Format: date-time
                             * @description Connect before this time
                             */
                            expiresAt: string;
                        };
                    };
                };
                /** @description UNAUTHENTICATED: an Authorization header was sent but doesn't verify (missing, expired or revoked session). Call without one to watch as a spectator. */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description FORBIDDEN (the account is suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                503: components["responses"]["Busy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/drops/{dropId}/log.csv": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        /**
         * Full bid log with its hash chain (CSV)
         * @description No session needed (an Authorization header is ignored). `text/csv; charset=utf-8`, RFC 4180, CRLF line ends.
         *     Header `seq,handle,bid_number,accepted_at,prev_hash,hash`. Row 0 is the genesis, `0,,,,,<hash_0>`, then one
         *     row per accepted bid in `seq` order (the same values as `GET /drops/{dropId}/bids`; times as
         *     `YYYY-MM-DDTHH:MM:SS.mmmZ`, hashes lowercase hex). The last row's `hash` is the drop's `finalHash`. Before
         *     the drop starts (no genesis yet: SCHEDULED, POSTPONED, cancelled before the start) the header alone; a LIVE
         *     drop gives the log so far.
         *     - `hash_0 = sha256(dropId|startAt|ladderSantim|phases)` and
         *       `hash_n = sha256(hash_{n-1}|dropId|seq|handle|bid_number|accepted_at)`: fields joined with `|`, UTF-8;
         *       `ladderSantim` comma-separated, `phases` as `[[fromS,resetS],…]` without spaces, `startAt` the drop's
         *       scheduled `startAt` (see `contracts/README.md` and `golden/hash_chain_cases.csv`).
         *     - Check it with `python tools/verify_hash_chain.py log.csv --terms drop.json --final <finalHash>`, where
         *       `drop.json` is the saved body of `GET /drops/{dropId}` and `finalHash` the drop's line in the daily root
         *       (see `contracts/README.md`; without `--final` an OK isn't anchored to anything published).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description CSV */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/csv": string;
                    };
                };
                /** @description NOT_FOUND (no such drop, or not published yet) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["Busy"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/hash/daily/{date}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Daily root hash over the drops that ended that day (Addis time)
         * @description No session needed. `date` is an Africa/Addis_Ababa calendar day. The server publishes a day once it is over:
         *     from 00:05 Addis the next day, later if a drop due to end that day is still running. Before that, and for days
         *     before the first drop ended, 404 `NOT_FOUND`. Once published, a day's root never changes.
         *     - **The day's drops** are those that ended that day and have a hash chain: drops that closed (AWARDED,
         *       NO_WINNER, and later FULFILLED or FORFEITED) by their `closedAt`, and drops cancelled after their start by
         *       the time of the cancel. POSTPONED drops and drops cancelled before the start have no chain and are in no
         *       root. Each drop is in exactly one day's root. `status` is the drop's status when the root was published.
         *     - `rootHash` = sha256 of the drops' `finalHash`es (lowercase hex) sorted ascending and joined with `|`, as
         *       UTF-8, in lowercase hex. A day without drops has the hash of the empty string,
         *       `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. `drops` is in that sorted order.
         *     - Each `finalHash` equals that drop's `GET /drops/{dropId}/result` `finalHash` and the last row of its
         *       `log.csv`. Check a root with `python tools/verify_daily_root.py root.json` (the body saved as a file).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    date: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Root */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** Format: date */
                            date: string;
                            rootHash: string;
                            /** Format: date-time */
                            publishedAt: string;
                            drops: {
                                /** Format: uuid */
                                dropId: string;
                                finalHash: string;
                                /** @enum {string} */
                                status: "AWARDED" | "NO_WINNER" | "FULFILLED" | "FORFEITED" | "CANCELLED";
                                /** Format: date-time */
                                endedAt: string;
                            }[];
                        };
                    };
                };
                /** @description NOT_FOUND (that day isn't published yet, or is before the first drop ended) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (not a `YYYY-MM-DD` date) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/webhooks/telebirr/payment": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * telebirr payment notify (signature checked, credited at most once)
         * @description Called by telebirr, not by clients: no session, consent or Idempotency-Key. An order is credited at most once, however often a message comes. **Verified** means: signed by telebirr, within the size limit (8 KiB by default; a larger body is never verified), for this merchant, and a payment or refund notify. Any other body that arrived counts as unverified: over the rate limit it is answered 429 and not stored, else its first KiB is stored, with its size and hash if it was within the size limit, and it is answered 400. **Copies** (the same signed fields): a verified message is stored as received for its first 3 copies, and each of those is processed. So is a later copy while none has been processed. Once 3 copies are stored and one was processed (or, for one answered 400, flagged), later copies are answered again without being stored or processed. A copy that can be read when none of the stored ones could is stored once more and processed. **Only this spelling of the path** reaches the operation: any percent-encoding, another case, an empty segment or a trailing slash is 404, and nothing is stored. **A payment notify** decides only if its `notifyTime` is fresh (at most 24 hours old and 5 minutes ahead). One with an older, future-dated or unreadable `notifyTime` only makes the server ask telebirr if it names an order of ours that isn't PAID (an unknown order is flagged, below), and that answer decides: the notify's amount isn't judged. If the order is PAID, nothing is asked and the notify is compared with the payment (see below). One without a `notifyTime` field is malformed. **Flagged to finance and answered 200:** an unknown order; another amount, in a fresh notify or about a PAID order; a fresh notify that would make the order PAID with a trade number another PAID order has (not credited); a message that contradicts a PAID order; a payment that has to wait for room; a fresh notify timed after `payableUntil` that makes the order PAID (credited or waiting all the same). **Answered 400:** a verified message that is malformed is stored and flagged. A refund notify is never applied as a payment (DROP makes no refunds): it is stored and flagged, and if it names an order of ours that isn't credited yet, it holds that credit.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            responses: {
                /** @description Taken in, only after commit: applied, flagged, left for a query to telebirr, changing nothing, or a copy of one that was processed. Empty body. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description VALIDATION: unverified, verified but malformed, a refund notify, or the body didn't arrive within a few seconds. No payment is applied, but a verified one can still open cases and hold a credit (see above). Stored if it arrived: an unverified one in part, a verified one for its first 3 copies. After a body that didn't arrive whole (too large, or too slow), the server closes the connection. */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description RATE_LIMITED: too many unverified bodies (from this address, its network or overall). The body isn't stored. A verified message (as defined above) is never limited After a body that didn't arrive whole, the server closes the connection. */
                429: {
                    headers: {
                        "Retry-After": components["headers"]["RetryAfter"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INTERNAL: briefly busy, also when this server has too many notifies in progress. The message may have been stored, and applied in part or in full (credited or flagged): send it again. A repeat never credits twice. */
                503: {
                    headers: {
                        "Retry-After": components["headers"]["RetryAfter"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/drops": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * All drops with ops fields
         * @description Roles ADMIN, OPS, FINANCE, COMPLIANCE. Newest start first.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Drops */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminDropRow"][];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (the admin role may not list drops) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        /**
         * Create a drop (validates ladder and phases against guardrails)
         * @description Roles ADMIN, OPS. The drop starts as DRAFT; users see it only after publish.
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["AdminDropCreate"];
                };
            };
            responses: {
                /** @description Created (DRAFT). A retry with the same Idempotency-Key returns this stored response. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DropDetail"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (the admin role may not create drops) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description LADDER_INVALID (with `reason`: the first fee-ladder or entry-fee guardrail broken, same order as `ladder_validation_cases.csv`) | VALIDATION (a phase or schedule rule, an unknown product or one with no image, a malformed body, or Idempotency-Key reuse; `errors[].loc` names the field) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/drops/{dropId}/{action}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
                action: "publish" | "pause" | "resume" | "cancel";
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Lifecycle command. pause/resume/cancel need a second approver.
         * @description publish (roles ADMIN, OPS): DRAFT → SCHEDULED, only while `startAt` is at least 30 minutes away (the funding gate runs at T−30 min) and the product has an image (else 409 INVALID_STATE); the guardrails are checked again. Once published, a drop's product, entry fee, ladder, phases and safety stop never change. publish ignores `approvalId`. **pause, resume and cancel** (roles ADMIN, OPS) need two different admins. The first sends the command without `approvalId` → 202 with a PENDING `AdminApproval`; nothing changes yet, and the request expires at its `expiresAt`. Another admin sends the same command for the same drop with that `approvalId` → the command is applied (200 `AdminDropRow`). Approving your own request, or the cancel of a drop you created (scheduled; PRD §8), answers 409 NEEDS_APPROVAL. The admin who published it may approve its cancel, so two admins can always cancel a drop: its creator requests, the other approves. Each admin may have one pending request per command and drop (a second one answers 409 INVALID_STATE); other admins may make their own, so nobody can hold a command for everyone. Once one request is applied, the other requests for that command on the drop are set aside (SUPERSEDED): approving one answers 409 INVALID_STATE. pause: a LIVE drop before its deadline → PAUSED; bids answer NOT_LIVE, and the clock, the phases and the safety stop stop counting. resume: PAUSED → LIVE; the paused time is excluded from the phases and the safety stop, and the deadline becomes now + the longer of the time that was left at the pause and the current reset, capped at the safety stop. cancel: a SCHEDULED, PAUSED, or LIVE (before its deadline) drop → CANCELLED; every entry fee and bid fee paid in it is refunded at once, and every free token used in it is given back as a new token valid for 30 days. A LIVE drop whose deadline has passed is being closed: it can't be paused or cancelled (409 INVALID_STATE), and its last bidder wins. The requester's `reason` of a pause or a cancel is shown to users (WS `paused` / `cancelled`, `DropResult.cancelReason`); the approver's `reason` is their note in the audit log. Every `reason` goes into the hash-chained audit log, which can't be erased: it must not contain phone numbers, runs of 7 or more digits (whatever separates them, after Unicode NFKC), emails (also spelled "(at)"), links, control or format characters, or other personal data (422).
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    dropId: components["parameters"]["DropId"];
                    action: "publish" | "pause" | "resume" | "cancel";
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        reason: string;
                        /**
                         * Format: uuid
                         * @description pause, resume and cancel only: the `approvalId` of another admin's pending request for this drop and command, to approve and apply it. Omit it to request the command. A UUID (else 422).
                         */
                        approvalId?: string;
                    };
                };
            };
            responses: {
                /** @description Applied. A retry with the same Idempotency-Key returns this stored response. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminDropRow"];
                    };
                };
                /** @description Requested (pause, resume or cancel without `approvalId`): waiting for a second admin. A retry with the same Idempotency-Key returns this stored response. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminApproval"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (the admin role may not run this command) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such drop) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INVALID_STATE (the drop's status, its start time, its deadline or its product doesn't allow this command, e.g. not a DRAFT, the start is less than 30 minutes away, the deadline has passed or the product has no image; or you already have a request for this command pending; or the approval has expired, was already used, or was set aside because another request for the command was applied; `detail` says why) | NEEDS_APPROVAL (another admin must approve it: you made this request, or you created the drop you are cancelling) | BALANCE_CAP (cancel only, rare: one participant's refund would take their balance over the 200000 hard ceiling. Nothing was cancelled or refunded, and the request stays PENDING until its `expiresAt`: approve it again with the same approvalId once that balance has room, or make a new request after it expired. No admin route or tool makes room yet (the user's own paid join or bid in another drop can): escalate to finance. Meanwhile a LIVE drop can be paused before its deadline and cancelled from PAUSED later; a SCHEDULED one can't be paused) */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description LADDER_INVALID (with `reason`) | VALIDATION (unknown action, a reason that is too short or holds personal data, a phase or schedule rule, an `approvalId` that is malformed, unknown, or for another drop or command, or Idempotency-Key reuse) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["Busy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/claims": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Call queue (waiting, callback requested, unreachable, delivery in progress)
         * @description Roles OPS and SUPPORT only: the rows carry winners' contact phones (every other role → 403). Claims that are not ended, in this order: CALLBACK_REQUESTED, DETAILS_CONFIRMED, CALLING, UNREACHABLE, DELIVERY_AGREED, OUT_FOR_DELIVERY; within a status, the earliest `claimDeadline` first. At most 500 rows. Awards nobody has claimed yet (UNCLAIMED) are not listed: there is no contact phone to call. `overdue`: the deadline has passed and the claim isn't ended. The 14-day job forfeits UNCLAIMED and UNREACHABLE awards at the deadline; an overdue claim in another status waits for OPS (deliver it, or forfeit it with a reason).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Claims */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminClaimRow"][];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (not OPS or SUPPORT) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/claims/{dropId}/attempts": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Log a call attempt
         * @description Roles OPS and SUPPORT. The attempt is stored with the admin's id and the server time. In DETAILS_CONFIRMED, CALLING, CALLBACK_REQUESTED or UNREACHABLE: REACHED and BUSY → CALLING; WRONG_NUMBER → UNREACHABLE; NO_ANSWER → UNREACHABLE when this round of calls (since the details were confirmed or the last "call me again") has at least two NO_ANSWER attempts after its last REACHED, the first and the last at least 2 hours apart, else CALLING. From UNREACHABLE, NO_ANSWER and WRONG_NUMBER leave it UNREACHABLE. On entering UNREACHABLE the winner gets an SMS (to the account's own number) and sees G7, once per round. In DELIVERY_AGREED or OUT_FOR_DELIVERY the attempt is logged and the status is unchanged. Also after `claimDeadline`. A retry with the same Idempotency-Key returns the stored response, with the personal fields as they are now.
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @enum {string} */
                        outcome: "REACHED" | "NO_ANSWER" | "BUSY" | "WRONG_NUMBER";
                        /** @description For the call desk. No phone numbers or other personal data (→ 422). */
                        note?: string;
                    };
                };
            };
            responses: {
                /** @description Updated claim */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Claim"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (not OPS or SUPPORT) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (the drop has no award) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INVALID_STATE (UNCLAIMED, DELIVERED or FORFEITED). Nothing was stored. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID, an unknown outcome or field, a note that is empty, too long or holds personal data, a missing or malformed Idempotency-Key, or the key was used for a different request) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["Busy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/claims/{dropId}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Agreed slot, out for delivery, delivered (photo + ID check), forfeited
         * @description Role OPS only. `status` says what happens; the other fields are required with it and refused without it: **DELIVERY_AGREED** with `agreedSlot`: from CALLING once this round has a REACHED attempt, or from DELIVERY_AGREED / OUT_FOR_DELIVERY (a new slot). **OUT_FOR_DELIVERY**: from DELIVERY_AGREED. **DELIVERED** with `proof` (`idChecked` must be true: the recipient's ID matched the KYC name): from OUT_FOR_DELIVERY; the award and the drop become FULFILLED. **FORFEITED** with `reason`: from any status that hasn't ended, UNCLAIMED included; the award and the drop become FORFEITED. Also after `claimDeadline`. Every change is audited (without the place or the phone). While the `PRIZE_FULFILLMENT_ENABLED` flag is OFF (the default), OUT_FOR_DELIVERY answers 409 FLAG_OFF: no real prize ships. Recording the delivery of a prize already OUT_FOR_DELIVERY is allowed with the flag OFF. A retry with the same Idempotency-Key returns the stored response, with the personal fields as they are now.
         */
        patch: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @enum {string} */
                        status: "DELIVERY_AGREED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "FORFEITED";
                        agreedSlot?: {
                            /** Format: date-time */
                            at: string;
                            place: string;
                        };
                        proof?: {
                            /** Format: uri */
                            photoUrl: string;
                            /**
                             * @description The recipient's ID matched the KYC name
                             * @constant
                             */
                            idChecked: true;
                        };
                        /** @description Only with FORFEITED. Audited; no phone numbers or other personal data (→ 422). */
                        reason?: string;
                    };
                };
            };
            responses: {
                /** @description Updated claim */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Claim"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (not OPS) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (the drop has no award) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INVALID_STATE (the status doesn't allow it, or DELIVERY_AGREED without a REACHED attempt in this round) | FLAG_OFF (OUT_FOR_DELIVERY while PRIZE_FULFILLMENT_ENABLED is OFF: no real prize ships; checked after the 404). Nothing was changed. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID, a field missing for the status or sent with another one, `idChecked` false, a photo URL that isn't https, a place with control or formatting characters, a reason that is too short or holds personal data, a missing or malformed Idempotency-Key, or the key was used for a different request) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["Busy"];
            };
        };
        trace?: never;
    };
    "/admin/reports/drops/{dropId}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        /**
         * Per-drop report (registrations, bidders, bids, fees from the ledger, cost, net, winner, delivery)
         * @description Roles ADMIN, OPS, FINANCE, COMPLIANCE. Any drop, DRAFT included. Read in one snapshot. Money comes from the ledger, whatever the entries' dates: see `AdminDropReport`.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    dropId: components["parameters"]["DropId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Report */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminDropReport"];
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (SUPPORT) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such drop) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/reports/drops": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The month's drops, one CSV row each
         * @description Roles ADMIN, OPS, FINANCE, COMPLIANCE. `text/csv; charset=utf-8`, RFC 4180, CRLF. One row per drop that ended in that Africa/Addis_Ababa month (closed, cancelled or postponed), ordered by `endedAt` then `dropId`. The columns are the fields of `AdminDropReport`, in its `required` order, named as there; null is an empty cell and `fundingRatio` a decimal with 4 places. Each row's money covers the drop's own ledger entries whatever their dates, so the month's ledger totals (`/admin/reports/compliance`) differ from the sum of these rows by design.
         */
        get: {
            parameters: {
                query: {
                    /** @description An Africa/Addis_Ababa month, `YYYY-MM` */
                    month: components["parameters"]["ReportMonth"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description CSV */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/csv": string;
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (SUPPORT) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (`month` missing or not `YYYY-MM` between 2000-01 and 2099-12) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/reports/compliance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Monthly compliance pack for Ethio Telecom and the regulator (CSV)
         * @description Roles ADMIN, FINANCE, COMPLIANCE. `text/csv; charset=utf-8`, RFC 4180, CRLF, header `section,metric,value`,
         *     read in one snapshot. The period is the Africa/Addis_Ababa month, `[start, next month's start)`; money is
         *     integer santim; ratios are basis points (1/100 of a percent) rounded half up from integers, or a decimal with
         *     4 places for `funding.ratio`. Every metric below is always present (0 when nothing happened); `fairness` has
         *     one row per published day of the month.
         *     - `meta`: `month`, `period_start`, `period_end` (UTC), `generated_at`, `contract_version`, `complete`
         *       (`true` once the month is over by the server's clock plus 5 minutes, no drop is still due to end in it
         *       and no transaction from before its end is open; until then the numbers may still change).
         *     - `drops`: `started`; `ended.<STATUS>` for AWARDED, NO_WINNER, FULFILLED, FORFEITED, CANCELLED, POSTPONED (by
         *       when they ended: closed, cancelled or postponed, counted under their status now).
         *     - `people`: `new_users`, `joined_users` (distinct users who joined a drop), `bidders` (distinct users with an
         *       accepted bid), `spenders` (distinct users whose net fees in the period are above 0) and
         *       `spenders_net_santim` (Σ of those spenders' net fees).
         *     - `ledger`: `<TYPE>.count` and `<TYPE>.santim` (signed sum) for every ledger type, entries created in the
         *       period; `fees.gross_santim` (entry + bid fee debits), `fees.refunded_santim` (reversals of fee debits
         *       created in the period, whatever the debit's date) and `fees.net_santim`.
         *     - `free_tokens`: `granted`, `used`, `expired` (expired unused in the period).
         *     - `responsible_play`: `daily_limit_refused_users` and `monthly_limit_refused_users` (distinct users with a bid
         *       refused by that limit), and `daily_limit_refused_users_bp` and `monthly_limit_refused_users_bp`, their
         *       share of the users who tried to bid (accepted or refused); `breaks_started.24h`, `.7d`, `.30d` and
         *       `self_exclusions_started` (6 months); `top1pct.users` and `top1pct.share_bp`, `top5pct.users` and
         *       `top5pct.share_bp`: the top ceil(n × p) spenders by net fees and their share of `spenders_net_santim`
         *       (PRD §7.2). That total leaves out users whose net is 0 or below (a refund this month of an earlier
         *       month's fee), so it can exceed `fees.net_santim`.
         *     - `funding`: `fees_santim` and `cost_santim` (Σ `feesCollectedSantim` and `costCountedSantim` of the drops
         *       that ended in the period, as in `/admin/reports/drops`) and `ratio` (empty when the cost is 0).
         *     - `winners`: `awards` (drops won), `delivered`, `forfeited`.
         *     - `support`: `cases.<CATEGORY>` for every category.
         *     - `fairness`: `root.<YYYY-MM-DD>` = that day's published `rootHash`.
         */
        get: {
            parameters: {
                query: {
                    /** @description An Africa/Addis_Ababa month, `YYYY-MM` */
                    month: components["parameters"]["ReportMonth"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description CSV */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/csv": string;
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (OPS, SUPPORT) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (`month` missing or not `YYYY-MM` between 2000-01 and 2099-12) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/support/cases": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Support cases, newest first
         * @description Roles SUPPORT and OPS only (the rows carry users' messages; every other role → 403). Pages of 100, newest first; pass `nextCursor` back as `cursor` (null on the last page). A cursor is opaque: a malformed one → 422. The user is named by id and handle, never by phone number. Each read is logged with the admin's id and the number of rows.
         */
        get: {
            parameters: {
                query?: {
                    cursor?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Cases */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            items: components["schemas"]["AdminSupportCase"][];
                            nextCursor: string | null;
                        };
                    };
                };
                401: components["responses"]["Problem"];
                /** @description FORBIDDEN (not SUPPORT or OPS) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (a malformed cursor) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** @enum {string} */
        ErrorCode: "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "RATE_LIMITED" | "FLAG_OFF" | "NOT_LIVE" | "TOO_LATE" | "NOT_REGISTERED" | "ALREADY_LEADING" | "NO_BIDS_LEFT" | "INSUFFICIENT_FUNDS" | "LIMIT_REACHED_DAILY" | "LIMIT_REACHED_MONTHLY" | "ON_BREAK" | "EXCLUDED" | "FEE_CHANGED" | "JOIN_CLOSED" | "ALREADY_JOINED" | "CANNOT_LEAVE_PAID" | "BALANCE_CAP" | "TOPUP_CLOSED_FINAL_PHASE" | "LADDER_INVALID" | "NEEDS_APPROVAL" | "CONSENT_REQUIRED" | "AGE_RESTRICTED" | "INVALID_STATE" | "INTERNAL";
        Problem: {
            /** @example https://drop.et/problems/too-late */
            type: string;
            title: string;
            status: number;
            code: components["schemas"]["ErrorCode"];
            detail?: string;
            /** @description Only for INSUFFICIENT_FUNDS */
            shortfallSantim?: number;
            /** @description Only for TOO_LATE: how long after the deadline the server decided */
            lateByMs?: number;
            /**
             * Format: date-time
             * @description Only for ON_BREAK
             */
            breakUntil?: string;
            /**
             * @description Only for LADDER_INVALID (always present with it). NOT_WHOLE_ETB is checked first: a fee or entry fee that isn't a multiple of 100 santim. Then the first guardrail the ladder or entry fee breaks, in the order of golden/ladder_validation_cases.csv (whole ETB): LADDER_LENGTH, FEE_NOT_POSITIVE, FEE_ABOVE_50, NOT_NON_DECREASING / STEP_ABOVE_1_7X (pair by pair), ENTRY_OUT_OF_RANGE, TOTAL_ABOVE_200.
             * @enum {string}
             */
            reason?: "LADDER_LENGTH" | "FEE_NOT_POSITIVE" | "FEE_ABOVE_50" | "NOT_NON_DECREASING" | "STEP_ABOVE_1_7X" | "ENTRY_OUT_OF_RANGE" | "TOTAL_ABOVE_200" | "NOT_WHOLE_ETB";
            /** @description Only for VALIDATION — which fields failed (inputs are never echoed) */
            errors?: {
                loc: (string | number)[];
                msg: string;
                type: string;
            }[];
        };
        Session: {
            accessToken: string;
            refreshToken: string;
            /** @description Access token lifetime in seconds (900) */
            expiresIn: number;
            /** @description True until the current rules version is accepted */
            consentRequired: boolean;
        };
        Preferences: {
            /** @enum {string} */
            locale: "am" | "en" | "om";
            /** @description Opt-in; default false */
            showMaskedPhone: boolean;
            remindersEnabled: boolean;
            smsReminders: boolean;
            newDropAlerts: boolean;
        };
        PreferencesPatch: {
            /** @enum {string} */
            locale?: "am" | "en" | "om";
            showMaskedPhone?: boolean;
            remindersEnabled?: boolean;
            smsReminders?: boolean;
            newDropAlerts?: boolean;
        };
        Limits: {
            dailyLimitSantim: number;
            monthlyLimitSantim: number;
            todaySpentSantim: number;
            monthSpentSantim: number;
            pendingDailyLimitSantim: number | null;
            pendingMonthlyLimitSantim: number | null;
            /** Format: date-time */
            pendingEffectiveAt: string | null;
        };
        Me: {
            /** Format: uuid */
            userId: string;
            /** @example Selam_42 */
            handle: string;
            /** @description KYC name, private (only ever sent to its owner) */
            displayName: string;
            /** @example +251 9•• ••• •42 */
            phoneMasked: string;
            kycLevel: number;
            /** @description The rules version this user accepted */
            consentVersion: string | null;
            /** @description True while consentVersion != currentConsentVersion */
            consentRequired: boolean;
            /** @description The version POST /me/consent expects */
            currentConsentVersion: string;
            preferences: components["schemas"]["Preferences"];
            limits: components["schemas"]["Limits"];
            /**
             * Format: date-time
             * @description End of a break or of the 6-month self-exclusion (both from POST /me/break), while in the future. Join, bid and a new top-up answer 409 ON_BREAK until then, and a replayed top-up has no payment sheet.
             */
            breakUntil: string | null;
            /**
             * Format: date-time
             * @description End of an exclusion set by DROP operations (never by POST /me/break), while in the future. Join, new top-up and bid answer 409 EXCLUDED until then, and a replayed top-up has no payment sheet.
             */
            excludedUntil: string | null;
            freeTokens: number;
        };
        Phase: {
            /** @description Seconds since start (pauses excluded) */
            fromS: number;
            resetS: number;
        };
        Product: {
            /** Format: uuid */
            id: string;
            name: string;
            /**
             * Format: uri
             * @description The main image (= images[0])
             */
            image: string;
            images: string[];
            specs?: {
                [key: string]: string;
            };
            /** @enum {string} */
            condition: "NEW" | "USED" | "REFURBISHED";
            warranty?: string | null;
            referencePriceSantim?: number | null;
            /** @example Avg of 3 Addis retailers, 12 Nov */
            referenceSource?: string | null;
            retailerReference?: string | null;
            deliveryTerms?: string;
        };
        /**
         * @description DRAFT appears only in /admin/* responses; user endpoints never return a DRAFT drop. POSTPONED is final (the funding gate found too few registrations and refunded every entry fee; a new date is a new drop). A drop that ends goes straight to AWARDED (it had bids) or NO_WINNER, so CLOSED is reserved and not produced today.
         * @enum {string}
         */
        DropStatus: "DRAFT" | "SCHEDULED" | "POSTPONED" | "LIVE" | "PAUSED" | "CLOSED" | "AWARDED" | "NO_WINNER" | "FULFILLED" | "FORFEITED" | "CANCELLED";
        DropSummary: {
            /** Format: uuid */
            id: string;
            status: components["schemas"]["DropStatus"];
            /** Format: date-time */
            startAt: string;
            /**
             * Format: date-time
             * @description Joining opens here; before it the drop is visible but join answers 409 JOIN_CLOSED
             */
            registrationOpensAt: string;
            /** Format: date-time */
            deadlineAt?: string | null;
            product: {
                name: string;
                /** Format: uri */
                image: string;
            };
            entryFeeSantim: number;
            registeredCount: number;
            bidCount?: number;
            winnerHandle?: string | null;
            /** @description Only when the request carried a valid bearer token */
            isRegistered?: boolean;
        };
        DropDetail: components["schemas"]["DropSummary"] & {
            product: components["schemas"]["Product"];
            ladderSantim: number[];
            phases: components["schemas"]["Phase"][];
            maxDurationS: number;
            /** @description entry + sum(ladder) */
            maxSpendSantim: number;
            /**
             * Format: date-time
             * @description The start time
             */
            registrationClosesAt: string;
        };
        JoinResult: {
            /** Format: uuid */
            dropId: string;
            entryFeeSantim: number;
            balanceAfterSantim: number;
            /** Format: date-time */
            registeredAt: string;
        };
        MyDropState: {
            isRegistered: boolean;
            entryPaidSantim: number;
            bidsUsed: number;
            /** @description entry fee + bid fees paid from the balance (token bids cost nothing) */
            spentSantim: number;
            nextBidNumber: number | null;
            nextFeeSantim: number | null;
            /** @description LIVE or PAUSED: you made the last bid. AWARDED, FULFILLED, FORFEITED: you won. Always false on a CANCELLED drop (nobody wins it). */
            isLeader: boolean;
        };
        BidRequest: {
            /** @description Must equal the bid number the UI showed; else FEE_CHANGED */
            expectedBidNumber: number;
            /** @description Use a free token if one is usable; otherwise the bid is paid from the balance */
            useFreeToken: boolean;
        };
        BidAccepted: {
            /**
             * Format: uuid
             * @description The bid receipt id (quote it in support cases)
             */
            bidId: string;
            seq: number;
            bidNumber: number;
            /** @description The ladder fee of this bid number (also for a token bid) */
            feeSantim: number;
            /** @enum {string} */
            paidWith: "BALANCE" | "FREE_TOKEN";
            /**
             * Format: date-time
             * @description Server (database) time the bid was decided
             */
            acceptedAt: string;
            /**
             * Format: date-time
             * @description The drop's deadline after this bid
             */
            deadlineAt: string;
            /** @description After the fee; unchanged for a token bid */
            balanceAfterSantim: number;
        };
        PublicBid: {
            seq: number;
            /** @description The handle as it was hashed with the bid */
            handle: string;
            bidNumber: number;
            /** Format: date-time */
            acceptedAt: string;
            /** @description The genesis hash for seq 1 */
            prevHash: string;
            hash: string;
            /** @description Only if the bidder opted in (their current choice) */
            phoneMask: string | null;
        };
        DropResult: {
            /** Format: uuid */
            dropId: string;
            /** @enum {string} */
            status: "AWARDED" | "NO_WINNER" | "FULFILLED" | "FORFEITED" | "CANCELLED" | "POSTPONED";
            /** @description The handle hashed with the winning bid; null without a winner */
            winnerHandle: string | null;
            /**
             * Format: date-time
             * @description When the clock ran out (the last deadline); null for CANCELLED and POSTPONED
             */
            closedAt: string | null;
            totalBids: number;
            /** @description The head of the drop's hash chain: the last bid's hash, or the genesis hash when there were no bids. The value in that day's root and the last row of `log.csv`. Null when the drop never started (POSTPONED, cancelled before the start). */
            finalHash: string | null;
            /** @description The admin's public reason, when cancelled */
            cancelReason: string | null;
            /** @description For the caller, on a CANCELLED or POSTPONED drop: what came back to their DROP balance (entry fee and bid fees; token bids got their tokens back); 0 with a session but no registration. Null otherwise and without a session. */
            refundedSantim: number | null;
            /** @description The caller's registration in this drop; null without a session or a registration */
            mine: {
                /** @description True for the winning bidder of an AWARDED, FULFILLED or FORFEITED drop (check `status`: a FORFEITED prize wasn't claimed in time) */
                won: boolean;
                bidsUsed: number;
                /** @description Entry fee + bid fees paid from the balance, as `MyDropState`, before any refund */
                spentSantim: number;
            } | null;
        };
        Wallet: {
            balanceSantim: number;
            /**
             * @description Cap on new money (top-ups, admin credits). Refunds of money the user already had may push balanceSantim above it (hard ceiling 200000), so never assume balanceSantim <= cap: clamp progress bars. The room for a top-up is `topupRoomSantim`, not "cap - balance".
             * @example 100000
             */
            balanceCapSantim: number;
            freeTokens: number;
            todaySpentSantim: number;
            dailyLimitSantim: number;
            /** @description Paid top-ups waiting for room under the cap (`TopupOrder.notCreditedReason`). Not in balanceSantim and can't be spent yet: show it as "paid, waiting". Each is added whole, automatically, normally within about 10 seconds of the balance having room for it, longer under load: don't promise a time. One that telebirr reported refunded from its side is never added: it takes up no room, but still shows here until finance settles it (no tool does that yet: show "contact support"). */
            waitingTopupSantim: number;
            /** @description The most a new top-up may be as far as the cap goes: the cap minus the balance, minus waiting payments that will still be added, and minus open top-ups (PENDING and under 20 minutes old), never below 0. The flag, a break, an exclusion, the final phase and the order limits can still refuse it, and the room can change before the create. Don't compute it from the other fields. Top-ups start at 100: below that, hide them. */
            topupRoomSantim: number;
        };
        LedgerEntry: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            type: "TOPUP_CREDIT" | "ENTRY_FEE_DEBIT" | "ENTRY_FEE_REFUND" | "BID_DEBIT" | "DROP_CANCEL_REFUND" | "DISPUTE_REFUND" | "ADMIN_ADJUSTMENT" | "TEST_CREDIT";
            /** @description Signed */
            amountSantim: number;
            balanceAfterSantim: number;
            /** Format: date-time */
            createdAt: string;
            /** @description Localised plain-language label, e.g. "Bid #3 · Galaxy A17" */
            label: string;
            /**
             * Format: uuid
             * @description The drop of a BID_DEBIT, ENTRY_FEE_DEBIT, DROP_CANCEL_REFUND or ENTRY_FEE_REFUND; null for every other type
             */
            dropId: string | null;
        };
        TopupOrder: {
            /** Format: uuid */
            id: string;
            amountSantim: number;
            /**
             * @description PAID is final. FAILED and EXPIRED can still become PAID (telebirr may confirm late): then credited, or waiting (`notCreditedReason`). A PENDING order becomes FAILED or EXPIRED when a fresh notify or an answer says so for the order's amount, or EXPIRED when a query sent once it is 24 hours old is answered pending or no such order, unless a message about the order came in meanwhile. So PENDING can last longer than 24 hours. A payment that can't be applied (another amount, a trade number another PAID order has) in a fresh notify or an answer is flagged and doesn't change the status by itself. A later valid notify or answer can still change it, as above. So FAILED or EXPIRED doesn't prove that no money was taken. No tool lets finance settle one yet. Poll with backoff for a few minutes, then stop without saying it failed, and offer "contact support".
             * @enum {string}
             */
            status: "PENDING" | "PAID" | "FAILED" | "EXPIRED";
            /**
             * Format: date-time
             * @description Don't open or reopen the payment sheet after this, on the server's clock. We ask telebirr to refuse a payment after it (not yet confirmed by telebirr). One made later anyway is handled like any other payment. It is flagged to finance as late only if the message that made the order PAID has a time after this: the `paidAt` of telebirr's answer, or a fresh notify's `notifyTime` (when it was sent, so a payment made in time can be flagged too).
             */
            payableUntil: string;
            /** @description Opaque payload for the telebirr JS bridge. Only in an answer of `POST /wallet/topups`, replays included, and only if the sheet was payable and allowed at that moment. Always null from `GET /wallet/topups/{orderId}`. */
            telebirrPayload: {
                [key: string]: string;
            } | null;
            /** @description The balance right after this top-up was credited; null until then, also while it waits for room */
            balanceAfterSantim: number | null;
            /**
             * @description Set only on a PAID order that isn't credited. It waits for room under the cap and is credited automatically, whole, once the balance has room: then this becomes null. DROP never sends it back to telebirr. The exception: one telebirr reported refunded from its side is never credited, also with room. It stays set until finance settles it (no tool does that yet: show "contact support").
             * @enum {string|null}
             */
            notCreditedReason: "BALANCE_CAP" | null;
        };
        /** @description The winner's prize claim. Status → screen: UNCLAIMED → E1 (confirm the details); DETAILS_CONFIRMED and CALLBACK_REQUESTED → E2 ("we'll call you"); CALLING, DELIVERY_AGREED, OUT_FOR_DELIVERY and DELIVERED → E3 (status, with `agreedSlot` and `deliveredAt`); UNREACHABLE → G7 ("we couldn't reach you", with "call me again"); FORFEITED → the prize was forfeited (the claim period ended, or the call desk ended it). */
        Claim: {
            /** Format: uuid */
            dropId: string;
            /** @enum {string} */
            status: "UNCLAIMED" | "DETAILS_CONFIRMED" | "CALLING" | "UNREACHABLE" | "CALLBACK_REQUESTED" | "DELIVERY_AGREED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "FORFEITED";
            /** @description From telebirr KYC; read-only (checked against an ID at handover). While UNCLAIMED, the account's current KYC name. */
            recipientName: string;
            /** @description The number the call desk calls (E.164). While UNCLAIMED, the account's own number (the prefill for E1). Null once deleted, 90 days after the claim ended (DELIVERED or FORFEITED), and for an award forfeited before anyone confirmed it. */
            contactPhone: string | null;
            /** @description Calls the call desk has logged */
            attempts: number;
            /** Format: date-time */
            lastAttemptAt: string | null;
            /** @description The delivery or pickup agreed on the call. `place` is null once deleted (with the phone). */
            agreedSlot: {
                /** Format: date-time */
                at: string;
                place: string | null;
            } | null;
            /** Format: date-time */
            deliveredAt: string | null;
            /**
             * Format: date-time
             * @description 14 days after the close. Until then the winner can confirm details and ask for a call; at the deadline an UNCLAIMED or UNREACHABLE award is forfeited.
             */
            claimDeadline: string;
            /** @description The DROP support line (may be empty outside production) */
            supportNumber: string;
        };
        /** @description Ladder and entry fee: checked by the guardrails, not by this schema (→ 422 LADDER_INVALID with `reason`): 1–10 fees, each a whole ETB amount of ETB 1–50, never decreasing, each step at most 1.7× the previous, entry fee ETB 0–50, entry + ladder at most ETB 200. Phases (→ 422 VALIDATION): 1–8 phases, the first at fromS 0, fromS strictly increasing and before maxDurationS, resetS at least 30 and never increasing. maxDurationS (the safety stop) is between the first resetS and 10800. Schedule (→ 422 VALIDATION): startAt at least 30 minutes in the future and registrationOpensAt at least 30 minutes before startAt (the funding gate counts registrations at T−30 min); both between 2000 and 2099 UTC. Their `errors[].type`: `guardrail.start_not_in_future`, `guardrail.start_too_soon`, `guardrail.registration_not_before_start`, `guardrail.registration_after_funding_gate`. publish checks them again. Times are stored to the millisecond. The product must exist and have at least one image. */
        AdminDropCreate: {
            /** Format: uuid */
            productId: string;
            /** Format: date-time */
            startAt: string;
            /** Format: date-time */
            registrationOpensAt: string;
            ladderSantim: number[];
            entryFeeSantim: number;
            phases: components["schemas"]["Phase"][];
            /** @example 10800 */
            maxDurationS: number;
            minRegistrations: number;
        };
        AdminDropRow: {
            /** Format: uuid */
            id: string;
            status: components["schemas"]["DropStatus"];
            productName: string;
            /** Format: date-time */
            startAt: string;
            registeredCount: number;
            minRegistrations?: number;
            bidCount: number;
            /** @description Entry fees + bid fees paid from the balance, of ACTIVE registrations (free-token bids move no money and aren't counted). Gross of dispute refunds (no route books one yet; `AdminDropReport` is net); refunded (postponed/cancelled) registrations are not counted. */
            feesCollectedSantim: number;
            productCostSantim: number;
            /** @description feesCollectedSantim / productCostSantim, rounded half-up to 4 places; omitted when the cost is 0 */
            fundingRatio?: number;
            /** @description pause, resume and cancel requests for this drop that wait for a second admin (expired ones are left out), oldest first */
            pendingApprovals: components["schemas"]["AdminApproval"][];
        };
        /** @description One drop's numbers. Counts come from the tables; money from the ledger, the drop's own entries whatever their dates: its `ENTRY_FEE_DEBIT`s (ref the drop) and `BID_DEBIT`s (ref its bids), and the reversals that point at them. Free-token bids move no money. The product cost counts only for AWARDED and FULFILLED drops (the product is given away); delivery cost isn't recorded yet. */
        AdminDropReport: {
            /** Format: uuid */
            dropId: string;
            status: components["schemas"]["DropStatus"];
            productName: string;
            /** Format: date-time */
            startAt: string;
            /** Format: date-time */
            startedAt: string | null;
            /**
             * Format: date-time
             * @description When it closed (`closedAt`), was cancelled or was postponed; null while it runs
             */
            endedAt: string | null;
            /** @description Every registration */
            registrations: number;
            activeRegistrations: number;
            refundedRegistrations: number;
            /** @description Distinct users with at least one bid */
            activeBidders: number;
            bids: number;
            balanceBids: number;
            /** @description Free tokens used */
            tokenBids: number;
            entryFeesSantim: number;
            bidFeesSantim: number;
            /** @description entryFeesSantim + bidFeesSantim */
            feesGrossSantim: number;
            entryFeeRefundsSantim: number;
            cancelRefundsSantim: number;
            disputeRefundsSantim: number;
            /** @description The three refund kinds together */
            feesRefundedSantim: number;
            /** @description feesGrossSantim − feesRefundedSantim */
            feesCollectedSantim: number;
            /** @description What the token bids would have cost (not money) */
            tokenFaceValueSantim: number;
            productCostSantim: number;
            /** @description The product cost for AWARDED and FULFILLED */
            costCountedSantim: number;
            /** @description feesCollectedSantim − costCountedSantim (may be negative) */
            netSantim: number;
            /** @description feesCollectedSantim / productCostSantim, rounded half up to 4 places; null when the cost is 0 */
            fundingRatio: number | null;
            winnerHandle: string | null;
            /**
             * @description The prize claim's status (UNCLAIMED before the winner confirms); null without a winner
             * @enum {string|null}
             */
            deliveryStatus: "UNCLAIMED" | "DETAILS_CONFIRMED" | "CALLING" | "UNREACHABLE" | "CALLBACK_REQUESTED" | "DELIVERY_AGREED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "FORFEITED" | null;
            finalHash: string | null;
        };
        AdminSupportCase: {
            /** Format: uuid */
            caseId: string;
            /** Format: uuid */
            userId: string;
            handle: string;
            /** @enum {string} */
            category: "BID" | "PAYMENT" | "PRIZE" | "ACCOUNT" | "OTHER";
            /** Format: uuid */
            dropId: string | null;
            bidIds: string[];
            message: string;
            /** @enum {string} */
            status: "OPEN";
            /** Format: date-time */
            createdAt: string;
        };
        /** @description A pause, resume or cancel request and its approval. Another admin approves it by sending the same command with `approvalId`. `requestedBy` and `approvedBy` are admin ids (the admin token's `sub`). 202 responses and `AdminDropRow.pendingApprovals` carry PENDING requests. */
        AdminApproval: {
            /** Format: uuid */
            approvalId: string;
            /** Format: uuid */
            dropId: string;
            /** @enum {string} */
            action: "pause" | "resume" | "cancel";
            /**
             * @description APPROVED means the command was applied; a request past `expiresAt` can no longer be approved; SUPERSEDED: another admin's request for the same command on the drop was applied. Requests are open for at most 24 h.
             * @enum {string}
             */
            status: "PENDING" | "APPROVED" | "EXPIRED" | "SUPERSEDED";
            /** Format: uuid */
            requestedBy: string;
            /** Format: date-time */
            requestedAt: string;
            /** Format: date-time */
            expiresAt: string;
            /** @description The requester's reason (shown to users for pause and cancel) */
            reason: string;
            /** Format: uuid */
            approvedBy: string | null;
            /** Format: date-time */
            approvedAt: string | null;
        };
        AdminClaimRow: {
            /** Format: uuid */
            dropId: string;
            productName: string;
            winnerHandle: string;
            recipientName: string;
            contactPhone: string | null;
            /** @enum {string} */
            status: "DETAILS_CONFIRMED" | "CALLING" | "UNREACHABLE" | "CALLBACK_REQUESTED" | "DELIVERY_AGREED" | "OUT_FOR_DELIVERY";
            attempts: number;
            /** Format: date-time */
            lastAttemptAt: string | null;
            /** Format: date-time */
            claimDeadline: string;
            /** @description The deadline has passed and the claim hasn't ended */
            overdue: boolean;
        };
    };
    responses: {
        /** @description Error */
        Problem: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description RATE_LIMITED: too many requests for this user, session, drop or client IP. Nothing was changed or stored; retry the same request after `Retry-After` (with the same Idempotency-Key where the route takes one). */
        RateLimited: {
            headers: {
                "Retry-After": components["headers"]["RetryAfter"];
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description INTERNAL: the server is briefly busy (e.g. a lock wait timed out). Nothing was changed; retry after `Retry-After` (with the same Idempotency-Key where the route takes one). */
        Busy: {
            headers: {
                "Retry-After": components["headers"]["RetryAfter"];
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
    };
    parameters: {
        DropId: string;
        /** @description An Africa/Addis_Ababa month, `YYYY-MM` */
        ReportMonth: string;
        IdempotencyKey: string;
    };
    requestBodies: never;
    headers: {
        /** @description Whole seconds to wait before retrying (at least 1) */
        RetryAfter: number;
    };
    pathItems: never;
}
export type $defs = Record<string, never>;
export type operations = Record<string, never>;

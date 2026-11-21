// Generated from contracts/openapi.yaml (contract VERSION 0.5.0) by `pnpm contract:sync`.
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
         * @description 24h, 7d and 30d are breaks; 6m is the 6-month self-exclusion (6 calendar months, Addis time). A break never shortens an existing one (`breakUntil` is the later of the two) and can't be ended early. While it lasts, join and bid return 409 `ON_BREAK` with `breakUntil`.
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
         * @description Open from `registrationOpensAt` until `registrationClosesAt` (the start) while the drop is SCHEDULED. The entry fee is charged once and counts toward the daily and monthly limits. After a 409 INSUFFICIENT_FUNDS, top up and call again with the **same** Idempotency-Key (A4b): failures are not stored, so the retry is evaluated again and the user can never be charged twice.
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
        /** Public bid log (paged by sequence) */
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
                503: components["responses"]["Busy"];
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
        /** Result (D1-D4) */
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
        /** History in plain language */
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
                            nextCursor?: string | null;
                        };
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
        /** Create a telebirr top-up order (B2/B3) */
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
                /** @description Order created; pass `telebirrPayload` to the JS bridge */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["TopupOrder"];
                    };
                };
                409: components["responses"]["Problem"];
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
    "/wallet/returns": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Return unused balance to telebirr (refunds newest top-ups first) */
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
                /** @description Accepted; processed within 24 h */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** Format: uuid */
                            returnId: string;
                            /** @enum {string} */
                            status: "PENDING" | "DONE" | "FAILED";
                        };
                    };
                };
                409: components["responses"]["Problem"];
            };
        };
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
        /** Prize claim status for the winner (E3/G7) */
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
                403: components["responses"]["Problem"];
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
        /** Confirm details (E1); name comes from telebirr KYC and cannot be changed */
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
        /** "Call me again" (G7) */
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
        /** Report a problem (F6), optionally with bid receipt ids */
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
                /** @description Case created */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            caseId: string;
                        };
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
         * One-time WebSocket ticket (60 s). Connect to wss://…/v1/live?ticket=…
         * @description Spectators may connect without a session by calling with no Authorization header.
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
                            ticket: string;
                            url: string;
                            /** Format: date-time */
                            expiresAt: string;
                        };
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
    "/public/drops/{dropId}/log.csv": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        /** Full bid log with hash chain (handle, seq, acceptedAt, hash) */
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
        /** Daily root hash over all drops closed that day (Addis time) */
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
                            drops: {
                                /** Format: uuid */
                                dropId: string;
                                finalHash: string;
                            }[];
                        };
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
        /** telebirr payment notify (signature verified, stored raw, idempotent) */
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
                /** @description Processed (only after commit) */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Bad signature (stored, not processed) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/webhooks/telebirr/refund": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** telebirr refund notify */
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
                /** @description Processed */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Bad signature */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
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
                /** @description INVALID_STATE (the drop's status, its start time, its deadline or its product doesn't allow this command, e.g. not a DRAFT, the start is less than 30 minutes away, the deadline has passed or the product has no image; or you already have a request for this command pending; or the approval has expired, was already used, or was set aside because another request for the command was applied; `detail` says why) | NEEDS_APPROVAL (another admin must approve it: you made this request, or you created the drop you are cancelling) */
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
        /** Call queue (waiting, callback requested, unreachable) */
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
        /** Log a call attempt */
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
        /** Agreed slot, out for delivery, delivered (photo + ID check) */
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
                        status?: "DELIVERY_AGREED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "FORFEITED";
                        agreedSlot?: {
                            /** Format: date-time */
                            at?: string;
                            place?: string;
                        };
                        proof?: {
                            photoUrl?: string;
                            idChecked?: boolean;
                        };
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
            };
        };
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** @enum {string} */
        ErrorCode: "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "RATE_LIMITED" | "FLAG_OFF" | "NOT_LIVE" | "TOO_LATE" | "NOT_REGISTERED" | "ALREADY_LEADING" | "NO_BIDS_LEFT" | "INSUFFICIENT_FUNDS" | "LIMIT_REACHED_DAILY" | "LIMIT_REACHED_MONTHLY" | "ON_BREAK" | "EXCLUDED" | "FEE_CHANGED" | "JOIN_CLOSED" | "ALREADY_JOINED" | "CANNOT_LEAVE_PAID" | "BALANCE_CAP" | "INSUFFICIENT_REFUNDABLE" | "LADDER_INVALID" | "NEEDS_APPROVAL" | "CONSENT_REQUIRED" | "AGE_RESTRICTED" | "INVALID_STATE" | "INTERNAL";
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
             * @description End of a break or of the 6-month self-exclusion (both from POST /me/break), while in the future. Join and bid answer 409 ON_BREAK until then.
             */
            breakUntil: string | null;
            /**
             * Format: date-time
             * @description End of an exclusion set by DROP operations (never by POST /me/break), while in the future. Join and bid answer 409 EXCLUDED until then.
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
            handle: string;
            /** @description Only if the bidder opted in */
            phoneMask?: string | null;
            /** Format: date-time */
            acceptedAt: string;
            hash?: string;
        };
        DropResult: {
            /** Format: uuid */
            dropId: string;
            status: components["schemas"]["DropStatus"];
            winnerHandle?: string | null;
            /** Format: date-time */
            closedAt?: string | null;
            totalBids: number;
            finalHash?: string | null;
            /** @description The admin's public reason, when cancelled */
            cancelReason?: string | null;
            /** @description For the caller, when cancelled/postponed */
            refundedSantim?: number | null;
            mine?: {
                won?: boolean;
                bidsUsed?: number;
                spentSantim?: number;
            } | null;
        };
        Wallet: {
            balanceSantim: number;
            /**
             * @description Cap on new money (top-ups, admin credits). Refunds and reversals of money the user already had may push balanceSantim above it (hard ceiling 200000), so never assume balanceSantim <= cap: clamp progress bars and treat a negative "cap - balance" top-up room as 0.
             * @example 100000
             */
            balanceCapSantim: number;
            freeTokens: number;
            todaySpentSantim: number;
            dailyLimitSantim: number;
            refundableSantim?: number;
        };
        LedgerEntry: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            type: "TOPUP_CREDIT" | "ENTRY_FEE_DEBIT" | "ENTRY_FEE_REFUND" | "BID_DEBIT" | "DROP_CANCEL_REFUND" | "DISPUTE_REFUND" | "RETURN_TO_TELEBIRR_DEBIT" | "RETURN_REVERSAL" | "ADMIN_ADJUSTMENT" | "TEST_CREDIT";
            /** @description Signed */
            amountSantim: number;
            balanceAfterSantim: number;
            /** Format: date-time */
            createdAt: string;
            /** @description Localised plain-language label, e.g. "Bid #3 · Galaxy A17" */
            label: string;
            /** Format: uuid */
            dropId?: string | null;
        };
        TopupOrder: {
            /** Format: uuid */
            id: string;
            amountSantim: number;
            /** @enum {string} */
            status: "PENDING" | "PAID" | "FAILED" | "EXPIRED";
            /** @description Opaque payload for the telebirr JS bridge (only on create) */
            telebirrPayload?: {
                [key: string]: unknown;
            } | null;
            balanceAfterSantim?: number | null;
        };
        Claim: {
            /** Format: uuid */
            dropId: string;
            /** @enum {string} */
            status: "UNCLAIMED" | "DETAILS_CONFIRMED" | "CALLING" | "UNREACHABLE" | "CALLBACK_REQUESTED" | "DELIVERY_AGREED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "FORFEITED";
            /** @description From telebirr KYC; read-only */
            recipientName: string;
            contactPhone: string;
            attempts: number;
            /** Format: date-time */
            lastAttemptAt?: string | null;
            agreedSlot?: {
                /** Format: date-time */
                at?: string;
                place?: string;
            } | null;
            /** Format: date-time */
            deliveredAt?: string | null;
            /** Format: date-time */
            claimDeadline: string;
            supportNumber?: string;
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
            /** @description Entry fees + bid fees paid from the balance, of ACTIVE registrations (free-token bids move no money and aren't counted). Gross of dispute refunds (none exist before B11); refunded (postponed/cancelled) registrations are not counted. */
            feesCollectedSantim: number;
            productCostSantim: number;
            /** @description feesCollectedSantim / productCostSantim, rounded half-up to 4 places; omitted when the cost is 0 */
            fundingRatio?: number;
            /** @description pause, resume and cancel requests for this drop that wait for a second admin (expired ones are left out), oldest first */
            pendingApprovals: components["schemas"]["AdminApproval"][];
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
            contactPhone: string;
            status: string;
            attempts: number;
            /** Format: date-time */
            lastAttemptAt?: string | null;
            /** Format: date-time */
            claimDeadline: string;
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
        /** @description INTERNAL: the server is briefly busy (e.g. a lock wait timed out). Nothing was changed; retry after `Retry-After` with the same Idempotency-Key. */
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

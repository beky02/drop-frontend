// Generated from contracts/openapi.yaml (contract VERSION 0.2.0) by `pnpm contract:sync`.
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
                /** @description INTERNAL (telebirr could not be reached or answered something unusable; retry with a fresh auth code) */
                502: {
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
        /** Lists for Home tabs (A2) */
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
    "/drops/{dropId}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        /** Drop detail with product, ladder, phases and rules (A3) */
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
                404: components["responses"]["Problem"];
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
        /** Join the drop and pay the entry fee from DROP balance (A4) */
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
                /** @description Already joined (idempotent replay or ALREADY_JOINED) */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["JoinResult"];
                    };
                };
                /** @description Joined */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["JoinResult"];
                    };
                };
                /** @description JOIN_CLOSED | INSUFFICIENT_FUNDS (with shortfallSantim) | LIMIT_REACHED_DAILY | LIMIT_REACHED_MONTHLY | ON_BREAK | EXCLUDED | FLAG_OFF */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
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
                /** @description Left */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                409: components["responses"]["Problem"];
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
        /** Place a bid (one tap; client locks the button until this answers) */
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
                /** @description Accepted */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["BidAccepted"];
                    };
                };
                /** @description Rejected; never charged. code = NOT_LIVE | TOO_LATE | NOT_REGISTERED | ALREADY_LEADING | NO_BIDS_LEFT | INSUFFICIENT_FUNDS | LIMIT_REACHED_DAILY | LIMIT_REACHED_MONTHLY | ON_BREAK | EXCLUDED | FEE_CHANGED | FLAG_OFF */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["Problem"];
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
        /** Deep link and share text in the user's locale */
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
        /** All drops with ops fields */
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
            };
        };
        put?: never;
        /** Create a drop (validates ladder and phases against guardrails) */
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
                /** @description Created (DRAFT) */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DropDetail"];
                    };
                };
                422: components["responses"]["Problem"];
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
        /** Lifecycle command. pause/resume/cancel need a second approver. */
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
                        /** @description Second approver's approval id */
                        approvalId?: string;
                    };
                };
            };
            responses: {
                /** @description Applied */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Accepted (awaiting approval) */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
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
        ErrorCode: "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "RATE_LIMITED" | "FLAG_OFF" | "NOT_LIVE" | "TOO_LATE" | "NOT_REGISTERED" | "ALREADY_LEADING" | "NO_BIDS_LEFT" | "INSUFFICIENT_FUNDS" | "LIMIT_REACHED_DAILY" | "LIMIT_REACHED_MONTHLY" | "ON_BREAK" | "EXCLUDED" | "FEE_CHANGED" | "JOIN_CLOSED" | "ALREADY_JOINED" | "CANNOT_LEAVE_PAID" | "BALANCE_CAP" | "INSUFFICIENT_REFUNDABLE" | "LADDER_INVALID" | "NEEDS_APPROVAL" | "CONSENT_REQUIRED" | "AGE_RESTRICTED" | "INTERNAL";
        Problem: {
            /** @example https://drop.et/problems/too-late */
            type: string;
            title: string;
            status: number;
            code: components["schemas"]["ErrorCode"];
            detail?: string;
            /** @description Only for INSUFFICIENT_FUNDS */
            shortfallSantim?: number;
            /** @description Only for TOO_LATE */
            lateByMs?: number;
            /**
             * Format: date-time
             * @description Only for ON_BREAK
             */
            breakUntil?: string;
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
        /** @enum {string} */
        DropStatus: "SCHEDULED" | "POSTPONED" | "LIVE" | "PAUSED" | "CLOSED" | "AWARDED" | "NO_WINNER" | "FULFILLED" | "FORFEITED" | "CANCELLED";
        DropSummary: {
            /** Format: uuid */
            id: string;
            status: components["schemas"]["DropStatus"];
            /** Format: date-time */
            startAt: string;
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
            /** @description Only when authenticated */
            isRegistered?: boolean;
        };
        DropDetail: components["schemas"]["DropSummary"] & {
            product: components["schemas"]["Product"];
            ladderSantim: number[];
            phases: components["schemas"]["Phase"][];
            maxDurationS: number;
            /** @description entry + sum(ladder) */
            maxSpendSantim: number;
            /** Format: date-time */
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
            /** @description entry + bids */
            spentSantim: number;
            nextBidNumber: number | null;
            nextFeeSantim: number | null;
            isLeader: boolean;
        };
        BidRequest: {
            /** @description Must equal the bid number the UI showed; else FEE_CHANGED */
            expectedBidNumber: number;
            useFreeToken: boolean;
        };
        BidAccepted: {
            /** Format: uuid */
            bidId: string;
            seq: number;
            bidNumber: number;
            feeSantim: number;
            /** @enum {string} */
            paidWith: "BALANCE" | "FREE_TOKEN";
            /** Format: date-time */
            acceptedAt: string;
            /** Format: date-time */
            deadlineAt: string;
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
            /** @default 10800 */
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
            feesCollectedSantim: number;
            productCostSantim: number;
            fundingRatio?: number;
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
    };
    parameters: {
        DropId: string;
        IdempotencyKey: string;
    };
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export type operations = Record<string, never>;

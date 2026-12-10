// Generated from contracts/openapi.yaml (contract VERSION 0.13.47) by `pnpm contract:sync`.
// Do not edit: change the contract in drop-backend, then sync (contracts/SYNC.md).

export interface paths {
    "/config": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * What the app needs at boot (flags, login rules, the default drop terms, links)
         * @description Public: an Authorization header is ignored (never read, so an expired token gets the same 200), and the body is the same for everyone. `Cache-Control: public, max-age=60`, a strong ETag and `Vary: Origin`; an `If-None-Match` holding that ETag (or `*`) → 304 without a body (cross-origin, the browser's cache sends it: see the CORS rule). Its `X-Server-Time` may be up to 60 s old: never take the clock offset from it. Values come from the server's settings and its feature flags (read through their 5-second cache): `flags.topup` and `flags.paidBidding` are TOPUP_ENABLED and PAID_BIDDING_ENABLED, `flags.saferPlay` the safer-play setting, `flags.telebirrLogin` true only where the real telebirr is wired (phase 2), `flags.otpLogin` true where the phone login is served whole (`OTP_LOGIN_ENABLED`, and outside dev and test builds only with a real SMS provider; 0.13.4), `money.demo` true everywhere but production (where demo money is refused). `flags` only drive what the app shows: a write that a flag refuses answers 409 `FLAG_OFF` whatever this says. No strings apart from the per-locale URLs: copy lives in the app. `defaultDrop` is what the admin console's create form starts from, checked at the server's start with the admin guardrails (drops have no hard stop since B26a); admin create takes every term (phases with their `kind`, as here; never `maxDurationS` or `minRegistrations`, 0.13.36), and a real drop's own terms always win (read them from the drop). `minAppBuild`: a cached app build below it reloads (the safety valve for breaking changes). Top-up rules come with phase 2 (not here while `flags.topup` is false), and the safer-play keys come back with safer play (`flags.saferPlay`, off in phase 1). Every value is set per deployment: a flag switched shows within about 65 s (its 5 s cache, then `max-age`), a setting after the processes restart.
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
                /** @description Config */
                200: {
                    headers: {
                        /** @description The body's version (strong) */
                        ETag?: string;
                        "Cache-Control"?: "public, max-age=60";
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Config"];
                    };
                };
                /** @description Not modified (the ETag matched) */
                304: {
                    headers: {
                        /** @description The body's version (strong) */
                        ETag?: string;
                        "Cache-Control"?: "public, max-age=60";
                        [name: string]: unknown;
                    };
                    content?: never;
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
    "/auth/telebirr": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Exchange a telebirr mini-app auth code for a DROP session (phase 2)
         * @description The telebirr login. Phase 1 logs in by phone (`/auth/otp/*`); `flags.telebirrLogin` in `GET /config` says whether this one is offered. How a telebirr login links to an account made by phone is decided after the demo; until then a telebirr login never reaches or changes one (0.13.3, ADR-018): it matches on telebirr's open id only, never on the phone number. Where `TELEBIRR_MODE` is mock (any `test-<number>` signs in), this route is served only by dev and test builds: elsewhere it answers 404.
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
                /** @description AGE_RESTRICTED (telebirr KYC date of birth is under 18, or there is no date of birth and the KYC level is below 2; no account is created) | FORBIDDEN (account suspended or closed, or telebirr's number belongs to another account, e.g. one made by phone: nothing is created or changed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (the telebirr mock's sign-in, outside dev and test builds) */
                404: {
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
                /** @description INTERNAL: the server is briefly busy, e.g. too many telebirr exchanges in flight (the auth code was not sent), or after the exchange a lock wait timed out or the database couldn't be reached for a moment (the code was used). Retry once after `Retry-After` with the same code; if that answers 401, get a fresh code from the telebirr bridge and log in again. */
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
        /**
         * Rotate the refresh token and get a new access token
         * @description Single-use tokens, rotated on each call: the answer's `refreshToken` replaces the one sent. Single-flight (the conventions' Sessions rule). **The lost-answer retry (B16g):** the same token sent again within `REFRESH_RETRY_WINDOW_S` (30 s; 0 = off) of its rotation, while the token that rotation issued is unused, answers 200 with a fresh pair from the same session and replaces that token (sending the replaced token later revokes the session). Once per rotation: a second retry, a retry after the window, or after the issued token was used, is reuse and revokes the session (401). The new token slides as on any refresh; the 90-day maximum from the login stays. No Idempotency-Key.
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
                        refreshToken: string;
                    };
                };
            };
            responses: {
                /** @description New session (a rotation, or the one lost-answer retry) */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Session"];
                    };
                };
                /** @description UNAUTHENTICATED (unknown, expired or revoked refresh token, or the account is no longer active; a used token revokes the session, unless it is the one lost-answer retry within `REFRESH_RETRY_WINDOW_S`). Log in again (by phone, or with POST /auth/telebirr in phase 2). */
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
                /** @description INTERNAL: briefly busy (a lock wait timed out, or the database couldn't be reached for a moment). Nothing was saved and the token was **not used**: retry once with the same token after `Retry-After`. */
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
    "/auth/otp/request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Send a login code by SMS (A2)
         * @description `phone` is an Ethiopian mobile number: `+2519…` or `+2517…` (E.164), the same without `+`, the national `09…` / `07…` form, or its 9 digits alone (`9…` / `7…`); the server normalises it. **The same 202 whether or not the number has an account** (no account enumeration). A repeat before `resendAvailableAt` answers the same 202 and sends nothing. A code has `GET /config` `otp.codeLength` digits and lives `otp.ttlS` seconds; a new code voids the last one. The SMS is in `locale` (the app sends `en` by default), at most 70 characters, and ends with a blank line and `@<webHost> #<code>` (WebOTP). No Idempotency-Key. `channel: voice` → 409 `CHANNEL_UNAVAILABLE` (no voice codes in phase 1). The same 202 also for a suspended or closed account's number. Limits (server settings): per number and client network (an IPv4 address or an IPv6 /64) 5 codes an hour and 10 in 24 hours, rolling; per number 20 in 24 hours whatever the network, except that a network with no code to the number in the last hour always gets one more (within its own 5 and 10), so a stranger who fills the 20 from elsewhere keeps the owner out an hour at most; per client IP and per IPv6 site (/48); a repeat inside `resendAvailableAt` isn't counted. A 503 means the SMS couldn't be handed over: ask again after `Retry-After` (the resend wait is lifted). The code is stored hashed; its plain value goes only to the SMS provider, never into a log, a notice, the outbox or a job's arguments.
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
                        /** @example +251911234567 */
                        phone: string;
                        /** @enum {string} */
                        channel: "sms" | "voice";
                        /**
                         * @description The SMS's language
                         * @enum {string}
                         */
                        locale: "am" | "en" | "om";
                    };
                };
            };
            responses: {
                /** @description A code is on its way, or one already is (the same answer either way) */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /**
                             * Format: date-time
                             * @description The live code expires then
                             */
                            expiresAt: string;
                            /**
                             * Format: date-time
                             * @description A new code can be asked from then
                             */
                            resendAvailableAt: string;
                            /** @enum {string} */
                            channel: "sms";
                        };
                    };
                };
                /** @description NOT_FOUND (the phone login isn't served on this deployment: `OTP_LOGIN_ENABLED` is off, or outside dev and test builds the codes would go to a test sink rather than a real SMS provider) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description CHANNEL_UNAVAILABLE (that channel isn't offered; `GET /config` `otp.voice`) */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (with `reason` PHONE_INVALID for a `phone` of 9–16 characters that isn't an Ethiopian mobile; without a reason for a body that isn't exact) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description RATE_LIMITED (per number and client network, per number, or per client IP) with `Retry-After` | OTP_LOCKED with `lockedUntil` and `Retry-After` (3 wrong codes locked the number for `otp.lockoutS` seconds). Nothing was sent. */
                429: {
                    headers: {
                        "Retry-After": components["headers"]["RetryAfter"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INTERNAL: the SMS couldn't be handed over, so ask again after `Retry-After` (the resend wait is lifted): either surely not sent (the new code is void and wasn't counted) or perhaps sent (a timeout: the new code stays live and counted, and may still arrive); either way the last code is void | the server is briefly busy (nothing was changed) */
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
    "/auth/otp/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Check the code; sign in, or get a sign-up token for a new number (A2)
         * @description **Never 401.** `result` says what happened: `SIGNED_IN` with a `session` (the number has an account), or `PROFILE_REQUIRED` with a `signupToken` for `POST /auth/signup` (a new number): 15 minutes, single use, bound to the number (`signupExpiresAt`). A code works once. **A replay** with the same Idempotency-Key, phone and code within 2 minutes never re-sends a secret: SIGNED_IN mints a fresh session and revokes the first one's family, only while that family is live and the account ACTIVE; PROFILE_REQUIRED returns a new sign-up token and voids the first, only while that token is unused. Otherwise the replay answers 400 CODE_EXPIRED. The same key with another body → 422 `VALIDATION`. Each wrong code counts: the 3rd wrong try in a row locks the number (429 `OTP_LOCKED`) for `otp.lockoutS` seconds. A right code for a suspended or closed account → 403 FORBIDDEN, with no session and no token. **The Idempotency-Key must be a version-4 UUID here** (random: on this route it is half of a credential), else 422 `VALIDATION`. The same key with the same phone but another code within those 2 minutes is 422 `VALIDATION` too, and counts as a wrong try. A new code voids the last one's replay: a replay after asking for a new code is checked against the new code (a wrong try if it differs). A repeat while the first request with its key (or any other check of this number's code) is still running answers 503 at once.
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    /** @description A random (version 4, RFC 4122) UUID only (0.13.3): on these routes the key is half a credential */
                    "Idempotency-Key": components["parameters"]["IdempotencyKeyV4"];
                };
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        phone: string;
                        /** @description The code from the SMS: `GET /config` `otp.codeLength` (6) ASCII digits. Never logged: the server redacts this field on this route, although `code` is a readable name elsewhere. */
                        code: string;
                    };
                };
            };
            responses: {
                /** @description Signed in, or a profile is needed */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["OtpVerifyResult"];
                    };
                };
                /** @description INVALID_CODE with `triesLeft` | CODE_EXPIRED (the code expired, there is no live code for the number, or the code was already used with another key, or a replay that may no longer mint: ask for a new one) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description FORBIDDEN (a right code, but the account is suspended or closed; no session, no token) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (the phone login isn't served on this deployment: `OTP_LOGIN_ENABLED` is off, or outside dev and test builds the codes would go to a test sink rather than a real SMS provider) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (a body that isn't exact, PHONE_INVALID, or the Idempotency-Key rules) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description OTP_LOCKED with `lockedUntil` and `Retry-After` (this was the 3rd wrong try, or the number is locked) | RATE_LIMITED with `Retry-After` (per client IP, per IPv6 site, or per number and client network: 6 checks of one number from one network in 10 minutes, whatever they answer) */
                429: {
                    headers: {
                        "Retry-After": components["headers"]["RetryAfter"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INTERNAL with `Retry-After`: another check of this number's code is still running, or a request with this Idempotency-Key is still in progress for this number (answered at once, without waiting for it) | the server is briefly busy. No wrong try was counted and nothing was changed by this request (it still counts as one of the number's checks under 429), and it doesn't mean the one in progress failed. If the one in progress was yours and its answer reached you, use it and don't retry: a retry with its key mints a fresh session or sign-up token and revokes or voids the one you hold. Otherwise retry after `Retry-After` with the same key, phone and code: if the one in progress was yours (this key, phone and code) and succeeded, you get what a replay gets (a fresh session or sign-up token, as above); otherwise it is answered afresh, as above (a wrong code is counted again; a code already used: 400 CODE_EXPIRED) (0.13.25) */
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
    "/auth/signup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Create the account of a verified number (A4 new account)
         * @description Takes the sign-up token from `POST /auth/otp/verify`. Creates the account and records the consent to `consentVersion` (it must be `GET /config` `consent.currentVersion`) in one transaction: the session it returns has `consentRequired: false`. **Demo money** (0.13.5): where demo money is allowed (`GET /config` `money.demo`: every deployment but production), the same transaction credits the new account demo money (a `TEST_CREDIT` entry, "Demo money" in the history), once per account; a replay credits nothing again. The amount is a server setting: ETB 1,000 by default, which is the balance cap. In production a new account starts at 0. `handle` follows `GET /config` `handle` (3–16 Ethiopic or Latin letters, one script per name, digits and `_`, starting with a letter; at most 5 digits in all; not on the blocked list) and is unique ignoring case. `isAdult`: the 18+ tick (an account is for adults only). No name is asked here: the prize claim asks for one. **A replay** with the same Idempotency-Key, token and body within 15 minutes answers 201 with a fresh session (the first one's family is revoked), only while that family is live and the account ACTIVE; otherwise 400 SIGNUP_TOKEN_INVALID. The same key with another body → 422 `VALIDATION`. **The Idempotency-Key must be a version-4 UUID here** (random: on this route it is half of a credential), else 422 `VALIDATION`. A sign-up that fails (409, 422) stores nothing: the token stays usable, and a retry with the same key and a new body is evaluated afresh. A second sign-up with the same token while one is running answers 503 at once. Once used, the token's number is no longer kept with it (0.13.4). Answers 404 where the phone login isn't served (as `/auth/otp/*`).
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    /** @description A random (version 4, RFC 4122) UUID only (0.13.3): on these routes the key is half a credential */
                    "Idempotency-Key": components["parameters"]["IdempotencyKeyV4"];
                };
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        signupToken: string;
                        handle: string;
                        /** @enum {string} */
                        locale: "am" | "en" | "om";
                        /** @description The A4 switch (O14), on in the app by default: sets `Preferences.smsReminders`, the SMS notices (the drop-start reminder, and the result and cancel notices that aren't about money or a win: see there). `newDropAlerts` (new drops announced) isn't asked here: it starts at the server's default (off) and Me changes it later. */
                        smsReminders: boolean;
                        /** @constant */
                        isAdult: true;
                        consentVersion: string;
                    };
                };
            };
            responses: {
                /** @description Account created, signed in */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Session"];
                    };
                };
                /** @description SIGNUP_TOKEN_INVALID (unknown, expired, already used, voided by a newer one, or the number got an account meanwhile) */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (the phone login isn't served on this deployment, as for `/auth/otp/*`) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description HANDLE_TAKEN (another account has it, ignoring case; `GET /handles/suggest` offers some) | FLAG_OFF (this deployment's database refuses demo money: a misconfiguration the server refuses at start-up; nothing is made). The token stays usable */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description HANDLE_INVALID with `reason` (TOO_SHORT, TOO_LONG, BAD_CHARACTERS, MIXED_SCRIPTS, NOT_ALLOWED) | VALIDATION (a `consentVersion` that isn't the current one, a body that isn't exact, or the Idempotency-Key rules) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                /** @description INTERNAL with `Retry-After`: another sign-up with this token is running, or a request with this Idempotency-Key is still in progress (answered at once, without waiting for it) | the server is briefly busy. Nothing was changed by this request, and it doesn't mean the running one failed. If the running one was yours and its answer reached you, use it and don't retry: a retry with its key mints a fresh session and revokes the one you hold. Otherwise retry after `Retry-After` with the same key and body: if the running one was yours (this key and body) and succeeded, you get what a replay gets (a fresh session, as above); if it failed with 409 or 422, a fresh evaluation (the token stays usable); otherwise 400, as above (0.13.25) */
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
    "/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * End this session (its refresh token and every access token of its login)
         * @description Idempotent: an unknown or revoked token is 204 too. A used (already rotated) token ends its whole family, as reuse detection does, so logging out with an old copy still ends a session someone else refreshed; inside the lost-answer window (B16g: within `REFRESH_RETRY_WINDOW_S` of its rotation, while the token that rotation issued is unused and no retry was taken) it ends the session as a plain logout. No Idempotency-Key, no session needed.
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
                        refreshToken: string;
                    };
                };
            };
            responses: {
                /** @description Ended (or there was nothing to end) */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description VALIDATION (a body that isn't exact) */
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
    "/handles/check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Is this handle free and valid? (A4 as you type)
         * @description Needs a `Signup-Token` header (during sign-up: a live, unused token) or a session (renaming); an `Authorization` header is read first, and one that doesn't verify is 401 whatever the other says. Rate limited per client IP and per token or user. A suspended or closed account's session is 403. `reason` is null when `available`, else the rule's reason (one of HANDLE_INVALID's, checked first), else TAKEN: another account holds it ignoring case, or it is exactly your own handle (a change of case only of your own handle is available). A free handle isn't held: sign-up or `PATCH /me/handle` can still answer HANDLE_TAKEN.
         */
        get: {
            parameters: {
                query: {
                    handle: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The answer */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            available: boolean;
                            /** @enum {string|null} */
                            reason: "TAKEN" | "TOO_SHORT" | "TOO_LONG" | "BAD_CHARACTERS" | "MIXED_SCRIPTS" | "NOT_ALLOWED" | null;
                        };
                    };
                };
                /** @description UNAUTHENTICATED (no valid sign-up token or session) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                403: components["responses"]["Forbidden"];
                /** @description VALIDATION (`handle` missing, empty or longer than 64 characters) */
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
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/handles/suggest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Three free handles to pick from
         * @description As `GET /handles/check` (a sign-up token or a session, rate limited; a suspended or closed account's session is 403). Three different handles that follow the rule and were free ignoring case when read: a Latin word, `_` and 2–4 digits (e.g. `Falcon_42`). Suggestions aren't held.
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
                /** @description Suggestions */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            handles: string[];
                        };
                    };
                };
                /** @description UNAUTHENTICATED (no valid sign-up token or session) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                403: components["responses"]["Forbidden"];
                429: components["responses"]["RateLimited"];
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
    "/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Profile, limits, today's spend, preferences, break status, your stats, Home's Get started, your poll vote */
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["Forbidden"];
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
    "/me/handle": {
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
        /**
         * Change your handle (once per 30 days, never while in a live drop)
         * @description The same rule as sign-up (`Config.handle`, 422 `HANDLE_INVALID` with `reason`). Not while you are registered in a LIVE or PAUSED drop, or in the minute before a SCHEDULED drop you joined starts (409 `HANDLE_LOCKED_LIVE`; earlier, a SCHEDULED or POSTPONED drop you joined doesn't lock it), and once per 30 days on the server's clock (409 `HANDLE_CHANGE_TOO_SOON` with `nextChangeAt`); the first rename after sign-up may come at once. Taken ignoring case by another account, or exactly your own handle, is 409 `HANDLE_TAKEN` (as `GET /handles/check` answers TAKEN). **A change of case only of your own handle (`selam_42` → `Selam_42`) is a rename: the 30 days start.** A retry with the key of a 200 returns it first; then, in this order: the rule, LOCKED_LIVE, your own handle, TOO_SOON, another account's. Past bids keep the handle they were hashed with (the public log and the bid list never change); new bids, the live room, `GET /me` and a drop's `winnerHandle` show the new one. A retry with the same Idempotency-Key returns the stored 200 (the same key with another body is 422); an error is never stored, so a retry decides again. 503 + `Retry-After` when you joined a drop while the rename ran, or the account is busy for a moment: nothing changed, retry with the same key.
         */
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
                    "application/json": {
                        handle: string;
                    };
                };
            };
            responses: {
                /** @description Changed */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            handle: string;
                            /**
                             * Format: date-time
                             * @description The next change is allowed from then
                             */
                            handleChangeableAt: string;
                        };
                    };
                };
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["ConsentRequired"];
                /** @description HANDLE_TAKEN | HANDLE_CHANGE_TOO_SOON (with `nextChangeAt`) | HANDLE_LOCKED_LIVE */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description HANDLE_INVALID (with `reason`) | VALIDATION (a body that isn't exact, or the Idempotency-Key rules) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                503: components["responses"]["KeyBusy"];
            };
        };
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["Forbidden"];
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
                503: components["responses"]["KeyBusy"];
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
        /**
         * Update settings (F2)
         * @description A patch that only turns off `showMaskedPhone`, `smsReminders`, `remindersEnabled` or `newDropAlerts` (one or more of them, each `false`, nothing else in the body) works without the current consent: withdrawing is never gated. Turning off one that is already off passes too. Any other patch (`locale`, `homeChecklistHidden` either way, or any of them `true`) needs the current consent, else 403 `CONSENT_REQUIRED` and nothing is changed. The order: the session (401, or 403 `FORBIDDEN` for a suspended or closed account), then the body and the Idempotency-Key header (an invalid one is 422 `VALIDATION` with or without the consent), then the consent (403 `CONSENT_REQUIRED`), then the rate limit (429, the `/me/*` writes' bucket, opt-outs too); a reused Idempotency-Key (422) is checked last, inside the write.
         */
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
                401: components["responses"]["Unauthenticated"];
                /** @description CONSENT_REQUIRED: the patch isn't an opt-out only (`locale`, `homeChecklistHidden`, or a switch turned on) and the user hasn't accepted the current rules; checked after the body (an invalid body is 422 first), nothing changed. Show the rules screen as the consent gate says, then send it again. | FORBIDDEN: the account is suspended or closed (checked first). */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        /**
                         * @example {
                         *       "type": "https://drop.et/problems/consent-required",
                         *       "title": "Consent required",
                         *       "status": 403,
                         *       "code": "CONSENT_REQUIRED"
                         *     }
                         */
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
                503: components["responses"]["KeyBusy"];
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
         * @description A value at or below the current limit applies at once and cancels a pending raise of that limit. A higher value becomes `pending*` and applies at `pendingEffectiveAt` (24 h later). Both limits share one `pendingEffectiveAt`, so a new raise restarts the wait for any pending raise. A raise to a value at or below the one already pending keeps the existing time. The maximums are the defaults (ETB 300/day, ETB 2,000/month). **Safer play off (phase 1, B20c):** while the server's safer-play setting is off (`flags.saferPlay: false`), this answers 409 `FLAG_OFF` and changes nothing, and joins and bids check no limits (spend is still counted).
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["ConsentRequired"];
                /** @description FLAG_OFF (safer play is switched off, `GET /config` `flags.saferPlay`; phase 1): nothing changed or stored. A response stored with this key while it was on is returned instead (a replay answers first). */
                409: {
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
                503: components["responses"]["KeyBusy"];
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
         * @description 24h, 7d and 30d are breaks; 6m is the 6-month self-exclusion (6 calendar months, Addis time). A break never shortens an existing one (`breakUntil` is the later of the two) and can't be ended early. While it lasts, join, bid and a new top-up return 409 `ON_BREAK` with `breakUntil`, and a replayed top-up hands out no payment sheet. **Safer play off (phase 1, B20c):** while the server's safer-play setting is off, this answers 409 `FLAG_OFF` and no break or self-exclusion can start (an exclusion set by DROP operations, `excludedUntil`, still applies). A break or self-exclusion taken while it was on then no longer stops a join or a bid (no `ON_BREAK`, ADR-021 §6); a new top-up still answers `ON_BREAK` until it ends.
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["ConsentRequired"];
                /** @description FLAG_OFF (safer play is switched off, `GET /config` `flags.saferPlay`; phase 1): nothing changed or stored. A response stored with this key while it was on is returned instead (a replay answers first). */
                409: {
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
                503: components["responses"]["KeyBusy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/drops": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * My drops (Active and Finished tabs)
         * @description The caller's registrations (a drop you left isn't one; a refunded one is). `active`: SCHEDULED, LIVE and PAUSED drops, LIVE and PAUSED first, then the soonest start (a postponed drop by its new start), then `dropId`, all ascending; a LIVE drop past its `deadlineAt` stays here until its result. `finished`: the rest, newest end first, then `dropId`, both descending: a drop the clock ended by its close time, a cancelled one by the time it was cancelled, an old one the funding gate made POSTPONED (none since 0.13.34, B25a) by the funding check. Pages of 20; pass `nextCursor` back as `cursor` with the same `tab`. A drop that starts or ends between two pages may be missed or shown twice: reload the tab from the first page when you need it exact. Needs a session, not the current consent (a read).
         */
        get: {
            parameters: {
                query: {
                    tab: "active" | "finished";
                    cursor?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Page of my drops */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            items: components["schemas"]["MyDropRow"][];
                            nextCursor: string | null;
                        };
                    };
                };
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["Forbidden"];
                /** @description VALIDATION (a missing or unknown `tab`, or a `cursor` that is malformed, over 200 characters, out of range or from the other tab) */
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
    "/me/notifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The notifications inbox, newest first
         * @description The caller's in-app notices, newest `createdAt` first, kept 90 days (a notice's 90 days count from its `createdAt`: an OUTBID's last update). Most are written by the server a few seconds after what they tell (never in the request that caused it); CLAIM_UPDATE and DEMO_CREDIT are written with the change or the credit itself, so they are in the inbox once that request has answered (your own claim, callback or sign-up included). OUTBID is one row per drop, updated in place (it becomes unread again and moves to the top). PRIZE_WAITING goes to the winner and WINNER_ANNOUNCED to the drop's other players, never to anyone else. `unread=true` keeps the unread ones. `unreadCount` counts every unread notice of the caller whatever the filter or page, for the bell (also `Me.unreadNotifications`). Read it when the app comes back into view after being away (the client decides how long counts as away; drop-frontend uses 30 s) and after the user's own actions that can change it (marking notices read, a join, a bid's outcome, a claim); **never on an interval** (B31, 0.13.35: wins and money also go by SMS, and the live room's `you` tells an outbid). No live updates in phase 1. Pages of 50; pass `nextCursor` back as `cursor` with the same `unread`. An OUTBID updated between two pages moves to the top, so a later page may miss it or show it again.
         */
        get: {
            parameters: {
                query?: {
                    cursor?: string;
                    unread?: boolean;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Page of notifications */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            items: components["schemas"]["Notification"][];
                            nextCursor: string | null;
                            unreadCount: number;
                        };
                    };
                };
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["Forbidden"];
                /** @description VALIDATION (a malformed cursor, one over 200 characters or from the other `unread` filter, or an `unread` that isn't a boolean) */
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
    "/me/notifications/read": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Mark notifications read
         * @description `{ids}` marks those (unknown or someone else's ids are ignored), or `{all: true, upTo}` marks every one whose `createdAt` is at or before that of `upTo`, the newest item the client has seen (inbox order; an OUTBID updated since has a later `createdAt`), so a notice that arrived or changed after the user last looked stays unread (rarely, a CLAIM_UPDATE or DEMO_CREDIT committing at the very moment of the mark, dated just before it, is marked with it). If `upTo` is itself an OUTBID updated since the client saw it, its new `createdAt` counts (send the newest item of a fresh fetch). An `upTo` that is unknown, someone else's or past 90 days marks nothing. Either way the answer is 204. A retry with the same Idempotency-Key changes nothing more (an OUTBID that became unread again since stays unread).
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
                        ids: string[];
                    } | {
                        /** @constant */
                        all: true;
                        /** Format: uuid */
                        upTo: string;
                    };
                };
            };
            responses: {
                /** @description Marked */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["ConsentRequired"];
                /** @description VALIDATION (a body that isn't one of the two, or the Idempotency-Key rules) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                503: components["responses"]["KeyBusy"];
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
         * @description live = LIVE, PAUSED (oldest start first); upcoming = SCHEDULED (soonest start first); results = CLOSED, AWARDED, NO_WINNER, FULFILLED, FORFEITED, CANCELLED, POSTPONED (newest start first: every final status). A postponed drop stays SCHEDULED with its new start and `postponedFromStartAt` (B25, 0.13.32), so it stays among the upcoming ones. POSTPONED is no longer produced (0.13.34, B25a: no funding gate); an old drop the gate stopped keeps it and is listed in results. DRAFT drops are never listed. `kind` (B33, 0.13.41) keeps only the drops whose prize is a product (`product`) or a business kit (`kit`); without it every drop is listed, kits included, as before. Pages of 20; pass `nextCursor` back as `cursor` with the same `status` and the same `kind` (or none, if the page had none). The bearer token is optional: with a valid one, every item carries `isRegistered` (a private answer); without one the answer is shared and may be up to 5 s old (about a second after an admin's or the engine's change to a drop: publish, postpone, cancel, pause, resume, start, close; see the `Cache-Control` rule; `kind` is part of what is shared, so a kit page and an every-drop page are two answers). Take "joined" from `GET /me/drops`.
         */
        get: {
            parameters: {
                query: {
                    status: "live" | "upcoming" | "results";
                    /** @description Only drops whose `product.kind` is PRODUCT (`product`) or KIT (`kit`); omitted, every drop (B33, 0.13.41) */
                    kind?: "product" | "kit";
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
                /** @description VALIDATION (unknown status or kind, or a cursor that is malformed or from another status or another `kind`: a cursor from a `kind=kit` page is refused on a `kind=product` page and on a page without `kind`, and one from a page without `kind` on a page with one) */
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
    "/drops/by-code/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The drop a code names (links into the app, typing a code)
         * @description `code` is the drop's `code` (`DR-` and 5 Crockford base32 characters), case-insensitive, with or without `DR-` (`DR-7K2Q9`, `dr-7k2q9`, `7K2Q9` and `DR7K2Q9` name the same drop); Crockford's look-alikes are read as such (O → 0, I and L → 1). Answers as `GET /drops/{dropId}` (the token is optional, the same caching: without one the answer is shared and may be up to 5 s old, about a second after an admin's or the engine's change to the drop). Anything else in the path (another length, U, a space or other punctuation) isn't a code: 404, never 422, and answered without a database read. Paths are logged: send what was typed only once it reads as a code (normalise it first), never other typed text such as a phone number; the ingress logs a path that isn't code-shaped as `/v1/drops/by-code/-`. Every link into the app uses `<webHost>/drop?code=<code>` (a share link opens the share page first, `GET /share/{code}`, which sends people there).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Any string; one that isn't a code is 404 (the server reads at most 12 characters as one) */
                    code: string;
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
                /** @description NOT_FOUND (no drop has this code, it isn't published yet, or it isn't a code) */
                404: {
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
         * @description The bearer token is optional; with a valid one the body carries `isRegistered` (a private answer). Without one the answer is shared and may be up to 5 s old (see the `Cache-Control` rule): its counts, a LIVE drop's `deadlineAt`, a `joinOpen` that turns with time, a prize's end and the winner's handle included (a join and every bid are decided by the server's clock; in the live room count down from the socket). An admin's or the engine's change to the drop (publish, postpone, cancel, pause, resume, start, close) ends the shared copy within about a second (up to 5 s while the server can't hear such changes), so its `status`, `startAt` and `postponedFromStartAt` don't lag a change by more than that. Take "joined" from `GET /me/drops`, or `GET /drops/{dropId}/me` on the drop's own screens.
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
         * Join the drop and pay the entry fee from DROP balance (A4), also while it is live
         * @description **V2 (B20a): open until the end.** A join is accepted while the drop is SCHEDULED from `registrationOpensAt` (also past `startAt`, until the engine starts it) and while it is LIVE before `deadlineAt`, decided under the drop's lock on the database clock: a join that arrives as the clock hits 0:00 is JOIN_CLOSED and nothing is charged. Closed while PAUSED, CANCELLED or over. A postponed drop keeps taking joins (B25, 0.13.32: it stays SCHEDULED), also once it is live, until 0:00; its entries carry over. `joinOpen` on the drop says whether joining is open now. A live join can answer 503 when the wallet is busy: retry with the same key. A late joiner bids like everyone else: bid number 1 at the ladder's first fee, at most `maxBids` bids, the same clock; after the join, send `sub` again on the live socket to get the room (its snapshot and `you`) instead of the lobby. **The entry fee is not refundable** (except when the drop is cancelled: every fee comes back). **An account acknowledges that once** (B20b): until it has, every join, a free entry's too, answers 409 ENTRY_FEE_ACK_REQUIRED unless it carries the body `{acknowledgeNonRefundable: true}`. Only a join that registers (201) records the tick (`Me.entryFeeAcknowledged` true from then on, for good): any refused join records nothing (e.g. INSUFFICIENT_FUNDS, LIMIT_REACHED_*, a 503), so its retry with the same key sends the body again. A ticked account may send the body or not; it changes nothing. ALREADY_JOINED (200) and a replay answer first and record nothing. The body isn't part of the request for the Idempotency-Key (see the root description). The entry fee is charged once and counts toward the daily and monthly limits (spend is counted also while safer play is off, when no limit is checked). After a 409 INSUFFICIENT_FUNDS (A4b): top up at least max(100, shortfallSantim) and at most `Wallet.topupRoomSantim` (a preset never above that room) with that top-up's **own** key. If the room is less than that minimum, don't offer a new top-up: reopen a pending one with its key, or say what fills the room. Wait until the order is PAID with `notCreditedReason` null, then call again with this join's **original** Idempotency-Key. Failures are not stored, so the retry is evaluated again and the user can never be charged twice. The top-up can itself be refused (e.g. TOPUP_CLOSED_FINAL_PHASE, if the user is in another drop's final phase). While one join of the user to this drop is in progress, another one, with the same key or another, answers 503 `INTERNAL` with `Retry-After` at once (nothing charged or stored); retry it with its key. Before the drop's start time, a join that finds the user's wallet busy waits at most 50 ms for it, then answers the same 503. From the start time on (B20a) a join never waits for the wallet or the account while it holds the drop: it tries again twice within about 70 ms, then answers that 503. A join that records the tick (B20b) never waits for the account's row, before the start or after it: it tries again twice, then answers that 503 (each retry counts toward the join's rate limit).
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
            /** @description Optional: `{acknowledgeNonRefundable: true}` when the user ticks "the entry fee is not refundable", while `Me.entryFeeAcknowledged` is false (and again on that join's retries). Exactly this object or no body (an empty one): `{}`, `false`, `null`, another field or another content type is 422 VALIDATION. */
            requestBody?: {
                content: {
                    "application/json": {
                        /** @constant */
                        acknowledgeNonRefundable: true;
                    };
                };
            };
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["ConsentRequired"];
                /** @description NOT_FOUND (no such drop, or not published yet) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description Checked in this order (B20a), the first that applies is the code: FLAG_OFF (paid entry while paid bidding is off) | JOIN_CLOSED (registration not open yet, PAUSED, CANCELLED, over, or LIVE past `deadlineAt`, also when the join met the close) | EXCLUDED | ON_BREAK (with breakUntil) | ENTRY_FEE_ACK_REQUIRED (the account hasn't acknowledged that entry fees aren't refunded, and the join carries no `{acknowledgeNonRefundable: true}`) | INSUFFICIENT_FUNDS (with shortfallSantim) | LIMIT_REACHED_DAILY | LIMIT_REACHED_MONTHLY. While safer play is off, ON_BREAK and LIMIT_REACHED_* are never answered (EXCLUDED is). ALREADY_JOINED and a replay answer 200/201 before all of these. Nothing was charged or stored. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID, missing or malformed Idempotency-Key, the key was used for a different request, or a body that isn't exactly `{acknowledgeNonRefundable: true}`) */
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["ConsentRequired"];
                /** @description NOT_FOUND (no such drop, or not published yet) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description JOIN_CLOSED (the drop has started or ended) | CANNOT_LEAVE_PAID (an entry fee was paid) */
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["Forbidden"];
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
         * The bid log (paged by sequence); players only while the drop runs (LIVE or PAUSED)
         * @description **While the drop is LIVE or PAUSED only its players read it** (B21b, ADR-019 §4): without an Authorization header 401 `UNAUTHENTICATED`; a header that doesn't verify (or a session that ended) 401; a suspended or closed account 403 `FORBIDDEN`; signed in without an ACTIVE registration in the drop 403 `NOT_REGISTERED`. At every other status (SCHEDULED, and once it ends: AWARDED, NO_WINNER, FULFILLED, FORFEITED, CANCELLED, POSTPONED) it is public: no session needed, and an Authorization header is verified but its answer discarded (even one that doesn't verify reads the log). The status that decides is the one the page is read with. The order: 422, 404, then 401, then 403 `FORBIDDEN`, then 403 `NOT_REGISTERED`. The drop's accepted bids with `seq` greater than `afterSeq`, in `seq` order, at most `limit` of them: page on with the last item's `seq`. **Newest first:** `order=desc` with `beforeSeq` (exclusive; omit it for the newest page), in descending `seq` order, paged on with the last item's `seq` as the next `beforeSeq`. Don't mix them: any `afterSeq` with `order=desc` (even 0), or `beforeSeq` without `order=desc`, is 422. Fewer than `limit` items means the log ends there for now (oldest first: a LIVE drop gets more; newest first: the first bid was reached). A LIVE drop's newest-first pages have no gaps (a later bid only adds a newer seq). Each bid carries what its hash covers (`handle` as hashed, `bidNumber`, `acceptedAt`), its `prevHash` and its `hash`: the rows of `GET /public/drops/{dropId}/log.csv` (TDD §8.1). Any published drop: a SCHEDULED or POSTPONED drop has no bids. `phoneMask` follows the bidder's current choice (null unless they opted in). Each bid also carries its clock (0.13.47, not hashed, not in `log.csv`): `clockLeftMs`, the time left when it was accepted, and `resetS`, the clock right after it.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Oldest first only (exclusive). The default is for `order=asc`: never send `afterSeq` with `order=desc` (even 0, 422) */
                    afterSeq?: number;
                    limit?: number;
                    /** @description `asc` (oldest first, with `afterSeq`) or `desc` (newest first, with `beforeSeq`) */
                    order?: "asc" | "desc";
                    /** @description With `order=desc` only (exclusive); omit it for the newest page */
                    beforeSeq?: number;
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
                /** @description UNAUTHENTICATED (the drop is LIVE or PAUSED and there is no valid session: no Authorization header, one that doesn't verify, or a session that ended) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_REGISTERED (the drop is LIVE or PAUSED and you have no ACTIVE registration in it) | FORBIDDEN (the drop is LIVE or PAUSED and the account is suspended or closed) */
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
                /** @description VALIDATION (dropId is not a UUID, `afterSeq` below 0, `beforeSeq` below 1, `limit` outside 1–500, not an integer, `order` not `asc` or `desc`; `afterSeq` with `order=desc`, `beforeSeq` without it: `errors[].loc` names the parameter) */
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
        put?: never;
        /**
         * Place a bid (one tap; client locks the button until this answers)
         * @description The server looks up the fee (`ladderSantim[expectedBidNumber - 1]`); the client never sends an amount. Every check runs on the database clock under the drop's lock, so a bid and the close can never both win: a bid accepted before the deadline resets the clock, and anything after it is TOO_LATE. **Idempotency (bids differ from the global rule):** the first decision for a key is final. A retry with the same key returns the stored answer, 201 or 409, with the same status and body, even if things have changed since (e.g. a 409 INSUFFICIENT_FUNDS stays 409 after a top-up). Use a new key per tap, and reuse it only to retry a request whose answer you didn't get or that answered 500. 401, 403, 404, 422, 429 and 503 are never stored: a retry is evaluated again. Bid keys are their own namespace: a key used on another route isn't compared with a bid's. **Decided within `bid.decisionCeilingMs` (3 s)** (0.13.20): a bid is decided within `GET /config` `bid.decisionCeilingMs` (3000) of the server taking it up (before its session is checked), or answered 503 with nothing stored. No decision is begun after the ceiling, but when the server is overloaded the answer (201, 409 or 503) can reach you after it, usually within about 2 s (waiting for a database connection, a slow statement, or another request with the same key). A same-key repeat while the first is running gets the first one's decision. Show "Still checking your bid…" until the answer, never a second tap's own result. **Paid bids only** (request 018, 0.13.2): free tokens are never granted or spent, so every bid is paid from the balance at its ladder fee and needs paid bidding on. `useFreeToken` is deprecated and ignored: send `false` or leave it out (true, false and absent with one Idempotency-Key are the same request; a key first used before 0.13.2 matches the body it was sent with). A player has at most `maxBids` bids (the ladder's length): the next one is NO_BIDS_LEFT. **Safer play off (phase 1, B20c):** while the server's safer-play setting is off, ON_BREAK and LIMIT_REACHED_* are never answered (spend is still counted); EXCLUDED is.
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["ConsentRequired"];
                /** @description NOT_FOUND (no such drop, or not published yet) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description Rejected; never charged. Checked in this order, and the first that applies is the code: NOT_LIVE (not LIVE: not started, paused or over) | TOO_LATE (with lateByMs: how long after the deadline the server decided) | ALREADY_LEADING | NOT_REGISTERED (not registered in the drop, or the registration was refunded) | NO_BIDS_LEFT (all `maxBids` bids used: the ladder's length) | FEE_CHANGED (expectedBidNumber isn't the next bid number: the UI showed a stale fee; refresh `GET /drops/{dropId}/me`) | EXCLUDED | ON_BREAK (with breakUntil) | INSUFFICIENT_FUNDS (with shortfallSantim) | LIMIT_REACHED_DAILY | LIMIT_REACHED_MONTHLY. While safer play is off, ON_BREAK and LIMIT_REACHED_* are never decided (EXCLUDED is; a decision stored before still replays). FLAG_OFF (paid bidding is switched off, whatever `useFreeToken` says) is checked before all of these and again when the fee is paid; while a flag is off it may answer even for a drop that doesn't exist. A retry with the same Idempotency-Key returns this stored response again. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID, a body that isn't exactly BidRequest, missing or malformed Idempotency-Key, or the key was used for a different request: another `expectedBidNumber` or another drop) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                /** @description INTERNAL: briefly busy: a lock didn't come free in time, the bid wasn't decided within `bid.decisionCeilingMs` of being taken up (0.13.20), or the database couldn't be reached for a moment. Nothing was changed or stored: retry after `Retry-After` with the same Idempotency-Key. The causes include a busy drop (other bids, the engine, an admin command) and the bidder's own wallet held by something else: one of their top-ups being settled or credited, their bid or join in another drop, the refunds of a cancelled drop (which hold each refunded participant's wallet until all of them commit; the old funding gate's postpone did too, none since 0.13.34), or telebirr's report of a refund being recorded. A bid never waits for that wallet while it holds the drop: it lets the drop go and tries twice more within about 70 ms, so the drop's other bids never wait for it. Each try is decided when it runs, so one that runs after the deadline is 409 TOO_LATE. Each try counts against the per-user cap across drops (see Rate limits): once that is used up, the bid answers this 503 without trying again. */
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
         * @description For a drop that is over: AWARDED, NO_WINNER, FULFILLED, FORFEITED, CANCELLED or POSTPONED (POSTPONED only for an old drop the funding gate stopped: none since 0.13.34, B25a; a drop an admin postponed stays SCHEDULED). Any other status is 409 `INVALID_STATE` (no result yet; a LIVE drop past its `deadlineAt` reads "result coming" until `closed`). NO_WINNER: nobody bid, and the entries aren't refunded. Public without a session; with one, the response adds the caller's `mine` and `refundedSantim`. An Authorization header that doesn't verify → 401 (call without one). Without a session the answer is shared and may be up to 30 s old (see the `Cache-Control` rule: `status` may still read AWARDED for that long after the prize is handed over or forfeited), except one that shows a `winnerPhoneMask`, which is never shared: an opt-out hides it at once. Send the token only when the screen needs `mine` or `refundedSantim`.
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
                /** @description UNAUTHENTICATED (an Authorization header was sent but doesn't verify; call without one) */
                401: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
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
         * The drop's share link (and, deprecated, a share text). Deprecated (0.13.0)
         * @deprecated
         * @description **Deprecated (0.13.0):** kept and still working, but optional: the app builds the share link itself, `https://<GET /config links.shareHost>/d/<code>`, so signed-out visitors can share too. `url` is that same link (B23e, 0.13.14): the share page `https://<links.shareHost>/d/<code>`, exactly that (no query, so nothing about the sharer; `GET /share/{code}` says what it answers). It previews in messengers from the drop's state and sends people on to `https://<links.webHost>/drop?code=<code>`. Before 0.13.14 `url` was that deep link itself (B19a; before it, `/drop?id=`). `text` is deprecated (the app writes its own share copy): in the user's locale (`om` falls back to English for now), it names the product, the start time (Addis) and the entry fee.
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
                            /**
                             * Format: uri
                             * @description https only: an https page that opens the drop in the mini-app (the share page, `https://<links.shareHost>/d/<code>`; it may hand over to telebirr's deep link itself). If telebirr's own scheme is ever needed here, it is named in this description first (request 013). Staging and production serve exactly that; a development server's `SHARE_URL_TEMPLATE` is its own setting (its default is the share page, https).
                             */
                            url: string;
                            /**
                             * @deprecated
                             * @description Deprecated (0.13.0); the app writes its own copy
                             */
                            text: string;
                        };
                    };
                };
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["Forbidden"];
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
        /** Balance, today's spend (F1) */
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["Forbidden"];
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
         * @description The caller's own entries, newest first, 50 a page. Omit `cursor` for the first page and pass `nextCursor` back unchanged for the next (treat it as opaque); entries added meanwhile never shift the pages. `label` is in the user's saved locale (am, en; om gets English for now). A top-up waiting for room appears only when it is credited (`Wallet.waitingTopupSantim` until then). **Filters (B24):** `group` keeps one `LedgerEntry.group`; `q` keeps the entries whose `reference` starts with it, ignoring case, or, when `q` is a whole drop code read as `GET /drops/by-code/{code}` reads it (`DR-7K2Q9`, `dr-7k2q9`, `7K2Q9`, `DR7K2Q9`), that drop's entries (its `DRP-7K2Q9` references). Nothing else is searched (no partial code, product name, amount or label: `DR-7K` finds nothing). Both filters keep the cursor rules: pass them unchanged with the cursor.
         */
        get: {
            parameters: {
                query?: {
                    cursor?: string;
                    group?: "TOPUP" | "ENTRY" | "BID" | "REFUND" | "OTHER";
                    /** @description A reference prefix, e.g. `DRP-7K2Q9` or `drp-7k2q9-b0`, or a whole drop code. Letters, digits and `-` only: anything else (a space inside, `#`, Ethiopic) is 422, so send only those or show "no results" */
                    q?: string;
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["Forbidden"];
                /** @description VALIDATION (a malformed or empty cursor: omit it for the first page; an unknown `group`; a `q` that isn't 1–32 letters, digits or `-`: omit an empty one) */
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
         * Create a telebirr top-up order (B2/B3; phase 2)
         * @description Phase 2: top-ups are off in phase 1 (`flags.topup` false, 409 `FLAG_OFF`); phase-1 money is demo money. Creates an order and returns the payload for the telebirr payment sheet. We ask telebirr to take no payment after `payableUntil` (15 minutes after the order was created). **A top-up can't be returned to telebirr:** say so before the sheet opens. Nothing is credited here and the client never decides success: after the sheet closes, poll `GET /wallet/topups/{orderId}`. **Crediting:** the balance is credited when telebirr confirms a payment of the order's amount that can be applied and it fits, unless telebirr reported the order refunded: a refund notify, whatever status it carries, or a settlement refund row (see Cap). telebirr's notify says so, or the server finds out by asking. It asks from about 2 minutes after the order was created until it has processed telebirr's answer to a query sent once the order is 24 hours old. A query that failed, or whose answer it couldn't read or process, is repeated at any age. It stops earlier when the order is PAID, or when a fresh notify or an answer reports a payment that can't be applied (another amount, a trade number another PAID order has), or an answer reports a pending order failed or expired with another amount. It starts asking again at any age, also after it stopped, if the order isn't PAID and either a payment notify that the server processes (not a later copy: see the webhook's Copies) comes with an old, future-dated or unreadable `notifyTime`, or the daily settlement check (the last three days) lists a payment of the order's amount. That check never credits by itself. A credit usually takes a few minutes but has no time bound (longer under load or in a telebirr outage), so don't promise one. There is no live event: refetch `GET /wallet`, and send `sub` again in a live drop to refresh `you`. **Cap:** the amount must fit `Wallet.topupRoomSantim`. An open order holds its amount of that room until it is no longer PENDING or is 20 minutes old (5 minutes after `payableUntil`: it may still be paid later), so after a failed attempt to open the sheet retry with the same key instead of creating another. A payment that doesn't fit when it arrives (for example, a drop's refund came in meanwhile) waits: PAID with `notCreditedReason`, and it is credited automatically once the balance has room. A payment for an order that telebirr reported refunded from its side (as above) before it was credited waits too, also if it fits, and is never credited: finance has to settle it (no tool does that yet: show "contact support"). **Final phase:** while the user is registered in a drop that is LIVE or PAUSED in the last of its `phases` (the whole drop if it has one), every new top-up of that user is refused, on any screen, and a replay hands out no payload. An order created earlier is still credited.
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["ConsentRequired"];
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
                /** @description INTERNAL (briefly busy, or the database couldn't be reached for a moment, or a request with this Idempotency-Key is still in progress: B21h, D1). This answer moved no money and holds no payload. An order may already be recorded for the key, and then holds its room as Cap says. Retry after `Retry-After` with the same Idempotency-Key: that order is continued. */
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["Forbidden"];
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
         * @description Only the winner of the drop gets an answer. Everyone else gets 403 FORBIDDEN, also for a drop that has no award (not closed yet, no winner, cancelled) or doesn't exist: the answer never says which. While UNCLAIMED, `recipientName` is the account's telebirr KYC name (null for an account made by phone, which has none: the winner types it at the claim, and `nameEditable` is true until `claimDeadline`) and `contactPhone` the account's own number (the prefill for E1).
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
                401: components["responses"]["Unauthenticated"];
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
         * Confirm details (E1); for a phone account, also the recipient's name
         * @description The first call confirms the details → DETAILS_CONFIRMED (E2). `contactPhone` is the number the call desk will call (it may differ from the account's number). The recipient name is checked against an ID at handover. **An account with a telebirr KYC name** claims with that name, copied and read-only: `recipientName` sent → 422 NAME_LOCKED (also the same name, also on a later call). **An account without one** (made by phone, 0.13.16) sends `recipientName` on its first call (3–60 Ethiopic or Latin letters, spaces and `. ' -`, starting with a letter: `GET /config` `claimName`): missing → 422 NAME_REQUIRED, outside the rule → 422 VALIDATION. A later call may send a new name (it replaces the typed one) or leave it out (it is kept), while `nameEditable`. Later calls change the contact phone while the status is DETAILS_CONFIRMED, CALLING, CALLBACK_REQUESTED or UNREACHABLE (`detailsEditable`); a call while UNREACHABLE (a new number or the same one) also asks for a call (CALLBACK_REQUESTED). The order of the checks, for any account: the body's rules first (422 VALIDATION, also a `recipientName` outside `claimName` or null), then the state (from DELIVERY_AGREED on, and from `claimDeadline`, every call is 409 INVALID_STATE), then the name (422 NAME_REQUIRED / NAME_LOCKED). From DELIVERY_AGREED on the number can only be changed on the phone with the call desk, and the name can't be changed. A typed name is personal data like the contact phone: it never goes into the audit log or a log line, and it is deleted with the phone and the place, 90 days after the claim ended (null then). A retry with the same Idempotency-Key returns the stored response, with `recipientName`, `contactPhone` and `agreedSlot.place` as they are now (the server doesn't keep personal data with the key: after the 90-day deletion they are empty; a KYC name stays).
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
                        /** @description Only for an account without a KYC name: required on its first call, optional after (left out, the typed name is kept). The rule is `GET /config` `claimName` */
                        recipientName?: string;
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
                401: components["responses"]["Unauthenticated"];
                /** @description CONSENT_REQUIRED | FORBIDDEN (not the winner of this drop, or the account is suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INVALID_STATE: the claim is past DETAILS_CONFIRMED, CALLING, CALLBACK_REQUESTED and UNREACHABLE (from DELIVERY_AGREED on, or ended), or `claimDeadline` has passed. Checked after the body's rules (422 VALIDATION) and before the name (NAME_REQUIRED / NAME_LOCKED). Nothing was changed. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID, a contactPhone that isn't an Ethiopian mobile number, a recipientName outside `GET /config` `claimName` or null, another field, a missing or malformed Idempotency-Key, or the key was used for a different request) | NAME_REQUIRED (an account without a KYC name sent no recipientName on its first call) | NAME_LOCKED (an account with a KYC name sent recipientName). Nothing was changed. */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                503: components["responses"]["KeyBusy"];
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
                401: components["responses"]["Unauthenticated"];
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
                503: components["responses"]["KeyBusy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/awards/{dropId}/photo-consent": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                dropId: components["parameters"]["DropId"];
            };
            cookie?: never;
        };
        get?: never;
        /**
         * Show or hide your delivery photo on the winners page (O24)
         * @description The winner's opt-in for the publishable delivery photo (a second photo, never the ID check's), answered with the claim (`Claim.showDeliveryPhoto`). **The photo itself is published from B23f**: until then the consent is recorded and `GET /winners` shows no photo, whatever it says (`Winner.deliveryPhotoUrl`). Only the winner of the drop (403 for anyone else, also for an unknown drop id or a drop without an award). Changeable any time: while UNCLAIMED, after `claimDeadline`, and for a forfeited win, which never shows a photo. Once photos are published (B23f), `show: false` takes it down: within a minute it is gone from `GET /winners` and its public URL stops resolving (the object is deleted or moved, cached at most 60 s). `show: false` needs no current consent; `show: true` does. Sending the value it already has changes nothing (200). A retry with the same Idempotency-Key returns the stored response, with the personal fields (see `…/claim`) and `showDeliveryPhoto` as they are now.
         */
        put: {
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
                        show: boolean;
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
                401: components["responses"]["Unauthenticated"];
                /** @description CONSENT_REQUIRED (only for `show: true`) | FORBIDDEN (not the winner of this drop, or the account is suspended or closed) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (dropId is not a UUID, a body that isn't exact, or the Idempotency-Key rules) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                503: components["responses"]["KeyBusy"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/winners": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Recent winners (the Winners tab), newest first
         * @description Public (an Authorization header is ignored, even one that doesn't verify). Drops won (AWARDED, FULFILLED, and FORFEITED: forfeited wins are listed, without a photo), newest `closedAt` first, ties by `dropId` descending, pages of 20: pass `nextCursor` back as `cursor` with the same `q`, `category` and `kind` (null: the last page). `q` (trimmed) matches the product name (case-insensitive, any part of it; `%` and `_` match themselves) or the drop's code exactly, read as `GET /drops/by-code/{code}` reads it (`dr-7k2q9` and `7K2Q9` find `DR-7K2Q9`); it never searches a phone number or anything else about the winner (don't send one: it finds nothing). Omit an empty `q` (`?q=` is 422). `winnerPhoneMask` only if the winner opted in, `deliveryPhotoUrl` only while the winner consents (`PUT /awards/{dropId}/photo-consent`; null until B23f publishes photos), `deliveryStatus` DELIVERED once the prize was handed over. A per-process cap of reads in flight and a time limit on the read: over either, 503 at once, nothing changed. A page without an Authorization header is shared and may be up to 10 s old (see the `Cache-Control` rule: a new winner, a delivery), except one that shows a `winnerPhoneMask` or a `deliveryPhotoUrl`, which is never shared: an opt-out hides them at once. With an Authorization header the page is the same, never shared. **B37 (0.13.46):** the chips `category` or `kind` (one at a time) narrow the list and combine with `q`; a cursor belongs to its chip (another chip's, or none's, is 422), as `GET /drops`' `kind`. The first page (no `cursor`) carries `stats` and `filters` over the whole history, whatever the `q` or the chip; later pages carry them as null. They are counts and sums only (no handle, mask or photo), on the shared answer, and may be up to 10 s behind the items (the server keeps its own copy that long), so a shared page's figures may be up to 20 s old in all. Rarely, when the server can't count them within the read's time limit, a first page still answers 200 with its items and both null: show the All chip only and hide the stats row.
         */
        get: {
            parameters: {
                query?: {
                    cursor?: string;
                    q?: string;
                    /** @description B37: only winners of drops whose product is a PRODUCT of this category. A business kit is under `kind=kit` only, whatever its category (a game-zone kit, GAMING, is a Kits win), so no winner is under two chips. Not with `kind` (422). */
                    category?: components["schemas"]["ProductCategory"];
                    /** @description B37, the Kits chip. Only winners of drops whose product is a KIT. Not with `category` (422). `product` is not a chip here (422): for every prize send no chip, for one kind of product send its `category`. */
                    kind?: "kit";
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Page of winners */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            items: components["schemas"]["Winner"][];
                            nextCursor: string | null;
                            /** @description B37, the stats row. Over every winner the list shows, ignoring `q`, `category` and `kind` (every first page carries the same figures), counting AWARDED and FULFILLED drops only (a FORFEITED prize reached nobody: it stays in `items` and in `filters`). Null below 10 such winners (the server's own threshold: hide the row), on every page after the first, and on a first page the server couldn't count in time (rare: hide the row). */
                            stats: {
                                /** @example 126 */
                                prizesWon: number;
                                /**
                                 * @description The sum of their `referencePriceSantim`; a null one is left out (still counted in `prizesWon`).
                                 * @example 410000000
                                 */
                                totalPrizeValueSantim: number;
                                /**
                                 * @description The mean `winnerSpentSantim` (entry included) over the same drops, rounded to the nearest santim, half up.
                                 * @example 4100
                                 */
                                averageSpentSantim: number;
                            } | null;
                            /** @description B37, the chips with their counts. Each counts the rows the list shows under it (AWARDED, FULFILLED and FORFEITED), ignoring `q` and the active chip; a kit counts under `kind: kit` only. Most first, ties in `ProductCategory`'s order then `kit`; chips with no winner are left out (`[]` with none). Labels are the app's copy (show an unknown category as OTHER's). On the first page; null on later pages and on a first page the server couldn't count in time (rare: show All only). Up to 10 s behind the items: keep showing the chip the URL names even when it isn't listed yet (its first winner's chip comes with the next count). */
                            filters: ({
                                category?: components["schemas"]["ProductCategory"];
                                /** @enum {string} */
                                kind?: "kit";
                                count: number;
                            } & (unknown | unknown))[] | null;
                        };
                    };
                };
                /** @description VALIDATION (a malformed cursor, or one from another `category` or `kind`, or from none; a `q` longer than 60 characters, empty after trimming, or with a control character; an unknown `category` or `kind`; both `category` and `kind`, named as `kind`. `errors[].loc` names the parameter) */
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
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/polls/current": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The current poll, "You pick the next prize" (B34a)
         * @description Public (an Authorization header is ignored, even one that doesn't verify; send this read without it). The poll that is open now, or `poll: null` (always a 200): a poll is current while staff have opened it and the server's clock is from its `opensAt` until before its `endsAt`, so it isn't shown before it opens and no longer shown from its end (no job: the server's clock decides). At most one poll is open at a time. Its options come in the poll's order with their votes and `percent`; the shares add to exactly 100 when there are votes (the largest remainder: ties to the larger count, then the earlier option), all 0 with none. Only totals: no answer says who voted for what. Without an Authorization header the answer is shared and may be up to 30 s old (see the `Cache-Control` rule: the totals, a poll's opening, its end and an admin's close; a copy may still show a poll for up to 30 s after its `endsAt` or a close: the vote decides by the server's clock). With an Authorization header the answer is the same, never shared. Per-process caps of reads in flight (the read the server can share, with no Authorization header and no query, has its own) and a time limit on the read: over either, 503 at once, nothing changed. No rate limit at the ingress (as `GET /drops`: the Home reads it on every open). No socket event: read it with the Home's lists. Vote with `POST /polls/{pollId}/votes` (B34b); your own choice is `Me.openPollChoice`, never here.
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
                /** @description The current poll, or null */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            poll: components["schemas"]["Poll"] | null;
                        };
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
    "/polls/{pollId}/votes": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                pollId: components["parameters"]["PollId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Vote in the current poll, once (B34b)
         * @description One vote per player per poll, never changed: pick one option of the poll `GET /polls/current` shows (its `Poll.id` in the path, a `PollOption.id` in the body). The order of the checks: the session (401, or 403 for a suspended or closed account), then the body and the Idempotency-Key header (422), then the consent (403), then the rate limit (429, the `/me/*` writes' bucket, one per user). Then, with the key held: a retry with the key of a 201 gets that stored 201 first (even after the poll's end); then, in this order, a poll that is unknown or that players never saw (not opened yet, set aside without being opened, or still open and before its `opensAt`) is 404; a poll staff closed, or one past its `endsAt` by the server's clock, is 410, whatever a shared copy of `GET /polls/current` still shows (the vote decides; it is final: a poll never reopens); an option that isn't one of this poll's is 422; a second vote in the poll with another key is 409 and your first choice stands. After the end a repeated vote is 410, not 409. **201** `{poll, choice}`: the poll as `GET /polls/current` shows it with your vote counted (write it over your copy: no need to read again; it is your own answer, never shared; a shared copy you read next may be up to 30 s older, its totals a vote or more behind), and your choice (write it into your `Me.openPollChoice`). **Private:** only you ever see your choice (this answer and your own `GET /me`); everyone sees the totals. A retry with the same Idempotency-Key returns the stored 201 (its totals as they were then); the same key with another option or on another poll is 422; an error is never stored, so a retry decides again. 503 + `Retry-After` when a request with this key is still in progress or the server is briefly busy (also a slow read of the totals after the vote): nothing changed, retry with the same key.
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    pollId: components["parameters"]["PollId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /**
                         * Format: uuid
                         * @description A `PollOption.id` of this poll
                         */
                        optionId: string;
                    };
                };
            };
            responses: {
                /** @description Your vote is in */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            poll: components["schemas"]["Poll"];
                            choice: components["schemas"]["PollChoice"];
                        };
                    };
                };
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["ConsentRequired"];
                /** @description NOT_FOUND: no such poll, or one players never saw (not opened yet, set aside without being opened, or still open and before its `opensAt`). Nothing was stored. */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description ALREADY_VOTED: you already voted in this poll (with another Idempotency-Key). Your first choice stands and nothing was stored: show it (`Me.openPollChoice`; read `GET /me` if your copy is null or for another poll). */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description POLL_CLOSED: the poll is over, closed by staff or past its `endsAt` by the server's clock, and final for this poll (it never reopens). Nothing was stored. Hide its section now, even while a shared copy of `GET /polls/current` still shows it (up to 30 s); the next poll comes with the Home's lists. */
                410: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (an option that isn't one of this poll's, a body that isn't exact, a `pollId` that isn't a UUID, or the Idempotency-Key rules) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                429: components["responses"]["RateLimited"];
                503: components["responses"]["KeyBusy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/share/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Any string; one that isn't a code is 404 (the server reads at most 12 characters as one) */
                code: string;
            };
            cookie?: never;
        };
        /**
         * The share page (B23e), opened as https://<links.shareHost>/d/<code>
         * @description Not for the app to call. A share link, `https://<GET /config links.shareHost>/d/<code>`, opens this page: the share host's ingress serves `/d/<code>` from here, drops a query string, and the API host doesn't route `/v1/share/`. Public: no session or cookie is read and an Authorization header is ignored; nothing about the sharer or the visitor is read or shown (O25). English (O8; the copy is a draft for the copy review). **A link-preview crawler**, known by its `User-Agent` (WhatsApp, Telegram, Facebook and Messenger, X, LinkedIn, Slack, Discord, Skype and Teams, Viber and the like), gets 200: an HTML page whose Open Graph and Twitter tags come from the drop's state, and a link to the app. The tags give the product's name and image (`imageMedium`, else `image`, https only), and then by status: while SCHEDULED, the start (Addis time) and the entry fee; while LIVE or PAUSED, "Live now" and the entry fee; once it has ended, "ended", never the winner; once CANCELLED (or POSTPONED), "cancelled" (or "postponed"). **Everyone else** gets 302 to `https://<links.webHost>/drop?code=<code>`, with the code in its canonical spelling, and no database read: the app shows a code nothing is published under as it shows a typed one. `code` is read as `GET /drops/by-code/{code}` reads it; anything else is 404 (HTML), also without a database read. The share host answers a path that isn't code-shaped (`/d/` then `DR-`, `DR` or nothing and 5 letters or digits) itself, as problem+json like the ingress's other own answers (404; 400 for a refused spelling, 403 for a method other than GET or HEAD). Through the share host, 200 and 302 are `Cache-Control: public, max-age=60` (the ingress's: each answer is the same for everyone of its kind) and anything else `no-store`. Every HTML answer (200, 302, 404) carries `Vary: User-Agent` and a `Content-Security-Policy` that allows nothing to load or run. HEAD answers as GET, without the body (`HEAD /share/{code}`). Crawler reads share a per-process cap: over it, 503 at once.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Any string; one that isn't a code is 404 (the server reads at most 12 characters as one) */
                    code: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The preview page (link-preview crawlers only) */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/html": string;
                    };
                };
                /** @description To the app's drop page (anyone but a link-preview crawler) */
                302: {
                    headers: {
                        /** @description `https://<links.webHost>/drop?code=<code>`, the code in its canonical spelling */
                        Location?: string;
                        [name: string]: unknown;
                    };
                    content: {
                        "text/html": string;
                    };
                };
                /** @description The API's: not a code; for a link-preview crawler, also no published drop has this code (a DRAFT looks the same). An HTML page that links to the app, never cached. (The share host's own 404, for a path that isn't code-shaped, is problem+json.) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/html": string;
                    };
                };
                429: components["responses"]["RateLimited"];
                503: components["responses"]["Busy"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        /**
         * The share page's answer without its body (some link unfurlers ask with HEAD first)
         * @description As `GET /share/{code}`, the same status and headers, with no body.
         */
        head: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Any string; one that isn't a code is 404 (the server reads at most 12 characters as one) */
                    code: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description As GET's 200 (a link-preview crawler) */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description As GET's 302 (anyone else) */
                302: {
                    headers: {
                        /** @description `https://<links.webHost>/drop?code=<code>`, the code in its canonical spelling */
                        Location?: string;
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description As GET's 404 */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                429: components["responses"]["RateLimited"];
                503: components["responses"]["Busy"];
            };
        };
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
                401: components["responses"]["Unauthenticated"];
                403: components["responses"]["ConsentRequired"];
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
                503: components["responses"]["KeyBusy"];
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
         *     - **A session is needed** (V2, B21a: no watching without paying): without one, or with an Authorization
         *       header that doesn't verify, 401. A drop you are registered in gives the room (snapshot, bids, `you`); a
         *       LIVE or PAUSED one you aren't in gives the lobby (its clock and counts only), a SCHEDULED one its
         *       lifecycle messages, and an ended one its snapshot (`ws-events.schema.json` has the rules).
         *     - The ticket is bound to your session: the connection gets your own `you` messages for drops you are
         *       registered in, and is closed (4401) when the session ends or the account stops being active. Consent
         *       isn't needed.
         *     - No Idempotency-Key: every call returns a new ticket. Rate limited per user.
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
                /** @description UNAUTHENTICATED: no session, or an Authorization header that doesn't verify (expired or revoked session). */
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
         *     `YYYY-MM-DDTHH:MM:SS.mmmZ`, hashes lowercase hex). The last row's `hash` is the drop's `finalHash`.
         *     **409 `INVALID_STATE` until the drop ends** (SCHEDULED, LIVE, PAUSED; B21b, ADR-019 §4), for everyone: the log
         *     is published once the drop ends, and its players read `GET /drops/{dropId}/bids` meanwhile. A drop that
         *     ended without starting (no genesis: cancelled before its start, or POSTPONED) gives the header alone.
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
                /** @description INVALID_STATE (the drop is SCHEDULED, LIVE or PAUSED; the log is published once it ends) */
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
                429: components["responses"]["RateLimited"];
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
                429: components["responses"]["RateLimited"];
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
         * @description Called by telebirr, not by clients: no session, consent or Idempotency-Key. An order is credited at most once, however often a message comes. **Verified** means: signed by telebirr, within the size limit (8 KiB by default; a larger body is never verified), for this merchant, and a payment or refund notify. Any other body that arrived counts as unverified: over the rate limit it is answered 429 and not stored, else its first KiB is stored, with its size and hash if it was within the size limit, and it is answered 400. (These rules are the API's: in production the ingress in front of it answers a body over 8 KiB with 413, and a sender that isn't telebirr's with 403, itself. The API's own 16 KiB body cap doesn't apply to this operation.) **Copies** (the same signed fields): a verified message is stored as received for its first 3 copies, and each of those is processed. So is a later copy while none has been processed. Once 3 copies are stored and one was processed (or, for one answered 400, flagged), later copies are answered again without being stored or processed. A copy that can be read when none of the stored ones could is stored once more and processed. **Only this spelling of the path** reaches the operation: any percent-encoding, another case, an empty segment or a trailing slash is 404 at the API (400 at the ingress for an encoded `/` or `//`), and nothing is stored. A body over 16 KiB on a path that differs only in case after `/v1/webhooks/` gets the API's 413 first (see Body size), and so does one sent with another method on this path. **A payment notify** decides only if its `notifyTime` is fresh (at most 24 hours old and 5 minutes ahead). One with an older, future-dated or unreadable `notifyTime` only makes the server ask telebirr if it names an order of ours that isn't PAID (an unknown order is flagged, below), and that answer decides: the notify's amount isn't judged. If the order is PAID, nothing is asked and the notify is compared with the payment (see below). One without a `notifyTime` field is malformed. **Flagged to finance and answered 200:** an unknown order; another amount, in a fresh notify or about a PAID order; a fresh notify that would make the order PAID with a trade number another PAID order has (not credited); a message that contradicts a PAID order; a payment that has to wait for room; a fresh notify timed after `payableUntil` that makes the order PAID (credited or waiting all the same). **Answered 400:** a verified message that is malformed is stored and flagged. A refund notify is never applied as a payment (DROP makes no refunds): it is stored and flagged, and if it names an order of ours that isn't credited yet, it holds that credit.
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
                /** @description RATE_LIMITED: too many unverified bodies (from this address, its network or overall). The body isn't stored. A verified message (as defined above) is never limited. After a body that didn't arrive whole, the server closes the connection. */
                429: {
                    headers: {
                        "Retry-After": components["headers"]["RetryAfter"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INTERNAL: briefly busy, also when this server has too many notifies in progress or can't reach its database for a moment. The message may have been stored, and applied in part or in full (credited or flagged): send it again. A repeat never credits twice. */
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
                401: components["responses"]["AdminUnauthenticated"];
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
         * @description Roles ADMIN, OPS. The drop starts as DRAFT; users see it only after publish. The server gives it its `code` at once (the 201 carries it; never changed). The product (`productId`) comes from DROP's catalogue (`POST /admin/products`, B29), with its `category` and image sizes. `GET /config` `defaultDrop` holds the default terms to start from. Every phase carries its `kind` (1–5 phases, the last FINAL or LAST), and resets go down to 10 s (B26a). There is no maximum length (no hard stop since B26a) and no funding gate (since 0.13.34, B25a): `maxDurationS` and `minRegistrations` are refused (422, 0.13.36: bodies are exact).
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
                401: components["responses"]["AdminUnauthenticated"];
                /** @description FORBIDDEN (the admin role may not create drops) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description LADDER_INVALID (with `reason`: the first fee-ladder or entry-fee guardrail broken, same order as `ladder_validation_cases.csv`) | VALIDATION (a phase, kind or schedule rule, an unknown product or one with no image, a malformed body (also `maxDurationS` or `minRegistrations`, refused since 0.13.36), or Idempotency-Key reuse; `errors[].loc` names the field) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["KeyBusy"];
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
         * @description publish (roles ADMIN, OPS): DRAFT → SCHEDULED, only while `startAt` is at least the server's start lead away (15 minutes by default and never less in production: players' notice of it; 30 minutes before 0.13.34, the funding gate's window, which B25a removed; since 0.13.40 a test environment may set it shorter, down to 1 minute) and the product has an image (else 409 INVALID_STATE); the guardrails are checked again in create's order: the ladder (422 LADDER_INVALID with `reason`), then the phase rules of `AdminDropCreate`, the stored kinds and the schedule (422 VALIDATION, `errors[].loc` from `drop`). So a DRAFT made before 0.13.36 with 6–8 phases answers `guardrail.phases_length`, and one with a reset above 3600 s `guardrail.reset_too_long` (create it again). The stored kinds are checked when the DRAFT has them (`guardrail.kinds_not_in_order`, `guardrail.last_kind_not_final`; `guardrail.kind_unknown` for a partial or unknown stored set, which only SQL can make); a DRAFT made before 0.13.36 has none and is named by its number of phases, as `Phase.kind` says. A published drop starts at its `startAt` whatever its registrations (no funding gate). Once published, a drop's product, entry fee, ladder and phases never change. publish ignores `approvalId`. To move a SCHEDULED drop's start, use `POST /admin/drops/{dropId}/postpone` (B25, 0.13.32). **pause, resume and cancel** (roles ADMIN, OPS) need two different admins. The first sends the command without `approvalId` → 202 with a PENDING `AdminApproval`; nothing changes yet, and the request expires at its `expiresAt`. Another admin sends the same command for the same drop with that `approvalId` → the command is applied (200 `AdminDropRow`). Approving your own request, or the cancel of a drop you created (scheduled; PRD §8), answers 409 NEEDS_APPROVAL. The admin who published it may approve its cancel, so two admins can always cancel a drop: its creator requests, the other approves. Each admin may have one pending request per command and drop (a second one answers 409 INVALID_STATE); other admins may make their own, so nobody can hold a command for everyone. Once one request is applied, the other requests for that command on the drop are set aside (SUPERSEDED): approving one answers 409 INVALID_STATE. pause: a LIVE drop before its deadline → PAUSED; bids answer NOT_LIVE, and the clock and the phases stop counting. resume: PAUSED → LIVE; the paused time is excluded from the phases, and the deadline becomes now + the longer of the time that was left at the pause and the current reset (uncapped: no hard stop since B26a). cancel: a SCHEDULED, PAUSED, or LIVE (before its deadline) drop → CANCELLED; every entry fee and bid fee paid in it is refunded at once. A LIVE drop whose deadline has passed is being closed: it can't be paused or cancelled (409 INVALID_STATE), and its last bidder wins. The requester's `reason` of a pause or a cancel is shown to users (WS `paused` / `cancelled`, `DropResult.cancelReason`); the approver's `reason` is their note in the audit log. Every `reason` goes into the hash-chained audit log, which can't be erased: it must not contain phone numbers, runs of 7 or more digits (whatever separates them, after Unicode NFKC), emails (also spelled "(at)"), links, control or format characters, or other personal data (422).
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
                401: components["responses"]["AdminUnauthenticated"];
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
                /** @description INVALID_STATE (the drop's status, its start time, its deadline or its product doesn't allow this command, e.g. not a DRAFT, the start is less than the server's start lead away (15 minutes by default, never less in production), the deadline has passed or the product has no image; or you already have a request for this command pending; or the approval has expired, was already used, or was set aside because another request for the command was applied; `detail` says why) | NEEDS_APPROVAL (another admin must approve it: you made this request, or you created the drop you are cancelling) | BALANCE_CAP (cancel only, rare: one participant's refund would take their balance over the 200000 hard ceiling. Nothing was cancelled or refunded, and the request stays PENDING until its `expiresAt`: approve it again with the same approvalId once that balance has room, or make a new request after it expired. No admin route or tool makes room yet (the user's own paid join or bid in another drop can): escalate to finance. Meanwhile a LIVE drop can be paused before its deadline and cancelled from PAUSED later; a SCHEDULED one can't be paused) */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description LADDER_INVALID (with `reason`) | VALIDATION (unknown action, a reason that is too short or holds personal data, a phase, kind or schedule rule, an `approvalId` that is malformed, unknown, or for another drop or command, or Idempotency-Key reuse) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["KeyBusy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/drops/{dropId}/postpone": {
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
         * Move a scheduled drop's start to a later date; entries carry over (O6). Needs a second admin.
         * @description Roles ADMIN, OPS, **two different admins** (the owner, 25 Nov 2026), as pause, resume and cancel: the first sends `{startAt, reason}` → 202 with a PENDING `AdminApproval` (nothing changes yet); another sends the same `startAt` with that `approvalId` → applied (200 `AdminDropRow`). Approving your own request → 409 NEEDS_APPROVAL; another `startAt` than the request's → 422. Any other admin may approve, the drop's creator included (the owner, 1 Dec 2026: cancel's creator rule doesn't apply). The request rules of `/{action}` apply (one pending postpone per admin and drop, expiry at `expiresAt`, SUPERSEDED once another one is applied). A SCHEDULED drop only, before its `startAt` (else 409 INVALID_STATE, also when the start time has passed and the engine hasn't started it yet), to any later `startAt`: **no cap** on how far ahead or how often (the owner, 1 Dec 2026). Admin create's schedule rules apply to the new start (→ 422 VALIDATION, `errors[].type` `guardrail.start_not_later` when it isn't later than the current start, also one in the past; `guardrail.start_too_soon` when it is less than the server's start lead away: 15 minutes by default and never less in production since 0.13.34; since 0.13.40 a test environment may set it shorter, down to 1 minute); the approval checks them again on the database clock with the server's start lead (the same setting; the request doesn't store one), so the request's start can have come too close by then: 422, and the request stays PENDING. Approving with another `startAt` than the request's → 422 VALIDATION, `errors[].type` `approval.start_at` at `body.startAt`. A request whose start comes within the start lead before anyone approves it can't be approved and holds your one pending postpone of the drop until its `expiresAt`: ask for a start well beyond the start lead plus the approval's time. A request alone holds nothing back, and nothing stops a drop that isn't postponed: it starts at its time whatever its registrations (no funding gate since 0.13.34). Times are kept to the millisecond. The drop stays SCHEDULED with the new `startAt`; `postponedFromStartAt` keeps the first start (set by the first postpone, never changed). Every registration and entry fee carries over: **nothing is refunded**, no money moves, and joining stays open (also once it is live, until 0:00). Every ACTIVE registrant gets DROP_POSTPONED in the inbox (`params.startAt` the new start, `previousStartAt` the one it replaced) and an SMS by their settings (`smsReminders`; push by `remindersEnabled` once there is push), written in the approval's transaction; the SMS isn't sent if, before it goes, the drop is postponed again (the later one's goes) or cancelled; the 15-minute reminder goes again for the new start (DROP_STARTING included; none for a new start less than 10 minutes away, which only a test environment's shorter start lead allows), and a reminder still unsent for the old start is dropped. The live socket sends `postponed` with the new start. The hash chain's genesis uses the start the drop actually starts at. `reason` goes into the hash-chained audit log (the same rules as the lifecycle commands' reason: no personal data, 422); neither admin's reason is shown to users (the postpone message says the new date). A retry with the same Idempotency-Key returns the stored response.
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
                        /**
                         * Format: date-time
                         * @description The new start: later than the current one and at least the server's start lead away (15 minutes by default and never less in production; a test environment may set it shorter, down to 1 minute), kept to the millisecond (2000–2099 UTC, as every date-time). The approver sends the request's start
                         */
                        startAt: string;
                        reason: string;
                        /**
                         * Format: uuid
                         * @description Another admin's pending postpone request for this drop, to approve and apply it. A UUID (else 422)
                         */
                        approvalId?: string;
                    };
                };
            };
            responses: {
                /** @description Postponed */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminDropRow"];
                    };
                };
                /** @description Requested, waiting for a second admin. A retry with the same Idempotency-Key returns this stored response. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminApproval"];
                    };
                };
                401: components["responses"]["AdminUnauthenticated"];
                /** @description FORBIDDEN (the admin role may not postpone) */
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
                /** @description INVALID_STATE (not SCHEDULED, its start time has passed or it has started, you already have a pending postpone for it, or the approval expired, was used or was set aside) | NEEDS_APPROVAL (another admin must approve it: you made this request) */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (a `startAt` that isn't later than the current one or breaks a schedule rule, also at the approval; another `startAt` than the request's, `approval.start_at`; a reason that is too short or holds personal data; an `approvalId` that is malformed, unknown, or for another drop or command; or the Idempotency-Key rules) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["KeyBusy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The catalogue's products (B29)
         * @description Roles ADMIN, OPS, FINANCE, COMPLIANCE. The 500 newest products, newest first, with how many drops use each.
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
                /** @description Products */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminProduct"][];
                    };
                };
                401: components["responses"]["AdminUnauthenticated"];
                /** @description FORBIDDEN (the admin role may not list products) */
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
         * Add a product to DROP's catalogue (B29)
         * @description Roles ADMIN, OPS; one admin; audited (`product.created`: the category, kind, condition, cost, reference price, stock, the number of images and the number of kit items; B36: the numbers of key facts, highlights, business ideas, valued kit items and small images; no text, not even the name). The product can then be used by `POST /admin/drops` (`productId`). Products are added, never changed or removed through the API (no rename: a drop's history names its product as it was made). Image URLs are https, plain ASCII with a host; where the deployment lists image hosts (`PRODUCT_IMAGE_HOSTS`, required in production) every image's host must be one of them, exactly (a URL with a port matches none; → 422, `errors[].type` `product.image_host`). Names, kit item names, spec keys and values and the two references fill one line (no line breaks). The texts users see (name, kit item names, specs, warranty, delivery terms, the reference source and the retailer reference) take no phone numbers, long digit runs, emails, links or control characters (→ 422); since 0.13.41 a link includes a bare domain (`shop.com`, `drop.et/x`), a `t.me` / `wa.me` / `telegram.me` handle and a `javascript:` text, and a text takes at most 2 combining marks in a row; a product's and a kit item's name needs a letter or a digit (never only blank-looking characters). A business kit (B33, 0.13.41) is `kind` KIT with 2–12 `items`; a PRODUCT takes none (→ 422, `errors[].loc` `[body, items]`). A kit drop is made and run as any drop (`POST /admin/drops` with the kit's `productId`): one winner gets the whole kit. **Prize content (B36, 0.13.45):** `description` (both kinds; up to 3 line breaks, `\n` only), `keyFacts` (both kinds), `highlights` (PRODUCT only), `businessIdeas` (KIT only), `imagesSmall`, and on each kit item `note`, `valueSantim` and `imageSmall`. Their texts follow the text rules above and fill one line (but the description's breaks); every image URL (`imagesSmall`, an item's `imageSmall`) follows the image rules and the host list; each of these texts needs a letter or a digit, like a name. A non-empty `imagesSmall` needs `imageSmall`, its first entry. Either every kit item has `valueSantim` or none does, and when all do their sum equals `referencePriceSantim` (→ 422 `[body, items]`). `specs` keys are kept in the order sent and served in it, a retry's answer included. A retry with the same Idempotency-Key returns the stored response.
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
                    "application/json": components["schemas"]["AdminProductCreate"];
                };
            };
            responses: {
                /** @description Created. A retry with the same Idempotency-Key returns this stored response. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminProduct"];
                    };
                };
                401: components["responses"]["AdminUnauthenticated"];
                /** @description FORBIDDEN (the admin role may not add products) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (a body that isn't exact or breaks `AdminProductCreate`, a text with personal data, an image host the deployment doesn't list, or the Idempotency-Key rules; `errors[].loc` names the field) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["KeyBusy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/polls": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The polls and their results (B34a)
         * @description Roles ADMIN, OPS. The 20 newest polls, newest first, each with its totals per option (`votes`, `percent`) and its status by the server's clock (an open poll past its `endsAt` reads CLOSED). Totals only: never who voted for what.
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
                /** @description Polls */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminPoll"][];
                    };
                };
                401: components["responses"]["AdminUnauthenticated"];
                /** @description FORBIDDEN (the admin role may not read polls) */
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
         * Make a poll (B34a), a DRAFT until it is opened
         * @description Roles ADMIN, OPS; one admin; audited (`poll.created`: the number of options, `opensAt` and `endsAt`; no text, not even the title or a label). 2–6 options with distinct labels (ignoring case, spacing and look-alike forms: compared after Unicode NFKC, case folding and runs of blanks as one), in the order users see them. The title and the labels follow a product name's rules (`POST /admin/products`: one line, no blanks at either end, a letter or a digit, no phone numbers, long digit runs, emails, links, contact handles or control characters) and are one language, like product names. `opensAt` comes before `endsAt`, at most 90 days before it, and `endsAt` is after the server's clock (→ 422, `errors[].loc` `[body, endsAt]`); times are kept to the millisecond. A poll is never changed: its title, options and times stay as made (a mistake: make a new poll, and close the DRAFT). A retry with the same Idempotency-Key returns the stored response.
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
                    "application/json": components["schemas"]["AdminPollCreate"];
                };
            };
            responses: {
                /** @description Created (DRAFT). A retry with the same Idempotency-Key returns this stored response. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminPoll"];
                    };
                };
                401: components["responses"]["AdminUnauthenticated"];
                /** @description FORBIDDEN (the admin role may not make polls) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (a body that isn't exact or breaks `AdminPollCreate`, a text with personal data, repeated labels, the times, or the Idempotency-Key rules; `errors[].loc` names the field) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["KeyBusy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/polls/{pollId}/open": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Open a DRAFT poll (B34a)
         * @description Roles ADMIN, OPS; one admin; audited (`poll.opened`). No body. A DRAFT whose `endsAt` is still ahead by the server's clock becomes OPEN (`openedAt` is the server's clock). It is shown and votable from its `opensAt` (open it ahead of time if you like) until its `endsAt`. Refused (409 `INVALID_STATE`, nothing changed) if it isn't a DRAFT, if its `endsAt` has passed, or while another poll is open: at most one at a time. An open poll past its `endsAt` doesn't count: this request closes it first (audited `poll.closed`, `ended` true). A retry with the same Idempotency-Key returns the stored response.
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    pollId: components["parameters"]["PollId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Opened. A retry with the same Idempotency-Key returns this stored response. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminPoll"];
                    };
                };
                401: components["responses"]["AdminUnauthenticated"];
                /** @description FORBIDDEN (the admin role may not open polls) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such poll) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INVALID_STATE (not a DRAFT, past its `endsAt`, or another poll is open) */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (the Idempotency-Key rules, or a `pollId` that isn't a UUID) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["KeyBusy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/polls/{pollId}/close": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Close a poll (B34a)
         * @description Roles ADMIN, OPS; one admin; audited (`poll.closed`: when, the total votes, the status it had). No body. An open poll closes now (early), or at its `endsAt` if that has passed (`closedAt` is the earlier of the server's clock and `endsAt`); a DRAFT is set aside (never shown). Votes are kept: the results stay readable in `GET /admin/polls`. A CLOSED poll → 409 `INVALID_STATE`. A shared copy of `GET /polls/current` may show the poll for up to 30 s more (the vote decides by the server's clock). A retry with the same Idempotency-Key returns the stored response.
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    pollId: components["parameters"]["PollId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Closed. A retry with the same Idempotency-Key returns this stored response. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AdminPoll"];
                    };
                };
                401: components["responses"]["AdminUnauthenticated"];
                /** @description FORBIDDEN (the admin role may not close polls) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such poll) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description INVALID_STATE (already closed; an open poll past its `endsAt`, which `GET /admin/polls` shows as CLOSED, still closes: 200) */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (the Idempotency-Key rules, or a `pollId` that isn't a UUID) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["KeyBusy"];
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
                401: components["responses"]["AdminUnauthenticated"];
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
                401: components["responses"]["AdminUnauthenticated"];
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
                503: components["responses"]["KeyBusy"];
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
         * @description Role OPS only. `status` says what happens; the other fields are required with it and refused without it: **DELIVERY_AGREED** with `agreedSlot`: from CALLING once this round has a REACHED attempt, or from DELIVERY_AGREED / OUT_FOR_DELIVERY (a new slot). **OUT_FOR_DELIVERY**: from DELIVERY_AGREED. **DELIVERED** with `proof` (`idChecked` must be true: the recipient's ID matched the claim's `recipientName`, the KYC name or the one typed at the claim): from OUT_FOR_DELIVERY; the award and the drop become FULFILLED. **FORFEITED** with `reason`: from any status that hasn't ended, UNCLAIMED included; the award and the drop become FORFEITED. Also after `claimDeadline`. Every change is audited (without the place or the phone). While the `PRIZE_FULFILLMENT_ENABLED` flag is OFF (the default), OUT_FOR_DELIVERY answers 409 FLAG_OFF: no real prize ships. Recording the delivery of a prize already OUT_FOR_DELIVERY is allowed with the flag OFF. A retry with the same Idempotency-Key returns the stored response, with the personal fields as they are now.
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
                             * @description The recipient's ID matched the claim's recipientName (the KYC name, or the one typed at the claim)
                             * @constant
                             */
                            idChecked: true;
                        };
                        /**
                         * Format: uri
                         * @description A second, publishable delivery photo (O24), separate from `proof.photoUrl` (the ID check's, never published). Optional, and only with `status: DELIVERED` (beside `proof`): it is set once, when the delivery is recorded; a later PATCH can't add or change it (DELIVERED is final: 409 INVALID_STATE). A plain path on DROP's media host (the deployment's `MEDIA_HOST`, its host and port exactly): segments of ASCII letters, digits and `_ ~ - .`, none empty or starting with a dot, no percent-encoding, user info, query or fragment. Never an ID-check photo: not this request's `proof.photoUrl` nor any claim's recorded one, however spelled (the host's case or `:443`, percent-encoding, the path's case, `..`, a query) → 422. Before it is public the server re-encodes it without its metadata (no EXIF or XMP, so no GPS position). Shown on `GET /winners` only while the winner consents (`PUT /awards/{dropId}/photo-consent`), from B23f; until then it is stored, not shown.
                         */
                        publicPhotoUrl?: string;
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
                401: components["responses"]["AdminUnauthenticated"];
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
                /** @description VALIDATION (dropId is not a UUID, a field missing for the status or sent with another one, `idChecked` false, a photo URL that isn't https, a `publicPhotoUrl` with another status than DELIVERED, off DROP's media host, not a plain path (see the field), or naming an ID-check photo (this request's proof or any claim's), a place with control or formatting characters, a reason that is too short or holds personal data, a missing or malformed Idempotency-Key, or the key was used for a different request) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["KeyBusy"];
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
                401: components["responses"]["AdminUnauthenticated"];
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
         * @description Roles ADMIN, OPS, FINANCE, COMPLIANCE. `text/csv; charset=utf-8`, RFC 4180, CRLF. One row per drop that ended in that Africa/Addis_Ababa month (closed, cancelled, or postponed by the old funding gate: none since 0.13.34), ordered by `endedAt` then `dropId`. The columns are the fields of `AdminDropReport`, in its `required` order, named as there; null is an empty cell and `fundingRatio` a decimal with 4 places. Each row's money covers the drop's own ledger entries whatever their dates, so the month's ledger totals (`/admin/reports/compliance`) differ from the sum of these rows by design.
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
                401: components["responses"]["AdminUnauthenticated"];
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
         *       when they ended: closed, cancelled or, for old drops only, postponed by the funding gate, counted under
         *       their status now).
         *     - `people`: `new_users`, `joined_users` (distinct users who joined a drop), `bidders` (distinct users with an
         *       accepted bid), `spenders` (distinct users whose net fees in the period are above 0) and
         *       `spenders_net_santim` (Σ of those spenders' net fees).
         *     - `ledger`: `<TYPE>.count` and `<TYPE>.santim` (signed sum) for every ledger type, entries created in the
         *       period; `fees.gross_santim` (entry + bid fee debits), `fees.refunded_santim` (reversals of fee debits
         *       created in the period, whatever the debit's date) and `fees.net_santim`.
         *     - `free_tokens`: `granted`, `used`, `expired`. Deprecated (0.13.0, paid bids only): the rows stay, always 0
         *       (0.13.2: no token is granted or used).
         *     - `responsible_play`: `daily_limit_refused_users` and `monthly_limit_refused_users` (distinct users with a bid
         *       refused by that limit), and `daily_limit_refused_users_bp` and `monthly_limit_refused_users_bp`, their
         *       share of the users who tried to bid (accepted or refused); `breaks_started.24h`, `.7d`, `.30d` and
         *       `self_exclusions_started` (6 months) (all 0 while safer play is off: nothing is refused or started);
         *       `top1pct.users` and `top1pct.share_bp`, `top5pct.users` and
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
                401: components["responses"]["AdminUnauthenticated"];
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
                401: components["responses"]["AdminUnauthenticated"];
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
    "/admin/users/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Find a user by phone number (support, demo credit)
         * @description Roles OPS, FINANCE. A read: no Idempotency-Key (nothing about the number is kept with a key). The number is in the body, never in the URL, and never logged; each search is audited with the admin, the `reason` and the matched `userId` (or none), without the number. Rate limited per admin (429). An Ethiopian mobile in any form `POST /auth/otp/request` takes. No match → 200 with `user: null`.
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
                        phone: string;
                        /** @description Why (a support case id, a demo account); audited, no personal data (→ 422) */
                        reason: string;
                    };
                };
            };
            responses: {
                /** @description The user, if any */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            user: {
                                /** Format: uuid */
                                userId: string;
                                handle: string;
                                /** @enum {string} */
                                status: "ACTIVE" | "SUSPENDED" | "CLOSED";
                                /** Format: date-time */
                                createdAt: string;
                                balanceSantim: number;
                            } | null;
                        };
                    };
                };
                401: components["responses"]["AdminUnauthenticated"];
                /** @description FORBIDDEN (the admin role may not search users) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (a body that isn't exact, PHONE_INVALID, or a reason with personal data) */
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
    "/admin/users/{userId}/test-credit": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: components["parameters"]["UserId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add demo money to a user's balance (not where test credit is refused)
         * @description Roles OPS, FINANCE; one admin; audited. A `TEST_CREDIT` ledger entry ("Demo money"). Refused where test credit isn't allowed (the database refuses it in production: 409 FLAG_OFF). Over the balance cap → 409 BALANCE_CAP, nothing credited: an account fresh from sign-up holds ETB 1,000 by default, the cap, until it spends. `reason` goes into the audit log: no personal data (422). A retry with the same Idempotency-Key returns the stored response.
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    userId: components["parameters"]["UserId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        amountSantim: number;
                        reason: string;
                    };
                };
            };
            responses: {
                /** @description Credited */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** Format: uuid */
                            entryId: string;
                            balanceAfterSantim: number;
                        };
                    };
                };
                401: components["responses"]["AdminUnauthenticated"];
                /** @description FORBIDDEN (the admin role may not credit) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such user) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description BALANCE_CAP (over the cap; nothing credited) | FLAG_OFF (test credit isn't allowed here) */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (a body that isn't exact, a reason with personal data, or the Idempotency-Key rules) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["KeyBusy"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/users/{userId}/sessions/revoke": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: components["parameters"]["UserId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * End every session of a user (support, a lost phone)
         * @description Roles SUPPORT, OPS; one admin; audited with its `reason` and how many sessions it revoked. Every refresh token and access token of the user's sessions stops working at once; their live sockets close with 4401 within about a minute (the socket's session check). A sign-in that completes while the revoke finishes, or after it, may keep its new session (revoke again). Idempotent: a user without sessions is 204 too, and a retry with the same Idempotency-Key returns the stored answer (the same key with another body or user is 422 `VALIDATION`).
         */
        post: {
            parameters: {
                query?: never;
                header: {
                    "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                };
                path: {
                    userId: components["parameters"]["UserId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description Audited; no personal data (→ 422) */
                        reason: string;
                    };
                };
            };
            responses: {
                /** @description Revoked */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["AdminUnauthenticated"];
                /** @description FORBIDDEN (the admin role may not revoke sessions) */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description NOT_FOUND (no such user) */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                /** @description VALIDATION (userId is not a UUID, a body that isn't exact, a reason under 5 or over 500 characters or holding personal data, or the Idempotency-Key rules) */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/problem+json": components["schemas"]["Problem"];
                    };
                };
                503: components["responses"]["KeyBusy"];
            };
        };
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
        ErrorCode: "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "RATE_LIMITED" | "FLAG_OFF" | "NOT_LIVE" | "TOO_LATE" | "NOT_REGISTERED" | "ALREADY_LEADING" | "NO_BIDS_LEFT" | "INSUFFICIENT_FUNDS" | "LIMIT_REACHED_DAILY" | "LIMIT_REACHED_MONTHLY" | "ON_BREAK" | "EXCLUDED" | "FEE_CHANGED" | "JOIN_CLOSED" | "ALREADY_JOINED" | "CANNOT_LEAVE_PAID" | "BALANCE_CAP" | "TOPUP_CLOSED_FINAL_PHASE" | "LADDER_INVALID" | "NEEDS_APPROVAL" | "CONSENT_REQUIRED" | "AGE_RESTRICTED" | "INVALID_STATE" | "INTERNAL" | "CHANNEL_UNAVAILABLE" | "OTP_LOCKED" | "INVALID_CODE" | "CODE_EXPIRED" | "SIGNUP_TOKEN_INVALID" | "HANDLE_TAKEN" | "HANDLE_INVALID" | "HANDLE_CHANGE_TOO_SOON" | "HANDLE_LOCKED_LIVE" | "ENTRY_FEE_ACK_REQUIRED" | "NAME_REQUIRED" | "NAME_LOCKED" | "ALREADY_VOTED" | "POLL_CLOSED";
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
            /** @description Only for INVALID_CODE */
            triesLeft?: number;
            /**
             * Format: date-time
             * @description Only for OTP_LOCKED
             */
            lockedUntil?: string;
            /**
             * Format: date-time
             * @description Only for HANDLE_CHANGE_TOO_SOON (always present with it): when the next rename is allowed
             */
            nextChangeAt?: string;
            /**
             * @description One field, its values documented per code (0.13.0). **LADDER_INVALID** (always present with it): NOT_WHOLE_ETB is checked first: a fee or entry fee that isn't a multiple of 100 santim. Then the first guardrail the ladder or entry fee breaks, in the order of golden/ladder_validation_cases.csv (whole ETB): LADDER_LENGTH, FEE_NOT_POSITIVE, FEE_ABOVE_50, NOT_NON_DECREASING / STEP_ABOVE_1_7X (pair by pair), ENTRY_OUT_OF_RANGE, TOTAL_ABOVE_200. **HANDLE_INVALID** (always present with it): TOO_SHORT, TOO_LONG, BAD_CHARACTERS, MIXED_SCRIPTS (Ethiopic and Latin letters in one name), NOT_ALLOWED (6 or more digits anywhere in the handle, or a blocked word). **VALIDATION** of a phone number: PHONE_INVALID. Any other code carries no `reason`.
             * @enum {string}
             */
            reason?: "LADDER_LENGTH" | "FEE_NOT_POSITIVE" | "FEE_ABOVE_50" | "NOT_NON_DECREASING" | "STEP_ABOVE_1_7X" | "ENTRY_OUT_OF_RANGE" | "TOTAL_ABOVE_200" | "NOT_WHOLE_ETB" | "TOO_SHORT" | "TOO_LONG" | "BAD_CHARACTERS" | "MIXED_SCRIPTS" | "NOT_ALLOWED" | "PHONE_INVALID";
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
            /**
             * @description en by default for a new account
             * @enum {string}
             */
            locale: "am" | "en" | "om";
            /** @description Opt-in; default false. On: others see the last 2 digits; off: "Verified · number hidden". */
            showMaskedPhone: boolean;
            remindersEnabled: boolean;
            /** @description SMS notices: the drop-start reminder (one per start, 15 minutes before a drop you joined; a postponed drop gets another for its new start), and the result and cancel notices that aren't about money or a win (a drop you lost; a drop that ended without a winner; a drop cancelled with nothing to refund, or an old one the funding gate postponed, none since 0.13.34), and an admin's postpone of a drop you joined (its new date; the entry carries over, B25). Money and win notices go by SMS whatever it says; new-drop alerts follow `newDropAlerts`. Set by sign-up's switch; since 0.13.29 on by default for an account made any other way (the telebirr login). An account made before 0.13.29 keeps its value. */
            smsReminders: boolean;
            newDropAlerts: boolean;
            /** @description The user closed Home's "Get started" checklist (`Me.onboarding.checklistHidden`). false for a new account. Changing it needs the current consent, like `locale`: it isn't an opt-out. */
            homeChecklistHidden: boolean;
        };
        PreferencesPatch: {
            /** @enum {string} */
            locale?: "am" | "en" | "om";
            showMaskedPhone?: boolean;
            remindersEnabled?: boolean;
            smsReminders?: boolean;
            newDropAlerts?: boolean;
            homeChecklistHidden?: boolean;
        };
        Limits: {
            dailyLimitSantim: number;
            monthlyLimitSantim: number;
            /** @description May be above dailyLimitSantim while safer play is off (counted, not limited, B20c) */
            todaySpentSantim: number;
            /** @description May be above monthlyLimitSantim while safer play is off (counted, not limited, B20c) */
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
            /** @description KYC name, private (only ever sent to its owner); null for an account made by phone */
            displayName: string | null;
            /** @example +251 9•• ••• •42 */
            phoneMasked: string;
            /**
             * @description Your own number: its first digit and its last 3 (O15), for your own screens only. Only `GET /me` sends it, to its owner; what others may see is the 2-digit `phoneMask`, and only if you turn `showMaskedPhone` on.
             * @example +251 9•• ••• 642
             */
            phoneMaskedOwn: string;
            /**
             * @description How the account was proved: `SMS` for an account made by phone (sign-up), the only kind in production in phase 1; `TELEBIRR_KYC` for one made by the telebirr login (`POST /auth/telebirr`, phase 2; in dev and test also the telebirr mock's and `make seed`'s accounts), which carries telebirr's KYC, however it signs in later (a code login keeps it `TELEBIRR_KYC`).
             * @enum {string}
             */
            verification: "SMS" | "TELEBIRR_KYC";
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
             * @description End of a break or of the 6-month self-exclusion (both from POST /me/break), while in the future. Join, bid and a new top-up answer 409 ON_BREAK until then, and a replayed top-up has no payment sheet; while safer play is off (`GET /config` `flags.saferPlay`), join and bid don't (B20c).
             */
            breakUntil: string | null;
            /**
             * Format: date-time
             * @description End of an exclusion set by DROP operations (never by POST /me/break), while in the future. Join, new top-up and bid answer 409 EXCLUDED until then, and a replayed top-up has no payment sheet.
             */
            excludedUntil: string | null;
            /**
             * @deprecated
             * @description Deprecated (0.13.0, paid bids only): always 0 (0.13.2)
             */
            freeTokens: number;
            /** @description Your own counts (the Me tab), read with the rest of this answer. Never another player's. */
            stats: {
                /** @description Drops you joined: each registration, a refunded one included (the drop was cancelled, or postponed by the old funding gate: none since 0.13.34). Leaving a drop before it starts removes it. */
                dropsJoined: number;
                /** @description Prizes you won, a forfeited one included (as `GET /winners` lists them) */
                wins: number;
                /** @description Of `wins`, those whose drop closed in this Addis Ababa calendar month (UTC+3), by the server's clock at this answer */
                monthWins: number;
            };
            /** @description Home's 2-step "Get started" (O42) */
            onboarding: {
                /** @description You joined a drop: `stats.dropsJoined` > 0 */
                dropJoined: boolean;
                /** @description = preferences.homeChecklistHidden */
                checklistHidden: boolean;
            };
            /** @description Your vote in the poll `GET /polls/current` shows now (B34b, 0.13.44): opened by staff, from its `opensAt` until before its `endsAt` by the server's clock. Null when you haven't voted in it, or when no poll is current (none open, or it ended or was closed). Only ever in your own `GET /me`. Draw the vote section from `GET /polls/current` and your choice from here: a shared copy of that read may show a poll up to 30 s after it ended while this is already null (a vote then answers 410). After a vote, write the vote answer's `choice` here: no need to read `GET /me` again. Show it only when its `pollId` is the shown `Poll.id`; otherwise (a copy from an earlier poll in the same session) treat it as not voted. */
            openPollChoice: components["schemas"]["PollChoice"] | null;
            /** @description One prize whose claim hasn't ended, or null when every one is DELIVERED or FORFEITED (or you have none). The oldest (by when you won it) of those waiting on you (UNCLAIMED: confirm your details; UNREACHABLE: we couldn't reach you, ask for a call back; both are forfeited at `claimDeadline`) comes first; with none waiting on you, the oldest of those waiting on DROP (DETAILS_CONFIRMED, CALLING, CALLBACK_REQUESTED, the delivery). One claim only: with several prizes, My drops' `claimStatus` shows each. Show it by `status`, as `GET /awards/{dropId}` does. An UNCLAIMED or UNREACHABLE one past its `claimDeadline` stays here, with that status, until the server forfeits it (a job that runs every minute). The claim's status only: the claim's own fields (name, contact phone, slot) are on `GET /awards/{dropId}`. */
            pendingClaim: {
                /** Format: uuid */
                dropId: string;
                /** @description As `DropSummary.code` */
                code: string;
                productName: string;
                /**
                 * @description The claim's `Claim.status` (not ended)
                 * @enum {string}
                 */
                status: "UNCLAIMED" | "DETAILS_CONFIRMED" | "CALLING" | "UNREACHABLE" | "CALLBACK_REQUESTED" | "DELIVERY_AGREED" | "OUT_FOR_DELIVERY";
                /** Format: date-time */
                claimDeadline: string;
            } | null;
            /** @description The account has acknowledged once that entry fees aren't refunded (B20b): a join that registered carried `{acknowledgeNonRefundable: true}`. Never false again once true. While false, show the tick before any join, a free entry's too. */
            entryFeeAcknowledged: boolean;
            /**
             * Format: date-time
             * @description When the 30-day rule next allows `PATCH /me/handle`: the last rename + 30 days while they run, else the time of this answer (never renamed, or the 30 days are over). Not in the future = allowed now. Only the 30-day rule: a rename is also refused while you're in a LIVE or PAUSED drop (409 `HANDLE_LOCKED_LIVE`).
             */
            handleChangeableAt: string;
            /** @description Your unread notices, as `GET /me/notifications`'s `unreadCount` */
            unreadNotifications: number;
        };
        /** @description A drop's phase as the server sends it (`DropDetail.phases`). Admin create takes `AdminPhase`. */
        Phase: {
            /** @description Seconds since start (pauses excluded) */
            fromS: number;
            /** @description The clock's reset in this phase: at least 10 s (B26a; 30 s before) */
            resetS: number;
            /**
             * @description The phase's name (B26b, 0.13.28): in this order, each at most once, the last phase FINAL or LAST, so 1–5 phases. Show it by `kind`, not by index (FINAL and LAST in red; LAST is "Last call": read its `resetS`, 10 s by default). The server's `kind` is the authority: never infer it from the index or the reset. A drop stored with its kinds is sent with them (every drop admin create makes from 0.13.36). A drop stored without them (made before 0.13.36) is named by its number of phases: 5 → WARMUP, HEATING, HOT, FINAL, LAST; 1–4 → the first ones of WARMUP, HEATING, HOT, then FINAL last (4 → WARMUP, HEATING, HOT, FINAL, the defaults before B26a; 1 → FINAL). **null** only on every phase of a drop of 6–8 phases made before 0.13.36 (admin create takes 1–5 since): a null `kind` has no phase word and no FINAL / LAST red (show a neutral phase, its number), never a name taken from the index. Never hashed: the genesis hash keeps `phases` as `[[fromS,resetS],…]`. The defaults (`GET /config` `defaultDrop`): Warm-up 5:00 from 0, Heating 3:00 from 20 min, Hot 1:00 from 35, Final 0:30 from 45, Last call 0:10 from 60.
             * @enum {string|null}
             */
            kind: "WARMUP" | "HEATING" | "HOT" | "FINAL" | "LAST" | null;
        };
        /** @description A phase in admin create's request (`AdminDropCreate.phases`; 0.13.36). The rules (guardrails, not this schema) are on `AdminDropCreate`. */
        AdminPhase: {
            /** @description Seconds since start (pauses excluded); 0 for the first phase, at most 10800 (3 h) */
            fromS: number;
            /** @description The clock's reset in this phase: 10 s to 3600 s (1 h), never longer than the phase before */
            resetS: number;
            /**
             * @description The phase's name (0.13.36): every phase takes one, in this order, each at most once, the last FINAL or LAST, so 1–5 phases. Stored with the phase and served as given (`Phase.kind`). Never hashed.
             * @enum {string}
             */
            kind: "WARMUP" | "HEATING" | "HOT" | "FINAL" | "LAST";
        };
        Product: {
            /** Format: uuid */
            id: string;
            name: string;
            kind: components["schemas"]["ProductKind"];
            /** @description A kit's items in the admin's order, 2–12 of them; empty for a PRODUCT (B33, 0.13.41). One language, like `name`. */
            items: components["schemas"]["KitItem"][];
            /**
             * Format: uri
             * @description The main image (= images[0])
             */
            image: string;
            images: string[];
            /**
             * Format: uri
             * @description The main image 160 px wide (WebP), for thumbnails and lists. Given by DROP's catalogue as an https URL; the server doesn't resize or check the size. Absent when the catalogue has none: show `image`.
             */
            imageSmall?: string;
            /**
             * Format: uri
             * @description The main image 720 px wide (WebP), for cards and the drop page. Given by DROP's catalogue as an https URL; the server doesn't resize or check the size. Absent when the catalogue has none: show `image`.
             */
            imageMedium?: string;
            /** @description Every photo 160 px wide (WebP), for the drop page's thumbnails (B36, 0.13.45). Empty, or exactly as long as `images` and in the same order, and then its first entry equals `imageSmall` (which is then sent). Empty → the thumbnails use `images` (or show only the first photo small). Always sent. */
            imagesSmall: string[];
            category: components["schemas"]["ProductCategory"];
            /** @description The specification table. Its keys come in the order the admin gave them (B36, 0.13.45; a product made before 0.13.45 keeps the order it had): show them in the order received. */
            specs?: {
                [key: string]: string;
            };
            /** @enum {string} */
            condition: "NEW" | "USED" | "REFURBISHED";
            warranty?: string | null;
            /** @description The retail price ("prize worth"); for a KIT, the whole kit's value (B33, 0.13.41) */
            referencePriceSantim: number | null;
            /** @example Avg of 3 Addis retailers, 12 Nov */
            referenceSource?: string | null;
            retailerReference?: string | null;
            deliveryTerms?: string;
            /** @description "About the prize", both kinds (B36, 0.13.45). Plain text, one language like `name`. Line breaks are allowed (`\n` only, at most 3), the only exception to the one-line rule. Show it as text, never as HTML or Markdown, and never make it a link. Always sent (null when the catalogue has none). */
            description: string | null;
            /** @description The drop page's key-fact tiles, both kinds, in the admin's order (B36, 0.13.45). Always sent. */
            keyFacts: components["schemas"]["KeyFact"][];
            /** @description PRODUCT only (a KIT's is always empty; B36, 0.13.45), in the admin's order. Always sent. */
            highlights: components["schemas"]["Highlight"][];
            /** @description KIT only, "Start your business" (a PRODUCT's is always empty; B36, 0.13.45), in the admin's order. One line each, plain text. Always sent. */
            businessIdeas: string[];
        };
        /** @description A key-fact tile (B36, 0.13.45), e.g. 55" over Screen. One line each, plain text. */
        KeyFact: {
            /** @example 55" */
            value: string;
            /** @example Screen */
            label: string;
        };
        /** @description A product highlight (B36, 0.13.45): a bold title and a line. One line each, plain text. */
        Highlight: {
            /** @example 4K picture */
            title: string;
            /** @example four times the detail of Full HD, with HDR for brighter colours. */
            line: string;
        };
        /**
         * @description The prize's picture and filter group (not its `kind`). OTHER for anything else (and every product made before 0.13.7). AIRTIME is kept for the parked starter drop's prize; no phase-1 product uses it. GAMING, BARBER, CAFE, JUICE and TAILORING (B33, 0.13.41) are for business kits (a game zone, a barber's, a coffee stand, a juice bar, a tailor's), though any product may use them. More values may come in a patch: show OTHER's picture for one you don't know.
         * @enum {string}
         */
        ProductCategory: "PHONE" | "TV" | "APPLIANCE" | "AIRTIME" | "OTHER" | "GAMING" | "BARBER" | "CAFE" | "JUICE" | "TAILORING";
        /**
         * @description What the prize is (B33, 0.13.41): PRODUCT, one item (every product made before 0.13.41), or KIT, a business kit of several items won whole by one winner, with the same rules, money and clock as any drop
         * @enum {string}
         */
        ProductKind: "PRODUCT" | "KIT";
        /** @description One line of a kit (B33, 0.13.41), e.g. 2 × "PS5 console" */
        KitItem: {
            qty: number;
            /** @description One line, one language, like a product name. Plain text: show it as text, never as HTML or Markdown, and never make it a link */
            name: string;
            /**
             * @description The row's second line (B36, 0.13.45), one line, a product name's text rules. Sent as null when absent.
             * @example Disc edition, 1 TB
             */
            note?: string | null;
            /**
             * @description The row's total value (2 × PS5 = ETB 136,000), not a unit price (B36, 0.13.45). Either every item of a kit has one or none does; when all do, their sum equals the product's `referencePriceSantim` (else a 422 at admin create, `errors[].loc` `[body, items]`), so "Total value" is that sum. Sent as null when absent.
             * @example 13600000
             */
            valueSantim?: number | null;
            /** @description The row's picture, 160 px (B36, 0.13.45), under the image rules and `PRODUCT_IMAGE_HOSTS` like every product image. Null → the kit's category picture. Sent as null when absent. */
            imageSmall?: components["schemas"]["ProductImageUrl"] | null;
        };
        /**
         * @description DRAFT appears only in /admin/* responses; user endpoints never return a DRAFT drop. A drop that ends goes straight to AWARDED (it had bids) or NO_WINNER, so CLOSED is reserved and not produced. **The V2 words:** SCHEDULED → upcoming (a postponed one is SCHEDULED with `postponedFromStartAt`: "Moved to …"); LIVE → live (LIVE past `deadlineAt` = "result coming" until `closed`); PAUSED → paused; AWARDED, FULFILLED, FORFEITED → settled; NO_WINNER → nobody bid (entries aren't refunded); CANCELLED → cancelled (everything refunded). **An admin's postpone (B25, 0.13.32) keeps the drop SCHEDULED.** POSTPONED is no longer produced (0.13.34, B25a: the funding gate is gone, a drop starts at its time whatever its registrations). It stays in the enum for old drops the gate stopped: final, it found too few registrations and refunded every entry fee.
         * @enum {string}
         */
        DropStatus: "DRAFT" | "SCHEDULED" | "POSTPONED" | "LIVE" | "PAUSED" | "CLOSED" | "AWARDED" | "NO_WINNER" | "FULFILLED" | "FORFEITED" | "CANCELLED";
        DropSummary: {
            /** Format: uuid */
            id: string;
            /**
             * @description The drop's code (`DR-` and 5 Crockford base32 characters), unique and never changed, given when the drop is made: `GET /drops/by-code/{code}` reads it back, and every link uses it
             * @example DR-7K2Q9
             */
            code: string;
            status: components["schemas"]["DropStatus"];
            /**
             * Format: date-time
             * @description The start (after a postpone, the new one)
             */
            startAt: string;
            /**
             * Format: date-time
             * @description The first start of a drop an admin postponed (`POST /admin/drops/{dropId}/postpone`), kept through later postpones; null unless moved (always sent since 0.13.32). Show "Moved to …" with `startAt`.
             */
            postponedFromStartAt: string | null;
            /**
             * Format: date-time
             * @description Joining opens here; before it the drop is visible but join answers 409 JOIN_CLOSED
             */
            registrationOpensAt: string;
            /** @description Joining is open now: SCHEDULED from `registrationOpensAt`, or LIVE before `deadlineAt` (the join itself decides on the server's clock) */
            joinOpen: boolean;
            /** Format: date-time */
            deadlineAt?: string | null;
            product: {
                name: string;
                /** Format: uri */
                image: string;
                /**
                 * Format: uri
                 * @description As `Product.imageSmall` (160 px)
                 */
                imageSmall?: string;
                /**
                 * Format: uri
                 * @description As `Product.imageMedium` (720 px)
                 */
                imageMedium?: string;
                category: components["schemas"]["ProductCategory"];
                kind: components["schemas"]["ProductKind"];
                /** @description As `Product.items` (a kit card lists them; empty for a PRODUCT) */
                items: components["schemas"]["KitItem"][];
                /** @description As `Product.referencePriceSantim` */
                referencePriceSantim: number | null;
            };
            entryFeeSantim: number;
            registeredCount: number;
            /** @description The most one player can spend in this drop: its entry fee + every fee on its ladder (B33, 0.13.41; also on `DropDetail`). The server caps every player there (no bid past the ladder's end). Gross: a refund doesn't lower it, and a player's own daily or monthly limit may stop them sooner. Admin sets each drop's terms, so show this drop's figure on its card; a line about every drop reads `GET /config` `defaultDrop.maxSpendSantim`. */
            maxSpendSantim: number;
            bidCount?: number;
            winnerHandle?: string | null;
            /** @description Only when the request carried a valid bearer token (a private, uncached answer). Clients that want the shared answer send no token and take "joined" from `GET /me/drops` (B31, 0.13.35). */
            isRegistered?: boolean;
        };
        DropDetail: components["schemas"]["DropSummary"] & {
            product: components["schemas"]["Product"];
            ladderSantim: number[];
            phases: components["schemas"]["Phase"][];
            /**
             * @deprecated
             * @description Deprecated (0.13.0): drops have no hard stop (B26a): every drop still ends (the clock runs out in its last phase, whose reset is short, 10 s by default, and each player has at most `maxBids` bids: a bound in bids, not time, which each late joiner raises). Always null (0.13.36).
             */
            maxDurationS: number | null;
            /** @description entry + sum(ladder), as `DropSummary.maxSpendSantim` */
            maxSpendSantim: number;
            /**
             * @description The drop's registrations whose join time falls in the last 60 minutes by the server's clock (B36, 0.13.45; ACTIVE ones, as `registeredCount` counts them, read with it in one go, so it is never more than `registeredCount`). On the shared, token-less answer, so a few seconds stale. While `display.launchMode` is on, hide it when `registeredCount` is below `minPlayersToShow` (the drop's size decides, not this number). No joiner's name, initials or avatar is sent with it. Always sent (0 for a DRAFT on the admin answers, and on a replay of a create answered before 0.13.45).
             * @example 318
             */
            joinedLastHour: number;
            /**
             * Format: date-time
             * @description The start time. Joining no longer closes here (B20a): a LIVE drop takes joins until its `deadlineAt` (`joinOpen`), so this is only when the drop starts.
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
            /** @description The ladder's length (NO_BIDS_LEFT once bidsUsed reaches it) */
            maxBids: number;
            /** @description Your own accepted bids in this drop, oldest first (by `seq`): their receipts (quote a `bidId` in `POST /support/cases` `bidIds`). Read with the rest of this state, so it holds `bidsUsed` items. Empty when you aren't registered (also after a cancel refunded your registration: the answer is "not registered", with zero counts) and before your first bid. Never anyone else's bids. The live room's `you` carries no receipts. */
            bids: components["schemas"]["MyBidReceipt"][];
            /** @description entry fee + bid fees paid from the balance */
            spentSantim: number;
            nextBidNumber: number | null;
            nextFeeSantim: number | null;
            /** @description LIVE or PAUSED: you made the last bid. AWARDED, FULFILLED, FORFEITED: you won. Always false on a CANCELLED drop (nobody wins it). */
            isLeader: boolean;
        };
        BidRequest: {
            /** @description Must equal the bid number the UI showed; else FEE_CHANGED */
            expectedBidNumber: number;
            /**
             * @deprecated
             * @description Deprecated since 0.13.0, ignored since 0.13.2 (paid bids only): every bid is paid from the balance. Send false or leave it out; if sent, it must be a boolean.
             */
            useFreeToken?: boolean;
        };
        BidAccepted: {
            /**
             * Format: uuid
             * @description The bid receipt id (quote it in support cases)
             */
            bidId: string;
            seq: number;
            bidNumber: number;
            /** @description The ladder fee of this bid number, paid from the balance */
            feeSantim: number;
            /**
             * @description Always BALANCE (paid bids only, 0.13.2). FREE_TOKEN is deprecated (0.13.0) and never sent for a bid decided from 0.13.2 (a replay of an older one returns its stored body: test data only); it stays in the enum until a later major version, for clients' generated types.
             * @enum {string}
             */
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
            /** @description The balance after the fee */
            balanceAfterSantim: number;
        };
        PublicBid: {
            seq: number;
            /** @description The handle as it was hashed with the bid */
            handle: string;
            bidNumber: number;
            /** Format: date-time */
            acceptedAt: string;
            /**
             * @description (0.13.47) The clock right after this bid, in whole seconds rounded up: ceil((the deadline after the bid − `acceptedAt`) / 1000), as the bid's own transaction set it. It is the phase's reset (`Phase.resetS`) whenever the reset set the deadline, which is almost every bid. A bid never shortens the clock: when the deadline in force was later than `acceptedAt` + the reset (a bid soon after a step down to a shorter reset, or soon after a resume that left more time), the bid didn't move it, and `resetS` is the clock as it stood, rounded up. Not hashed: `log.csv` and the chain don't carry it. Null only for a row whose deadline isn't after its time, which the bid path never writes.
             * @example 10
             */
            resetS: number | null;
            /**
             * @description (0.13.47) The time left on the deadline in force when the bid was accepted, in ms: that deadline − `acceptedAt`. The deadline in force is the one a resume set, when the drop was paused and resumed since the previous bid; else the previous bid's deadline; for the first bid, the drop's first deadline (its actual start + the first phase's reset). A pause uses none of it. The clock right after the bid is max(`clockLeftMs`, `resetS` × 1000) to the second. Not hashed. Null where the server's records can't give it exactly, never a guess: every bid of a drop paused and resumed before 29 Nov 2026 (its resume records don't say which bid came before them), the first bid of a drop that wasn't started by the engine (test and dev data: `make seed`, `make seed-drop`) unless a resume came before it, and a broken record.
             * @example 3412
             */
            clockLeftMs: number | null;
            /** @description The genesis hash for seq 1 */
            prevHash: string;
            hash: string;
            /** @description Only if the bidder opted in (their current choice) */
            phoneMask: string | null;
        };
        DropResult: {
            /** Format: uuid */
            dropId: string;
            /**
             * @description The drop's code, as `DropSummary.code`
             * @example DR-7K2Q9
             */
            code: string;
            /**
             * @description POSTPONED only for an old drop the funding gate stopped (none since 0.13.34, B25a; a drop an admin postponed stays SCHEDULED and has no result yet)
             * @enum {string}
             */
            status: "AWARDED" | "NO_WINNER" | "FULFILLED" | "FORFEITED" | "CANCELLED" | "POSTPONED";
            /** @description The handle hashed with the winning bid; null without a winner */
            winnerHandle: string | null;
            /**
             * Format: date-time
             * @description When the drop ended: `closedAt` for a drop that closed (AWARDED, NO_WINNER, FULFILLED, FORFEITED), the time of the cancel for a drop cancelled after its start; null for a drop that never started (POSTPONED, or cancelled before its start). Its Africa/Addis_Ababa day is the daily root (`GET /public/hash/daily/{date}`) that holds `finalHash`, and it equals that root's `drops[].endedAt` for this drop.
             */
            endedAt: string | null;
            /** @description The last bid, which won; null without a winner. There is no end reason: a drop ends when its clock runs out, or by an admin's cancel (status CANCELLED, `cancelReason`) */
            winningBid: {
                /** @description The drop's last bid: `totalBids` */
                seq: number;
                /** @description The handle hashed with the bid, as `DropResult.winnerHandle` and the bid log (a later rename doesn't change it; `DropSummary.winnerHandle` shows the current handle since 0.13.8) */
                handle: string;
                /**
                 * Format: date-time
                 * @description Server (database) time the bid was decided
                 */
                acceptedAt: string;
            } | null;
            /** @description Distinct bidders (accounts with at least one accepted bid in this drop); 0 without bids */
            bidderCount: number;
            /** @description The winner's bids in this drop (null without a winner) */
            winnerBidsUsed: number | null;
            /** @description The winner's entry fee + bid fees paid from the balance, as their own `mine.spentSantim`: before any refund (a later dispute refund isn't subtracted). Null without a winner */
            winnerSpentSantim: number | null;
            /** @description Only if the winner opted in (`showMaskedPhone`), their current choice (an opt-out hides it at once: an answer that shows it is never shared, B31); null otherwise and without a winner */
            winnerPhoneMask: string | null;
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
            /** @description For the caller, on a CANCELLED or POSTPONED drop: what came back to their DROP balance (entry fee and bid fees); 0 with a session but no registration. Null otherwise and without a session. */
            refundedSantim: number | null;
            /** @description The caller's registration in this drop; null without a session or a registration */
            mine: {
                /** @description True for the winning bidder of an AWARDED, FULFILLED or FORFEITED drop (check `status`: a FORFEITED prize wasn't claimed in time) */
                won: boolean;
                bidsUsed: number;
                /** @description Entry fee + bid fees paid from the balance (the formula of `MyDropState.spentSantim`), gross: before any refund. A cancelled drop still shows it here (`refundedSantim` says what came back), where `GET /drops/{dropId}/me` answers "not registered" with zero counts */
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
            /**
             * @deprecated
             * @description Deprecated (0.13.0, paid bids only): always 0 (0.13.2)
             */
            freeTokens: number;
            /** @description May be above dailyLimitSantim while safer play is off (counted, not limited, B20c) */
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
            /** @description Localised plain-language label, e.g. "Bid #3 · Galaxy A17" (the fallback for a client that doesn't read `group` and `reference`) */
            label: string;
            /**
             * Format: uuid
             * @description The drop of a BID_DEBIT, ENTRY_FEE_DEBIT, DROP_CANCEL_REFUND or ENTRY_FEE_REFUND, and of the debit a DISPUTE_REFUND gives back; null for every other type
             */
            dropId: string | null;
            /**
             * @description For the history's tabs: TOPUP_CREDIT and TEST_CREDIT ("Demo money") are TOPUP, ENTRY_FEE_DEBIT is ENTRY, BID_DEBIT is BID, ENTRY_FEE_REFUND, DROP_CANCEL_REFUND and DISPUTE_REFUND are REFUND, ADMIN_ADJUSTMENT is OTHER
             * @enum {string}
             */
            group: "TOPUP" | "ENTRY" | "BID" | "REFUND" | "OTHER";
            /**
             * @description A reference to quote, in upper case: a bid `DRP-<the drop code's 5 characters>-B<bid number, 2 digits>`, an entry fee `DRP-<5 characters>-E`; a refund the reference of what it refunds (a cancelled drop gives one DROP_CANCEL_REFUND per bid, each with its own bid's reference). A top-up `TB-`, demo money `DEMO-` and an adjustment `ADJ-` end with the last 6 hex characters of what they refer to (the top-up order, the demo credit, the approval), e.g. `TB-9A27F1`. Not unique across users
             * @example DRP-7K2Q9-B04
             */
            reference: string;
            /** @description `DropSummary.code` of the entry's drop (`dropId`); null when `dropId` is */
            dropCode: string | null;
            /** @description The product of the entry's drop; null when `dropId` is */
            productName: string | null;
            /** @description The bid's number (1–10) of a BID_DEBIT, a DROP_CANCEL_REFUND, and a DISPUTE_REFUND that gives a bid back; null otherwise */
            bidNumber: number | null;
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
        /** @description The winner's prize claim. Status → screen: UNCLAIMED → E1 (confirm the details); DETAILS_CONFIRMED and CALLBACK_REQUESTED → E2 ("we'll call you"); CALLING, DELIVERY_AGREED, OUT_FOR_DELIVERY and DELIVERED → E3 (status, with `agreedSlot` and `deliveredAt`); UNREACHABLE → G7 ("we couldn't reach you", with "call me again"); FORFEITED → the prize was forfeited (the claim period ended, or the call desk ended it). An unclaimed prize is re-dropped as a new drop. */
        Claim: {
            /** Format: uuid */
            dropId: string;
            /** @enum {string} */
            status: "UNCLAIMED" | "DETAILS_CONFIRMED" | "CALLING" | "UNREACHABLE" | "CALLBACK_REQUESTED" | "DELIVERY_AGREED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "FORFEITED";
            /** @description Checked against an ID at handover. For an account with a telebirr KYC name: that name, read-only (while UNCLAIMED, the account's current one). For an account made by phone, which has none: null while UNCLAIMED, then the name typed at the claim, changeable while `nameEditable`; a typed name is deleted with `contactPhone` (null then too). */
            recipientName: string | null;
            /** @description The claim may still change `recipientName`: the name is typed (an account without a KYC name, also while UNCLAIMED) and `detailsEditable` (so not from DELIVERY_AGREED on, nor from `claimDeadline`). Always false for a KYC name */
            nameEditable: boolean;
            /** @description `POST …/claim` may still be called (the contact phone, a typed name): UNCLAIMED, DETAILS_CONFIRMED, CALLING, CALLBACK_REQUESTED or UNREACHABLE, before `claimDeadline`. As of when the response was made */
            detailsEditable: boolean;
            /**
             * Format: date-time
             * @description When the details were first confirmed (the first `POST …/claim`); null while UNCLAIMED and for an award forfeited unclaimed
             */
            confirmedAt: string | null;
            /** @description The winner lets `GET /winners` show the delivery photo (`PUT /awards/{dropId}/photo-consent`); false until they say so. The photo is shown from B23f, only while true, and never for a forfeited win. A replay of any claim route's Idempotency-Key reads it as it is now */
            showDeliveryPhoto: boolean;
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
        /** @description Checked in this order, the first failure wins: the ladder, the phases, their kinds, the product, the schedule. Ladder and entry fee: checked by the guardrails, not by this schema (→ 422 LADDER_INVALID with `reason`): 1–10 fees, each a whole ETB amount of ETB 1–50, never decreasing, each step at most 1.7× the previous, entry fee ETB 0–50, entry + ladder at most ETB 200. Phases (→ 422 VALIDATION, `errors[].loc` names the phase's field, `phases` itself for `guardrail.phases_length`; the first rule broken in this order): 1–5 phases (`guardrail.phases_length`); the first at fromS 0 (`guardrail.first_phase_not_at_0`); then phase by phase, in list order: resetS at least 10 (`guardrail.reset_too_short`, `guardrail.reset_below_30s` before 0.13.36) and at most 3600, an hour (`guardrail.reset_too_long`); from the second phase on, fromS strictly increasing (`guardrail.phases_not_increasing`), resetS never longer than the phase before (`guardrail.reset_increases`), fromS at most 10800, three hours (`guardrail.phase_too_late`). Kinds (→ 422 VALIDATION at `phases[i].kind`): every phase has one; WARMUP, HEATING, HOT, FINAL, LAST in this order, each at most once (`guardrail.kinds_not_in_order`), the last FINAL or LAST (`guardrail.last_kind_not_final`); a missing or unknown kind is a schema error (422 VALIDATION). The kinds are stored with the phases. There is no `maxDurationS` (no hard stop since B26a) and no `minRegistrations` (no funding gate since 0.13.34): both are refused (0.13.36: bodies are exact). Schedule (→ 422 VALIDATION): startAt at least the server's start lead in the future (15 minutes by default and never less in production: players get notice of it; 30 before 0.13.34, the gate's window; since 0.13.40 a test environment may set it shorter, down to 1 minute. The 15-minute reminder and DROP_STARTING go once, as their window opens 15 minutes before the start, to who has joined by then: a drop published less than 15 minutes ahead reminds nobody who joins after its publish, and one published less than 10 minutes ahead reminds nobody) and registrationOpensAt before startAt (the T−30 rule for registration went with the gate); both between 2000 and 2099 UTC. Their `errors[].type`: `guardrail.start_not_in_future`, `guardrail.start_too_soon`, `guardrail.registration_not_before_start` (`guardrail.registration_after_funding_gate` is no longer produced). publish checks the ladder, the phases, the stored kinds and the schedule again. Times are stored to the millisecond. The product must exist and have at least one image (`guardrail.product_unknown`, `guardrail.product_no_image`). */
        AdminDropCreate: {
            /** Format: uuid */
            productId: string;
            /** Format: date-time */
            startAt: string;
            /** Format: date-time */
            registrationOpensAt: string;
            ladderSantim: number[];
            entryFeeSantim: number;
            /** @description 1–5 phases (a guardrail; the schema's cap only keeps a request small) */
            phases: components["schemas"]["AdminPhase"][];
        };
        /** @description A catalogue product (B29). Texts have no leading or trailing blanks. `specs` is a flat map of strings (at most 30 entries). Money is integer santim. The first image is the product's main image (`Product.image`); `imageSmall` / `imageMedium` are its 160 px and 720 px WebP sizes, given as URLs (the server doesn't resize or check them). A business kit (B33, 0.13.41): `kind` KIT with 2–12 `items`, and `referencePriceSantim` the whole kit's value; a PRODUCT (the default) takes no `items`. The prize content (B36, 0.13.45): `imagesSmall`, `description`, `keyFacts`, `highlights` (PRODUCT only), `businessIdeas` (KIT only), and each kit item's `note`, `valueSantim` and `imageSmall`; every one optional, empty by default. */
        AdminProductCreate: {
            /**
             * @description One line with a letter or a digit; the text rules are `POST /admin/products`'s (0.13.41: links include bare domains)
             * @example Galaxy A17 128 GB
             */
            name: string;
            /** @default PRODUCT */
            kind: components["schemas"]["ProductKind"];
            /**
             * @description A KIT's items, 2–12, in the order users see them (each name follows `name`'s rules: one line, no blanks at either end, a letter or a digit, no phone numbers, long digit runs, emails, links, contact handles or control characters: see `POST /admin/products`); none for a PRODUCT (→ 422 either way, `errors[].loc` `[body, items]`). Names may repeat.
             * @default []
             */
            items: components["schemas"]["KitItem"][];
            /** @default {} */
            specs: {
                [key: string]: string;
            };
            /** @enum {string} */
            condition: "NEW" | "USED" | "REFURBISHED";
            category: components["schemas"]["ProductCategory"];
            /** @description What DROP pays for the product (admin only; `AdminDropRow.productCostSantim`) */
            costSantim: number;
            /**
             * @description The retail price users see (`Product.referencePriceSantim`)
             * @default null
             */
            referencePriceSantim: number | null;
            /** @default null */
            referenceSource: string | null;
            /** @default null */
            retailerReference: string | null;
            images: components["schemas"]["ProductImageUrl"][];
            /** @default null */
            imageSmall: components["schemas"]["ProductImageUrl"] | null;
            /** @default null */
            imageMedium: components["schemas"]["ProductImageUrl"] | null;
            /** @default null */
            warranty: string | null;
            /** @default null */
            deliveryTerms: string | null;
            /** @default 1 */
            stock: number;
            /**
             * @description B36 (0.13.45): every photo 160 px wide (WebP), in `images`' order: none, or exactly as many as `images`, and then `imageSmall` is given and the first equals it (→ 422 `[body, imagesSmall]` otherwise)
             * @default []
             */
            imagesSmall: components["schemas"]["ProductImageUrl"][];
            /**
             * @description B36 (0.13.45): "About the prize", both kinds; the text rules, with up to 3 line breaks (`\n` only)
             * @default null
             */
            description: string | null;
            /**
             * @description B36 (0.13.45), both kinds; each text one line under the text rules
             * @default []
             */
            keyFacts: components["schemas"]["KeyFact"][];
            /**
             * @description B36 (0.13.45), PRODUCT only (→ 422 `[body, highlights]` on a KIT); each text one line
             * @default []
             */
            highlights: components["schemas"]["Highlight"][];
            /**
             * @description B36 (0.13.45), KIT only (→ 422 `[body, businessIdeas]` on a PRODUCT); each one line
             * @default []
             */
            businessIdeas: string[];
        };
        /**
         * Format: uri
         * @description An https URL of plain ASCII with a host and a path (no quotes, brackets, spaces or other characters that would need escaping). Where the deployment lists image hosts, the host must be one of them, exactly (a URL with a port matches none).
         */
        ProductImageUrl: string;
        /** @description A catalogue product as admins see it (B29). Every member is sent; null where the catalogue has none. `specs` in the admin's order (B36, 0.13.45). */
        AdminProduct: {
            /** Format: uuid */
            id: string;
            name: string;
            specs: {
                [key: string]: string;
            };
            /** @enum {string} */
            condition: "NEW" | "USED" | "REFURBISHED";
            category: components["schemas"]["ProductCategory"];
            kind: components["schemas"]["ProductKind"];
            /** @description As `Product.items` (B33, 0.13.41) */
            items: components["schemas"]["KitItem"][];
            costSantim: number;
            referencePriceSantim: number | null;
            referenceSource: string | null;
            retailerReference: string | null;
            /** @description Empty only for a product made before B29 without one (a drop can't use it) */
            images: string[];
            /** Format: uri */
            imageSmall: string | null;
            /** Format: uri */
            imageMedium: string | null;
            warranty: string | null;
            deliveryTerms: string | null;
            stock: number;
            /** Format: date-time */
            createdAt: string;
            /** @description How many drops use it, DRAFTs included */
            dropCount: number;
            /** @description As `Product.imagesSmall` (B36) */
            imagesSmall: string[];
            /** @description As `Product.description` (B36) */
            description: string | null;
            /** @description As `Product.keyFacts` (B36) */
            keyFacts: components["schemas"]["KeyFact"][];
            /** @description As `Product.highlights` (B36) */
            highlights: components["schemas"]["Highlight"][];
            /** @description As `Product.businessIdeas` (B36) */
            businessIdeas: string[];
        };
        AdminDropRow: {
            /** Format: uuid */
            id: string;
            status: components["schemas"]["DropStatus"];
            productName: string;
            /** Format: date-time */
            startAt: string;
            registeredCount: number;
            /**
             * Format: date-time
             * @description The first start of a drop an admin postponed, kept through later postpones (null unless moved)
             */
            postponedFromStartAt: string | null;
            bidCount: number;
            /** @description Entry fees + bid fees paid from the balance, of ACTIVE registrations (free-token bids move no money and aren't counted). Gross of dispute refunds (no route books one yet; `AdminDropReport` is net); refunded registrations (cancelled, or an old drop the funding gate postponed) are not counted. */
            feesCollectedSantim: number;
            productCostSantim: number;
            /** @description feesCollectedSantim / productCostSantim, rounded half-up to 4 places; omitted when the cost is 0 */
            fundingRatio?: number;
            /** @description pause, resume, cancel and postpone requests for this drop that wait for a second admin (expired ones are left out), oldest first; a postpone request carries its `startAt` */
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
             * @description When it closed (`closedAt`), was cancelled or (an old drop) was postponed by the funding gate; null while it runs
             */
            endedAt: string | null;
            /** @description Every registration, refunded ones included */
            registrations: number;
            activeRegistrations: number;
            refundedRegistrations: number;
            /** @description Distinct users with at least one bid */
            activeBidders: number;
            bids: number;
            balanceBids: number;
            /**
             * @deprecated
             * @description Free tokens used. Deprecated (0.13.0, paid bids only): always 0 (0.13.2). A drop with token bids from before 0.13.2 (test data only) counts them in `bids`, not in `balanceBids`
             */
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
            /**
             * @deprecated
             * @description What the token bids would have cost (not money). Deprecated (0.13.0): always 0 (0.13.2)
             */
            tokenFaceValueSantim: number;
            productCostSantim: number;
            /** @description The product cost for AWARDED and FULFILLED, else 0 */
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
        /** @description A pause, resume, cancel or postpone request and its approval. Another admin approves it by sending the same command with `approvalId`. `requestedBy` and `approvedBy` are admin ids (the admin token's `sub`). 202 responses and `AdminDropRow.pendingApprovals` carry PENDING requests. */
        AdminApproval: {
            /** Format: uuid */
            approvalId: string;
            /** Format: uuid */
            dropId: string;
            /** @enum {string} */
            action: "pause" | "resume" | "cancel" | "postpone";
            /**
             * Format: date-time
             * @description postpone only (absent for the other commands): the requested new start, the one the approval applies
             */
            startAt?: string;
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
            /** @description The account's KYC name, or the name its winner typed at the claim (an account made by phone). An open claim always has one */
            recipientName: string | null;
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
        /** @description `GET /config` (A1). No personal data, no copy: the app has its strings. */
        Config: {
            /** @description What the app shows. A write a flag refuses answers 409 FLAG_OFF whatever this says. */
            flags: {
                /** @description The phone login (`/auth/otp/*` and `POST /auth/signup`) is served: `OTP_LOGIN_ENABLED`, and outside dev and test builds only with a real SMS provider (0.13.4). False: offer no phone sign-in (those routes answer 404) */
                otpLogin: boolean;
                /** @description true only where the real telebirr is wired (production, phase 2; staging on telebirr's testbed). Where `TELEBIRR_MODE` is mock it is false, and only dev and test builds serve the mock's sign-in (`POST /auth/telebirr` on the telebirr mock, 0.13.3). Elsewhere the way in is the phone login where `otpLogin` is true; a staging build on the mock without a real SMS provider has no sign-in */
                telebirrLogin: boolean;
                /** @description TOPUP_ENABLED (false in phase 1) */
                topup: boolean;
                /** @description PAID_BIDDING_ENABLED */
                paidBidding: boolean;
                /** @description false in phase 1: no limits, breaks, self-exclusion or reality check (their screens are hidden). While false, `PUT /me/limits` and `POST /me/break` answer 409 FLAG_OFF, and joins and bids never answer ON_BREAK or LIMIT_REACHED_* (a new top-up still answers ON_BREAK for a break taken before) */
                saferPlay: boolean;
            };
            money: {
                /** @description The balance is demo money (phase 1): label it so, never as ETB to withdraw */
                demo: boolean;
            };
            consent: {
                /** @description What `POST /auth/signup` and `POST /me/consent` expect */
                currentVersion: string;
                termsUrl: components["schemas"]["LocaleUrls"];
                privacyUrl: components["schemas"]["LocaleUrls"];
            };
            phone: {
                /** @constant */
                countryCode: "+251";
                /** @constant */
                nationalLength: 9;
                /**
                 * @example [
                 *       "9",
                 *       "7"
                 *     ]
                 */
                leadingDigits: string[];
            };
            otp: {
                /** @constant */
                codeLength: 6;
                /** @example 300 */
                ttlS: number;
                /** @example 60 */
                resendAfterS: number;
                /**
                 * @description Wrong codes before the number is locked
                 * @example 3
                 */
                maxTries: number;
                /** @example 600 */
                lockoutS: number;
                /** @description Voice codes offered (false in phase 1) */
                voice: boolean;
            };
            /** @description The handle rule (sign-up, `GET /handles/check` and the rename, `PATCH /me/handle`, enforce it): 3–16 characters, Latin (A–Z, a–z) or Ethiopic letters, one script per name, digits and `_`, starting with a letter, at most 5 digits in all (0.13.4: a phone number split by `_` was let through by "no run of 6"). The server also refuses a handle taken ignoring case or on its blocked list */
            handle: components["schemas"]["TextRule"];
            /** @description The claim's recipient name (`POST /awards/{dropId}/claim` enforces it for an account without a KYC name): 3–60 characters, Latin or Ethiopic letters, spaces and . ' -, starting with a letter */
            claimName: components["schemas"]["TextRule"];
            bid: {
                /**
                 * @description A bid is decided within this many ms of the server taking it up, or answered 503 with nothing stored (0.13.20)
                 * @example 3000
                 */
                decisionCeilingMs: number;
            };
            live: {
                /**
                 * @description Ping the live socket at most this often
                 * @example 2000
                 */
                minPingIntervalMs: number;
            };
            support: {
                /** @description The DROP support line */
                phone: string;
                /** @description The number the call desk calls from */
                callsFrom: string;
                /** Format: uri */
                chatUrl: string | null;
            };
            links: {
                /**
                 * @description The app's host (links: `https://<webHost>/drop?code=`)
                 * @example app.drop.et
                 */
                webHost: string;
                /**
                 * @description The share page's host: a drop's share link is `https://<shareHost>/d/<code>` (`GET /share/{code}`, B23e)
                 * @example s.drop.et
                 */
                shareHost: string;
            };
            /** @description The default terms admin create starts from (a real drop's own terms always win). No hard stop. Five phases (B26a): WARMUP 5:00 from 0, HEATING 3:00 from 20 min, HOT 1:00 from 35, FINAL 0:30 from 45 and "Last call" LAST 0:10 from 60 min */
            defaultDrop: {
                entryFeeSantim: number;
                ladderSantim: number[];
                phases: {
                    fromS: number;
                    resetS: number;
                    /** @enum {string} */
                    kind: "WARMUP" | "HEATING" | "HOT" | "FINAL" | "LAST";
                }[];
                maxSpendSantim: number;
            };
            /** @description How the app shows player counts (B33, 0.13.41). Server settings set per deployment (`LAUNCH_MODE`, `MIN_PLAYERS_TO_SHOW`), shown after the processes restart; no admin switch yet. Counts aren't private: every answer still carries every count, and the app decides what to show. */
            display: {
                /** @description While true (DROP is new), hide a player count below `minPlayersToShow` (a drop's `registeredCount`, a winner's `registeredCount`, the live room's counts; a drop's `joinedLastHour` (B36) hides with its `registeredCount`). False by default */
                launchMode: boolean;
                /** @description The smallest player count shown while `launchMode` is true; 50 by default */
                minPlayersToShow: number;
            };
            /** @description A cached app build below this reloads (the safety valve for breaking changes) */
            minAppBuild: number;
        };
        LocaleUrls: {
            /** Format: uri */
            am: string;
            /** Format: uri */
            en: string;
        };
        /** @description A text field's rule (lengths in characters; `pattern` a Unicode regular expression, `u` flag) */
        TextRule: {
            minLength: number;
            maxLength: number;
            pattern: string;
        };
        /** @description `POST /auth/otp/verify`, tagged by `result` */
        OtpVerifyResult: {
            /** @constant */
            result: "SIGNED_IN";
            session: components["schemas"]["Session"];
        } | {
            /** @constant */
            result: "PROFILE_REQUIRED";
            /** @description For `POST /auth/signup` (single use, bound to the number) */
            signupToken: string;
            /** Format: date-time */
            signupExpiresAt: string;
        };
        /** @description One of your accepted bids, as its `BidAccepted` said (the same values; built since 0.13.31, B23b): as charged. Refunds of it (a cancel's, a dispute's) are in `GET /wallet/ledger`, under the bid's `reference` */
        MyBidReceipt: {
            /**
             * Format: uuid
             * @description As `BidAccepted.bidId`: the receipt id
             */
            bidId: string;
            seq: number;
            bidNumber: number;
            /** @description The ladder fee of this bid number, as `BidAccepted.feeSantim`. Debited from the balance only when `paidWith` is BALANCE (a FREE_TOKEN bid, test data from before 0.13.2, moved no money) */
            feeSantim: number;
            /**
             * @description FREE_TOKEN only for bids made before 0.13.2 (test data)
             * @enum {string}
             */
            paidWith: "BALANCE" | "FREE_TOKEN";
            /**
             * Format: date-time
             * @description As `BidAccepted.acceptedAt`
             */
            acceptedAt: string;
        };
        /** @description One of your drops (`GET /me/drops`). Its figures are your registration's as they stand, also after a cancel (or the old funding gate's postpone, none since 0.13.34) refunded it (`outcome.refundedSantim` says what came back), where `GET /drops/{dropId}/me` answers as not registered. */
        MyDropRow: {
            /** Format: uuid */
            dropId: string;
            /** @description As `DropSummary.code` */
            code: string;
            status: components["schemas"]["DropStatus"];
            /**
             * Format: date-time
             * @description The first start of a drop an admin postponed, as `DropSummary.postponedFromStartAt` (null unless moved)
             */
            postponedFromStartAt: string | null;
            /**
             * Format: date-time
             * @description The start (after a postpone, the new one)
             */
            startAt: string;
            /**
             * Format: date-time
             * @description As `DropSummary.deadlineAt`
             */
            deadlineAt: string | null;
            product: {
                name: string;
                /**
                 * Format: uri
                 * @description The main photo, as `DropSummary.product.image` (request 021)
                 */
                image: string;
                /**
                 * Format: uri
                 * @description As `Product.imageSmall` (160 px); null without one: use `image`
                 */
                imageSmall: string | null;
                category: components["schemas"]["ProductCategory"];
                /** @description As `Product.referencePriceSantim` */
                referencePriceSantim: number | null;
            };
            mine: {
                bidsUsed: number;
                /** @description The ladder's length, as `MyDropState.maxBids` */
                maxBids: number;
                /** @description Entry fee + bid fees paid from the balance, as `DropResult.mine.spentSantim`: gross, also after a refund */
                spentSantim: number;
                /** @description The drop's entry + sum(ladder), as `DropSummary.maxSpendSantim` ("Spent ETB 28 of 168") */
                maxSpendSantim: number;
                /** @description As `MyDropState.isLeader`: never on a CANCELLED drop */
                isLeader: boolean;
                /** @description The fee of your next bid while the drop is in the `active` tab; null once your bids are used up, on a finished drop, and on a refunded registration. Still set on a LIVE drop past its `deadlineAt`: no bid is taken then (show "result coming", not "bid back") */
                nextFeeSantim: number | null;
            };
            /** @description The last bidder's handle while LIVE or PAUSED, the winner's on AWARDED, FULFILLED and FORFEITED; null before the first bid, and on NO_WINNER, CANCELLED and POSTPONED. A handle only, as `DropSummary.winnerHandle` */
            leaderHandle: string | null;
            /** @description Null while the drop is in the `active` tab */
            outcome: {
                /** @description You won it (AWARDED, FULFILLED, FORFEITED) */
                won: boolean;
                /** @description What came back to your balance when the drop was cancelled, or postponed by the old funding gate (none since 0.13.34, B25a; an admin's postpone refunds nothing): the entry fee and the bid fees paid from the balance, the same figure as `DropResult.refundedSantim` and the DROP_CANCELLED notice's `params.amountSantim`; 0 otherwise */
                refundedSantim: number;
                /**
                 * @description The prize claim's `Claim.status` when you won (UNCLAIMED until you confirm the details), else null
                 * @enum {string|null}
                 */
                claimStatus: "UNCLAIMED" | "DETAILS_CONFIRMED" | "CALLING" | "UNREACHABLE" | "CALLBACK_REQUESTED" | "DELIVERY_AGREED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "FORFEITED" | null;
            } | null;
        };
        Notification: {
            /** Format: uuid */
            id: string;
            /**
             * @description OUTBID: someone bid after you led a running drop; one per drop, updated in place (unread again), not written for a drop the worker finds no longer running, nor while you are on a break or excluded. PRIZE_WAITING: you won (to the winner, when the drop is awarded). DROP_STARTING: the drop starts soon, at `params.startAt` (write the time from it): once per start, to each player registered when the drop's reminder goes out, between 15 and 10 minutes before the start and never later (a postponed drop gets another one for its new start), whatever `smsReminders` and `remindersEnabled` say; none to a player who joins after that, nor to one on a break or excluded. WINNER_ANNOUNCED: the drop was won by someone else (to the drop's other players only); none for a drop that ended without a winner. DROP_CANCELLED: to each player of a cancelled drop, with what came back to the balance. DROP_POSTPONED: an admin moved the drop's start; `params.startAt` is the new start and `params.previousStartAt` the one it replaced; to each player registered then, one per postpone; the entry carries over and isn't refunded. CLAIM_UPDATE: your prize claim's status changed, to `params.status` (the claim's `Claim.status`, never UNCLAIMED: the award itself is PRIZE_WAITING); one per change, whoever made it (you, the call desk, an admin, the 14-day forfeit); none when the status stays the same (a new name; a new number before we stopped reaching you; a new slot while a delivery is agreed; a call that changes nothing); the same status can come again (a claim can go back to one it had). DEMO_CREDIT: demo money was added, `params.amountSantim`, at sign-up or by an admin (`POST /admin/users/{userId}/test-credit`); only where demo money is allowed (dev, test and staging). TOPUP_RECEIVED comes with phase 2. The app writes the text from `type` and `params`.
             * @enum {string}
             */
            type: "OUTBID" | "PRIZE_WAITING" | "DROP_STARTING" | "WINNER_ANNOUNCED" | "DROP_CANCELLED" | "DROP_POSTPONED" | "CLAIM_UPDATE" | "DEMO_CREDIT";
            /**
             * Format: date-time
             * @description For OUTBID: the last update
             */
            createdAt: string;
            /** Format: date-time */
            readAt: string | null;
            /**
             * Format: uuid
             * @description Null only for DEMO_CREDIT
             */
            dropId: string | null;
            /** @description Null only for DEMO_CREDIT */
            dropCode: string | null;
            /** @description Null only for DEMO_CREDIT */
            productName: string | null;
            /** @description The type's values (only those it uses) */
            params: {
                /** @description OUTBID: who bid (the handle hashed with that bid, as the bid log shows it); WINNER_ANNOUNCED: the winner (`DropResult.winnerHandle`). A later rename doesn't change it */
                handle?: string;
                /** @description DROP_CANCELLED: what came back to your balance, your `DropResult.refundedSantim` (0 when nothing was paid: a free entry with no bids); DEMO_CREDIT: how much */
                amountSantim?: number;
                /**
                 * Format: date-time
                 * @description DROP_STARTING: the drop's start; DROP_POSTPONED: the new start
                 */
                startAt?: string;
                /**
                 * Format: date-time
                 * @description DROP_POSTPONED: the start it replaced
                 */
                previousStartAt?: string;
                /** @description OUTBID: your next bid's fee when it was written; null with no bids left */
                nextFeeSantim?: number | null;
                /** @description CLAIM_UPDATE: the claim's `Claim.status` */
                status?: string;
            };
        };
        /** @description A drop won, as its result reads it (`GET /drops/{dropId}/result`: the same `code`, `winnerHandle`, `winnerBidsUsed`, `winnerSpentSantim`, `winnerPhoneMask` and `closedAt`). `imageSmall` and `imageMedium` are sent as null when the catalogue has none, where `Product` and `DropSummary.product` leave them out. */
        Winner: {
            /** Format: uuid */
            dropId: string;
            code: string;
            productName: string;
            /**
             * Format: uri
             * @description The product's main image
             */
            image: string;
            /**
             * Format: uri
             * @description Null without one: use image
             */
            imageSmall: string | null;
            /**
             * Format: uri
             * @description Null without one: use image
             */
            imageMedium: string | null;
            /** @description The prize's worth, as `Product.referencePriceSantim` (a kit's whole value) */
            referencePriceSantim: number | null;
            category: components["schemas"]["ProductCategory"];
            /** @description A business kit's win says so (B33, 0.13.41); its items are on the drop (`GET /drops/{dropId}`) */
            kind: components["schemas"]["ProductKind"];
            /** @description The drop's players: its ACTIVE registrations, as `DropSummary.registeredCount` counts them (B33, 0.13.41; the receipt's "980 players") */
            registeredCount: number;
            /** @description The entry fee the winner paid, which is the drop's entry fee (B33, 0.13.41). With the bid fees the winner paid from the balance it makes `winnerSpentSantim`: the receipt's "ETB 10 entry + 5 bids" reads this and `winnerBidsUsed` */
            entryFeeSantim: number;
            /** @description The handle hashed with the winning bid, as `DropResult.winnerHandle` (a later rename doesn't change it; `DropSummary.winnerHandle` shows the current handle) */
            winnerHandle: string;
            /** @description Only if the winner opted in, their current choice (an opt-out hides it at once: a page that shows it is never shared, B31) */
            winnerPhoneMask: string | null;
            /** @description The winner's bids in this drop */
            winnerBidsUsed: number;
            /** @description The winner's entry fee + bid fees paid from the balance, as `DropResult.winnerSpentSantim`: before any refund (a later dispute refund isn't subtracted) */
            winnerSpentSantim: number;
            /**
             * Format: date-time
             * @description When the clock ran out, as `DropResult.closedAt`
             */
            closedAt: string;
            /**
             * Format: uri
             * @description The publishable delivery photo, only while the winner consents (never for a forfeited win). Until B23f it is always null (the consent is recorded since 0.13.30; the photo isn't published yet)
             */
            deliveryPhotoUrl: string | null;
            /**
             * @description DELIVERED once the prize was handed over to the winner (the drop is FULFILLED), else null: not delivered yet, and always for a forfeited win (request 022, the owner's call: no "booked" state is published, and never an address, a date or a phone)
             * @enum {string|null}
             */
            deliveryStatus: "DELIVERED" | null;
        };
        /** @description The current poll as everyone sees it (B34a, 0.13.43; `GET /polls/current`). Totals only: never who voted for what. `title` and the labels are one language (English by default), like product names. */
        Poll: {
            /** Format: uuid */
            id: string;
            title: string;
            /**
             * Format: date-time
             * @description Voting ends at this time by the server's clock (show the day it ends)
             */
            endsAt: string;
            totalVotes: number;
            /** @description In the poll's order (show them in this order) */
            options: components["schemas"]["PollOption"][];
        };
        /** @description Your own vote (B34b, 0.13.44): the option you picked in a poll. Only ever sent to you (the vote's 201 and your own `GET /me`, `Me.openPollChoice`); no other answer says who voted for what. */
        PollChoice: {
            /** Format: uuid */
            pollId: string;
            /**
             * Format: uuid
             * @description A `PollOption.id` of that poll
             */
            optionId: string;
        };
        PollOption: {
            /** Format: uuid */
            id: string;
            label: string;
            votes: number;
            /** @description This option's share of `totalVotes` in whole percent: the options add to exactly 100 when there are votes (the largest remainder; ties to the larger count, then the earlier option), all 0 with none */
            percent: number;
        };
        /** @description A poll (B34a). The text rules are `POST /admin/polls`' (a product name's): they are in its description, not this schema. */
        AdminPollCreate: {
            /** @example December's prize */
            title: string;
            /**
             * Format: date-time
             * @description Shown and votable from this time, once opened (it may be in the past)
             */
            opensAt: string;
            /**
             * Format: date-time
             * @description Voting ends at this time; after the server's clock, after `opensAt` and at most 90 days after it
             */
            endsAt: string;
            /** @description In the order users see them; distinct labels (ignoring case, spacing and look-alike forms: compared after Unicode NFKC, case folding and runs of blanks as one) */
            options: {
                /** @example Galaxy A17 128 GB */
                label: string;
            }[];
        };
        /** @description A poll as admins see it (B34a): the public `Poll`'s members, its status by the server's clock and its times. Totals only. */
        AdminPoll: {
            /** Format: uuid */
            id: string;
            title: string;
            /**
             * @description DRAFT until opened; OPEN once opened (shown from `opensAt`); CLOSED once closed, or from `endsAt` on by the server's clock
             * @enum {string}
             */
            status: "DRAFT" | "OPEN" | "CLOSED";
            /** Format: date-time */
            opensAt: string;
            /** Format: date-time */
            endsAt: string;
            /**
             * Format: date-time
             * @description When it was opened (null for a DRAFT, and for a DRAFT that was closed)
             */
            openedAt: string | null;
            /**
             * Format: date-time
             * @description When it closed (the earlier of the close and `endsAt`); `endsAt` for an open poll past its end; null before
             */
            closedAt: string | null;
            /** Format: date-time */
            createdAt: string;
            totalVotes: number;
            options: components["schemas"]["PollOption"][];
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
        /** @description UNAUTHENTICATED: no access token, or one that is invalid, expired or revoked. The session is checked first, so nothing was done or stored: refresh the session once (one refresh at a time) and send the request again as it was, with the same Idempotency-Key and body. If the refresh answers 401, sign in again. */
        Unauthenticated: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "type": "https://drop.et/problems/unauthenticated",
                 *       "title": "Unauthenticated",
                 *       "status": 401,
                 *       "code": "UNAUTHENTICATED"
                 *     }
                 */
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description UNAUTHENTICATED: no admin token, or one that is invalid or expired (admin tokens come from the admin identity proxy; a user token never passes). Nothing was done. */
        AdminUnauthenticated: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "type": "https://drop.et/problems/unauthenticated",
                 *       "title": "Unauthenticated",
                 *       "status": 401,
                 *       "code": "UNAUTHENTICATED"
                 *     }
                 */
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description CONSENT_REQUIRED: the user hasn't accepted the current rules. Compare `Me.currentConsentVersion` (`GET /config` `consent.currentVersion`) with the version of the rules text the app ships: equal, show the rules screen, `POST /me/consent` with it and send the request again; different, reload the app (see the consent gate). | FORBIDDEN: the account is suspended or closed. Both are checked before anything is done. */
        ConsentRequired: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "type": "https://drop.et/problems/consent-required",
                 *       "title": "Consent required",
                 *       "status": 403,
                 *       "code": "CONSENT_REQUIRED"
                 *     }
                 */
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description FORBIDDEN (the account is suspended or closed). Nothing was done. */
        Forbidden: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "type": "https://drop.et/problems/forbidden",
                 *       "title": "Forbidden",
                 *       "status": 403,
                 *       "code": "FORBIDDEN"
                 *     }
                 */
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description RATE_LIMITED: too many requests for this user, session, drop or client IP (from the API), or for this client address (from the ingress). Nothing was changed or stored; retry the same request after `Retry-After` (with the same Idempotency-Key where the route takes one). */
        RateLimited: {
            headers: {
                "Retry-After": components["headers"]["RetryAfter"];
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description INTERNAL: the server is briefly busy (e.g. a lock wait timed out, or the database couldn't be reached for a moment). Nothing was changed; retry after `Retry-After` (with the same Idempotency-Key where the route takes one). */
        Busy: {
            headers: {
                "Retry-After": components["headers"]["RetryAfter"];
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description INTERNAL: the server is briefly busy (e.g. a lock wait timed out, or the database couldn't be reached for a moment), or a request with this Idempotency-Key is still in progress (answered at once, without waiting for it; 0.13.22). Nothing was changed or stored by this request, and it doesn't mean the one in progress failed: keep the key, and retry after `Retry-After` with it. You get the stored response of the request that held the key, or a fresh evaluation (if it failed, or the server was only busy). */
        KeyBusy: {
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
        UserId: string;
        DropId: string;
        PollId: string;
        /** @description An Africa/Addis_Ababa month, `YYYY-MM` */
        ReportMonth: string;
        IdempotencyKey: string;
        /** @description A random (version 4, RFC 4122) UUID only (0.13.3): on these routes the key is half a credential */
        IdempotencyKeyV4: string;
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

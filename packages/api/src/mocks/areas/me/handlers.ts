import type { HttpHandler } from "msw";
import type { components } from "../../../schema";
import { problemResponse, serve } from "../../respond";
import { badAmount, type HandlerKit } from "../kit";
import { DAY } from "../sample";
import { consentRequiredOf } from "./fixtures";
import { handleReason, heldByAnother } from "../auth/store";
import { unreadCount } from "../notifications/store";
import { openPollChoiceOf } from "../polls/store";
import { hideChecklist, myDropsPage, otherHandles, pendingClaimOf, renameLocked } from "./store";
import type { OPERATIONS } from "./operations";

type S = components["schemas"];

const BREAKS = { "24h": DAY, "7d": 7 * DAY, "30d": 30 * DAY } as const;

const PREFERENCE_FIELDS = [
  "locale",
  "showMaskedPhone",
  "remindersEnabled",
  "smsReminders",
  "newDropAlerts",
  "homeChecklistHidden",
] as const;
/** The switches a user may turn off without the current rules (0.13.26: withdrawing is never consent-gated). */
const OPT_OUTS = ["showMaskedPhone", "smsReminders", "remindersEnabled", "newDropAlerts"] as const;
const LOCALES = ["am", "en", "om"];

/** `PreferencesPatch` as the contract has it: at least one field, only its fields, each of its type; else a 422. */
function invalidPreferences(body: unknown): Response | null {
  const fields = body !== null && typeof body === "object" ? Object.entries(body) : null;
  const wrong =
    fields === null ||
    fields.length === 0 ||
    fields.some(([field, value]) =>
      field === "locale"
        ? !LOCALES.includes(value as string)
        : !(PREFERENCE_FIELDS as readonly string[]).includes(field) || typeof value !== "boolean",
    );
  return wrong
    ? problemResponse(422, "VALIDATION", {
        detail: "Send one or more preferences, each of its type, and nothing else.",
      })
    : null;
}

/** A patch that only turns opt-outs off (each `false`, nothing else): taken without the current consent. */
const optOutOnly = (body: Record<string, unknown>) =>
  Object.entries(body).every(
    ([field, value]) => (OPT_OUTS as readonly string[]).includes(field) && value === false,
  );

/** `PUT /me/limits` and `POST /me/break` while `/config`'s `flags.saferPlay` is false (0.13.23, B20c). */
const safetyOff = () =>
  problemResponse(409, "FLAG_OFF", {
    detail: "Safer play is off: limits and breaks can't be changed.",
  });

export function createHandlers({ ctx, http, db, now, at }: HandlerKit) {
  /**
   * 0.13.26 (B22d): the body first (422, with or without the consent), then the consent: an opt-out-only patch is taken
   * without it, anything else is 403 and changes nothing. Both before the key (F42, F30e C1): a reused key with a bad
   * body, or without the consent, is refused as the server does, never replayed.
   */
  const preferencesRefusal = (body: unknown): Response | null => {
    const invalid = invalidPreferences(body);
    if (invalid) return invalid;
    if (consentRequiredOf(db().me) && !optOutOnly(body as Record<string, unknown>)) {
      return problemResponse(403, "CONSENT_REQUIRED", {
        detail:
          "Accept the current rules first: only turning notices or the mask off works before.",
      });
    }
    return null;
  };
  ctx.before.set("PATCH /me/preferences", preferencesRefusal);
  /** `Me.stats`, or none where a test took it away (an API before 0.13.29). */
  const storedStats = (): S["Me"]["stats"] | undefined => (db().me as Partial<S["Me"]>).stats;
  return {
    "GET /me": http.get("/me", (info) =>
      // consentRequired is derived as served, so a test that sets consentVersion directly still sees it right.
      serve(ctx, "GET /me", info, () =>
        info.response(200).json({
          ...db().me,
          consentRequired: consentRequiredOf(db().me),
          // The bell's count, from the inbox (F32a): a read call changes it.
          unreadNotifications: unreadCount(db()),
          // 0.13.26 (B22d): the claim not ended, from the claims; the next rename, never in the past (now = allowed).
          pendingClaim: pendingClaimOf(db()),
          // 0.13.44 (B34b): your vote in the poll shown now, else null (not voted, none current, or it ended).
          openPollChoice: openPollChoiceOf(db(), now()),
          handleChangeableAt:
            Date.parse(db().me.handleChangeableAt) > now().getTime()
              ? db().me.handleChangeableAt
              : now().toISOString(),
          // 0.13.29 (B22e): "you joined a drop" is `stats.dropsJoined` > 0 and "hidden" the preference, worked out as it
          // answers, never a stored copy (F47b, reviews Q3 and C3). A /me without onboarding or stats (a test's older API) keeps what it has.
          ...(db().me.onboarding && storedStats()
            ? {
                onboarding: {
                  ...db().me.onboarding,
                  dropJoined: storedStats()!.dropsJoined > 0,
                  // `checklistHidden` is the preference (the contract: equal), never a stored copy (review C3).
                  checklistHidden: db().me.preferences.homeChecklistHidden,
                },
              }
            : {}),
        }),
      ),
    ),

    "POST /me/consent": http.post("/me/consent", (info) =>
      serve(ctx, "POST /me/consent", info, async () => {
        const { version } = await info.request.json();
        // 0.2.0: only the current rules can be accepted.
        if (version !== db().me.currentConsentVersion) {
          return problemResponse(422, "VALIDATION", {
            detail: `version must be the current rules version (${db().me.currentConsentVersion}).`,
          });
        }
        db().me.consentVersion = version;
        db().me.consentRequired = false;
        ctx.onUserChange?.();
        return info.response(204).empty();
      }),
    ),

    "PATCH /me/preferences": http.patch("/me/preferences", (info) =>
      serve(ctx, "PATCH /me/preferences", info, async () => {
        const body = await info.request.json();
        // `preferencesRefusal` already answered before the key (`ctx.before`); asked again for a request the key let
        // through. The server's rate limit (429) comes after both; the mock has none of its own, and its
        // `preferences:RATE_LIMITED` scenario forces a 429 ahead of every check (review C2).
        const refused = preferencesRefusal(body);
        if (refused) return refused;
        for (const field of PREFERENCE_FIELDS) {
          if (body[field] !== undefined)
            Object.assign(db().me.preferences, { [field]: body[field] });
        }
        // Hiding Get started (F26a): `Me.onboarding.checklistHidden` follows the preference.
        if (typeof body.homeChecklistHidden === "boolean") {
          hideChecklist(db(), body.homeChecklistHidden);
        }
        ctx.onUserChange?.();
        return info.response(200).json(db().me.preferences);
      }),
    ),

    // The contract's rule: lowering a limit applies now, raising one only after 24 h.
    "PUT /me/limits": http.put("/me/limits", (info) =>
      serve(ctx, "PUT /me/limits", info, async () => {
        const body = await info.request.json();
        // The body is exact: at least one limit and nothing else (minProperties 1, additionalProperties false).
        const fields = Object.keys(body ?? {});
        if (
          fields.length === 0 ||
          fields.some((field) => field !== "dailyLimitSantim" && field !== "monthlyLimitSantim")
        ) {
          return problemResponse(422, "VALIDATION", {
            detail: "Send dailyLimitSantim, monthlyLimitSantim or both, and nothing else.",
          });
        }
        // The maximums are the defaults (ETB 300 a day, ETB 2,000 a month): the schema's `maximum`s.
        const invalid =
          badAmount(body.dailyLimitSantim, 0, 30_000) ??
          badAmount(body.monthlyLimitSantim, 0, 200_000);
        if (invalid) return invalid;
        // 0.13.23 (B20c): safer play off refuses the change and stores nothing (a stored answer replayed first).
        if (!db().config.flags.saferPlay) return safetyOff();
        const limits = db().me.limits;
        const change = (
          value: number | undefined,
          current: "dailyLimitSantim" | "monthlyLimitSantim",
        ) => {
          if (value === undefined) return;
          const pending =
            current === "dailyLimitSantim"
              ? "pendingDailyLimitSantim"
              : "pendingMonthlyLimitSantim";
          if (value <= limits[current]) {
            limits[current] = value;
            limits[pending] = null;
          } else {
            // A raise at or below the one already pending keeps its time; any other raise restarts the wait,
            // which both limits share.
            const keepsTime = limits[pending] != null && value <= limits[pending];
            limits[pending] = value;
            if (!keepsTime) limits.pendingEffectiveAt = at(DAY);
          }
        };
        change(body.dailyLimitSantim, "dailyLimitSantim");
        change(body.monthlyLimitSantim, "monthlyLimitSantim");
        if (limits.pendingDailyLimitSantim == null && limits.pendingMonthlyLimitSantim == null) {
          limits.pendingEffectiveAt = null;
        }
        return info.response(200).json(limits);
      }),
    ),

    "POST /me/break": http.post("/me/break", (info) =>
      serve(ctx, "POST /me/break", info, async () => {
        const { duration } = await info.request.json();
        // 0.13.23 (B20c): safer play off refuses the break and stores nothing (a stored answer replayed first).
        if (!db().config.flags.saferPlay) return safetyOff();
        let until: string;
        if (duration === "6m") {
          const date = now();
          date.setUTCMonth(date.getUTCMonth() + 6);
          until = date.toISOString();
        } else {
          until = at(BREAKS[duration]);
        }
        // A break never shortens an existing one: `breakUntil` is the later of the two.
        const current = db().me.breakUntil;
        if (current && Date.parse(current) > Date.parse(until)) until = current;
        db().me.breakUntil = until;
        return info.response(200).json({ breakUntil: until });
      }),
    ),

    // O13 (0.13.8): once per 30 days, a case-only rename counts, never around a joined drop. After a key's stored 200
    // (respond.ts replays it first), in the contract's order: the rule, LOCKED_LIVE, your own handle, TOO_SOON,
    // another account's (ignoring case). An error is never stored: a retry with the key decides again.
    "PATCH /me/handle": http.patch("/me/handle", (info) =>
      serve(ctx, "PATCH /me/handle", info, async () => {
        const body: unknown = await info.request.json().catch(() => null);
        const fields = body && typeof body === "object" ? Object.keys(body) : [];
        const { handle } = (body ?? {}) as { handle?: unknown };
        if (
          fields.length !== 1 ||
          typeof handle !== "string" ||
          handle.length < 1 ||
          handle.length > 64
        )
          return problemResponse(422, "VALIDATION");
        const state = db();
        const reason = handleReason(handle, state.config.handle);
        if (reason) return problemResponse(422, "HANDLE_INVALID", { reason });
        if (renameLocked(state, now().getTime())) return problemResponse(409, "HANDLE_LOCKED_LIVE");
        if (handle === state.me.handle) return problemResponse(409, "HANDLE_TAKEN");
        const next = state.me.handleChangeableAt;
        if (next && Date.parse(next) > now().getTime())
          return problemResponse(409, "HANDLE_CHANGE_TOO_SOON", { nextChangeAt: next });
        if (heldByAnother(handle, state.me.handle, otherHandles(state)))
          return problemResponse(409, "HANDLE_TAKEN");
        state.formerHandles.push(state.me.handle);
        state.me.handle = handle;
        state.me.handleChangeableAt = at(30 * DAY);
        ctx.onUserChange?.();
        return info.response(200).json({ handle, handleChangeableAt: state.me.handleChangeableAt });
      }),
    ),

    "GET /me/drops": http.get("/me/drops", (info) =>
      serve(ctx, "GET /me/drops", info, () => {
        const tab = new URL(info.request.url).searchParams.get("tab");
        // The contract: only `active` or `finished`; anything else is VALIDATION (review C2).
        if (tab !== "active" && tab !== "finished") {
          return problemResponse(422, "VALIDATION", { detail: "unknown tab" });
        }
        // Pages of 20 (F30b): pass `nextCursor` back as `cursor` with the same tab; another tab's is VALIDATION.
        const page = myDropsPage(db(), tab, new URL(info.request.url).searchParams.get("cursor"));
        if (page === null) {
          return problemResponse(422, "VALIDATION", {
            detail: "a cursor from another tab, or malformed",
          });
        }
        return info.response(200).json(page);
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}

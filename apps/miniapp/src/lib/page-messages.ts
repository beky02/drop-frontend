// Each page's namespaces beyond the root's (`common`, `session`, `states`: ./root-messages.ts), F21d. A page passes its
// set to `<WithMessages>` from `page.tsx`, a server component, so the JSON reaches the browser in that page's payload
// and nowhere else. Import this module only from `app/**/page.tsx` and tests: a client component importing it would
// bundle every page's copy into its chunk.
//
// A page lists every namespace its screen and that screen's components read, by `useT("<ns>")` or a dotted key from
// `useT()` (`t("live.verified")`). A missing one is a raw key on screen and a `MISSING_MESSAGE` in the console
// (e2e/messages.spec.ts; the Detail and room test mounts throw on it). `States` reads `live.dailyLink` (G6 with
// `onLimits`) and `claim.editPhone` (G7): only a page that renders those variants needs `live` / `claim` for them.
import type { Locale, Namespaces } from "@drop/i18n";
import { messages as auth } from "@drop/i18n/messages/auth";
import { messages as claim } from "@drop/i18n/messages/claim";
import { messages as claimCallBack } from "@drop/i18n/messages/claimCallBack";
import { messages as claimConfirm } from "@drop/i18n/messages/claimConfirm";
import { messages as claimStatus } from "@drop/i18n/messages/claimStatus";
import { messages as detail } from "@drop/i18n/messages/detail";
import { messages as dropDetail } from "@drop/i18n/messages/dropDetail";
import { messages as fairness } from "@drop/i18n/messages/fairness";
import { messages as dropCard } from "@drop/i18n/messages/dropCard";
import { messages as drops } from "@drop/i18n/messages/drops";
import { messages as help } from "@drop/i18n/messages/help";
import { messages as home } from "@drop/i18n/messages/home";
import { messages as howItWorks } from "@drop/i18n/messages/howItWorks";
import { messages as join } from "@drop/i18n/messages/join";
import { messages as me } from "@drop/i18n/messages/me";
import { messages as meSmartButton } from "@drop/i18n/messages/meSmartButton";
import { messages as myDrops } from "@drop/i18n/messages/myDrops";
import { messages as notifications } from "@drop/i18n/messages/notifications";
import { messages as transactions } from "@drop/i18n/messages/transactions";
import { messages as wallet } from "@drop/i18n/messages/wallet";
import { messages as limits } from "@drop/i18n/messages/limits";
import { messages as live } from "@drop/i18n/messages/live";
import { messages as liveRoom } from "@drop/i18n/messages/liveRoom";
import { messages as placeholder } from "@drop/i18n/messages/placeholder";
import { messages as practice } from "@drop/i18n/messages/practice";
import { messages as story } from "@drop/i18n/messages/story";
import { messages as result } from "@drop/i18n/messages/result";
import { messages as resultStates } from "@drop/i18n/messages/resultStates";
import { messages as bidLog } from "@drop/i18n/messages/bidLog";
import { messages as winner } from "@drop/i18n/messages/winner";
import { messages as winners } from "@drop/i18n/messages/winners";
import { messages as settings } from "@drop/i18n/messages/settings";
import { messages as share } from "@drop/i18n/messages/share";
import { messages as topup } from "@drop/i18n/messages/topup";
import { messages as wait } from "@drop/i18n/messages/wait";
import { messages as waitingRoom } from "@drop/i18n/messages/waitingRoom";
import { messages as welcome } from "@drop/i18n/messages/welcome";

/**
 * Only `keys` of another screen's namespace, in both languages (F73): for a page that reads a line of it, so its payload
 * doesn't carry the rest. Typed as the whole namespace, as `inLocale` is: a key left out is a missing message, which the
 * strict test mounts and e2e/messages.spec.ts catch. Unlike a namespace left out, a nested `<WithMessages>` can't fill
 * it in: the merge keeps the parent's namespace whole (with-messages.tsx), so the page must list every key of it that
 * its screen and anything the screen loads later read (F73 review Q3).
 */
function only<T extends Record<string, unknown>>(
  namespace: Record<Locale, T>,
  keys: readonly (keyof T & string)[],
): Record<Locale, T> {
  const pick = (messages: T) => Object.fromEntries(keys.map((key) => [key, messages[key]])) as T;
  return { en: pick(namespace.en), am: pick(namespace.am) };
}

export const PAGE_MESSAGES = {
  /** `/`: V2 Home (F26a): its own lines, the cards' (`dropCard`), the no-drops end card (`drops`). */
  home: { home, dropCard, drops },
  /**
   * `/drops`: the Drops tab (F26b): its own lines, the cards' (`dropCard`), and of Home's only the lines its cards and
   * desktop page read (F102: Home's whole namespace was most of the page's payload). The desktop page's chunk can't add
   * Home's lines later, so its own are here too (`howT`, `wonFor`).
   */
  drops: {
    drops,
    dropCard,
    home: only(home, [
      "backLive",
      "bidding",
      "howT",
      "joinFree",
      "kits",
      "liveClock",
      "liveNow",
      "mEnded",
      "mIn",
      "seeAll",
      "wonFor",
      "youreIn",
      "yours",
    ]),
  },
  /** `/welcome`: A1 (`auth`, F33a) and the consent view (`welcome`). */
  welcome: { auth, welcome },
  /** `/login`, `/login/code`, `/signup`: A2–A4 (F33). */
  auth: { auth },
  /**
   * `/drop`: the MIX page's first screen (F90), C2 (`join`), the sr-only title, not-found and the copy toasts (`detail`).
   * The lower blocks (`dropMore`), C1b (`bidPricesSheet`) and the share sheet (`share`) bring theirs with their chunks.
   */
  drop: {
    dropDetail,
    // C2 and the join toast read only these (F90), and from 1024 px the pop-up's "You're in!" step (`joined`, `desk`;
    // F107b): V1's A4 lines stay with their pages.
    join: only(join, ["sheet", "errorBody", "failed", "limitFallback", "joined", "desk"]),
    detail: only(detail, ["title", "notFound", "copied", "shareFailed"]),
  },
  /** `/drop/joined`: C4 You're in (F27c, `join.joined`), the sr-only title, not-found and the share toasts (`detail`). */
  joined: { join, detail, share },
  /** `/drop/wait`: the waiting room (V2, F29b), V1's lines it keeps (`wait`), the top-up sheet (`join`, `live`, `topup`). */
  wait: { waitingRoom, wait, detail, home, join, live, topup },
  /**
   * `/drop/live`: the V2 room (F28a): its own lines, V1's live lines it still reads, and of `detail` only not-found (F73).
   * Phase 2's lazy top-up sheet brings its own `join` and `topup` (features/live/room-topup-sheet.tsx, F73).
   */
  live: { live, liveRoom, detail: only(detail, ["notFound"]) },
  /** `/drop/result`: the result (`result`, `resultStates`), its claim (`claim`), the copy toast (`detail`), `live.pausedStatus`. */
  result: { result, resultStates, claim, detail, home, live },
  /** `/drop/bids`: G5 the bid log (F31a): its lines, `fairness.noBids`/`moreFailed`, the gate's `dropDetail.joinLive`/`liveWarn` and `home.joinFree`, not-found (`detail`). */
  bids: { bidLog, fairness, home, detail, dropDetail },
  /** `/winners`: G3 (F31a): its lines, `fairness.showMore`/`bids`, `result.wonFor`. */
  winners: { winners, fairness, result },
  /**
   * `/winner`: a drop's public Winner page (F103): its lines, and the approved ones it reuses: How it was won's line and
   * the not-decided-yet lines (`result`), no bids (`resultStates`), Load earlier bids (`bidLog`), a failed page
   * (`fairness`), not found and the copy toasts (`detail`).
   */
  winner: {
    winner,
    result: only(result, ["howText", "pendingTitle", "pendingLive", "pendingScheduled", "wonFor"]),
    resultStates: only(resultStates, ["noTitle"]),
    bidLog: only(bidLog, ["more"]),
    fairness: only(fairness, ["moreFailed"]),
    detail: only(detail, ["notFound", "copied", "shareFailed"]),
  },
  /** `/claim`, `/claim/called`, `/claim/status` (F32b): H4–H6, and G7's V1 state (`claim.editPhone`). */
  claim: { claimConfirm, claimCallBack, claimStatus, claim },
  /**
   * `/me`: Me (F30a): its own lines, the smart button's, the nickname field's (`auth`, F30c's rename sheet), and H6's
   * steps the smart button names a claim by while it waits on DROP (`claimStatus`, F30e).
   */
  me: { me, meSmartButton, auth, claimStatus },
  /** `/me/drops`: My drops (F30b; its reused money lines are copied into `myDrops` from money-copy.md). */
  myDrops: { myDrops },
  /** `/me/wallet`: H1 (F34a), its Recent rows through H2's (`transactions`). */
  wallet: { wallet, transactions },
  /**
   * `/me/transactions`: H2 (F34a; its approved money lines are copied into `transactions`), and from 1024 px the desktop
   * Wallet page with its balance card (`wallet`, F105).
   */
  transactions: { transactions, wallet },
  /** `/me/notifications`: the inbox (F32a; its reused lines are copied into `notifications`). */
  notifications: { notifications },
  /** `/me/limits` (F34b, while `flags.saferPlay` is on): today's screen, its sheets (`settings`), `LimitBar`. */
  limits: { limits, settings },
  /** `/how-it-works`: I1 (F34b), its numbers from `/config`'s `defaultDrop`. */
  howItWorks: { howItWorks },
  /** `/fairness`: I2 (F34b; F31a moved the drop log to `/drop/bids`). */
  fairness: { fairness },
  /** `/help`: I5 (F34c). */
  help: { help },
  /** Every placeholder page (`RoutePlaceholder`, `IdRoute`) until its screen is built: V1's three and F21c's 23. */
  placeholder: { placeholder },
  /** `/practice`, `/practice/quiz`, `/practice/done`: B3 (F35); Done's "In a real drop" reads How it works' cost rows. */
  practice: { practice, howItWorks },
  /** `/practice/live`: B3b (F35), on the room's own pieces (`live`, `liveRoom`). */
  practiceLive: { practice, live, liveRoom },
  /** `/story`: B2 (F35); its illustration's "Sara bids" is the practice tour's (`practice.w2`). */
  story: { story, practice },
} as const satisfies Record<string, Namespaces>;

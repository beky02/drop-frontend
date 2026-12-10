/**
 * Every mini-app route (KICKOFF §3, design-spec §4; V2: docs/v2/routes.md, F21c). Static export: one HTML file per
 * route, and drops are picked with `?code=` instead of a dynamic segment. e2e, axe and screenshots loop over this list;
 * the static-export guard and the size budget read the page files, and a test keeps the two in step.
 */
export type MiniappRoute = {
  path: string;
  /** Key under `placeholder` in @drop/i18n until the real screen replaces the placeholder. */
  titleKey: string;
  /** Once the real screen is built: the message key of its `h1` (e2e checks it instead of the placeholder's). */
  headingKey?: string;
  frames: readonly string[];
  /** The task that builds the real screen. */
  task: string;
  /** Shows one drop: reads it from the URL with `useDropId()` (inside <Suspense>); links are `dropHref()` (F21c). */
  needsDrop: boolean;
};

export const ROUTES = [
  {
    path: "/",
    titleKey: "home",
    // V2 Home's visually hidden h1 (the AppHeader shows the wordmark there, F26a D8).
    headingKey: "common.navHome",
    frames: ["V2Home", "V2HomeFirst"],
    task: "F26a",
    needsDrop: false,
  },
  {
    path: "/welcome",
    titleKey: "welcome",
    // F79: the sign-in sheet replaced A1. A guest is sent on to it over Home (e2e/routes.ts `signInRedirect`); a
    // signed-in user who must consent gets the consent view here (its h1 checked by e2e/welcome.spec.ts).
    frames: ["V3 Sign in · start", "V2Auth"],
    task: "F79",
    needsDrop: false,
  },
  {
    path: "/drop",
    titleKey: "drop",
    // The sr-only h1 while a drop loads, in the exported HTML and in the read states (`?code=DR-ZZZZZ` is "not
    // available"); a loaded drop's h1 is its product name (F04b).
    headingKey: "detail.title",
    frames: [
      "V2Detail",
      "V2DetailLow",
      "V2DetailJoined",
      "A3cLive",
      "A3bPrices",
      "V2Join",
      "V2JoinLive",
    ],
    task: "F27b",
    needsDrop: true,
  },
  {
    path: "/drop/wait",
    titleKey: "waiting",
    // The visible h1 in every state, the exported HTML's included (F07a).
    headingKey: "waitingRoom.title",
    frames: ["V2Waiting"],
    task: "F29b",
    needsDrop: true,
  },
  {
    path: "/drop/live",
    titleKey: "live",
    // The room's h1 is "Live drop" in every state (the app bar's title; F06a).
    headingKey: "live.roomTitle",
    frames: [
      "V2LiveJoined",
      "V2Live",
      "V2LiveLeading",
      "V2LiveLoading",
      "V2LiveFinal",
      "V2LiveLowBal",
    ],
    task: "F28a",
    needsDrop: true,
  },
  {
    path: "/drop/result",
    titleKey: "result",
    // The visible h1 in every state, the exported HTML's included (F08a).
    headingKey: "result.title",
    frames: ["V2Result", "D1Won", "D3Cancelled", "D4NoWinner"],
    task: "F29a",
    needsDrop: true,
  },
  {
    path: "/practice",
    titleKey: "practice",
    // B3 step 1's h1. Its presence lights up every practice link (PRACTICE_READY; F35).
    headingKey: "practice.wTitle",
    frames: ["Final · Practice · 1 watch a round", "Desktop · Practice · 1 watch a round"],
    task: "F110",
    needsDrop: false,
  },
  {
    path: "/claim",
    titleKey: "claim",
    // The BackBar's h1 in every state, the exported HTML's included (F32b).
    headingKey: "claimConfirm.title",
    frames: ["E1Confirm"],
    task: "F32b",
    needsDrop: true,
  },
  // V2 (F21c, docs/v2/routes.md): every route as a placeholder until its task builds it. `/fairness` and `/help` share
  // V1's placeholder titles (the handoff's copy is the same word for word). `/story`'s `?id=` is a story, not a drop.
  {
    path: "/login",
    titleKey: "login",
    // An old sign-in page (F79): on to the sign-in sheet over Home with the same `next`.
    frames: ["V3 Sign in · start"],
    task: "F79",
    needsDrop: false,
  },
  {
    path: "/login/code",
    titleKey: "loginCode",
    // An old sign-in page (F79): on to the sign-in sheet over Home with the same `next`.
    frames: ["V3 Sign in · enter code", "V3 Sign in · wrong code"],
    task: "F79",
    needsDrop: false,
  },
  {
    path: "/signup",
    titleKey: "signup",
    // An old sign-in page (F79): on to the sign-in sheet over Home with the same `next`.
    frames: ["V3 New player · nickname & 18+"],
    task: "F79",
    needsDrop: false,
  },
  {
    path: "/story",
    titleKey: "story",
    headingKey: "story.main",
    frames: ["V2Story"],
    task: "F35",
    needsDrop: false,
  },
  {
    path: "/practice/quiz",
    titleKey: "practiceQuiz",
    headingKey: "practice.qTitle",
    frames: ["Final · Practice · 2 who wins?", "Desktop · Practice · 2 who wins?"],
    task: "F110",
    needsDrop: false,
  },
  {
    path: "/practice/done",
    titleKey: "practiceDone",
    headingKey: "practice.dTitle",
    frames: ["Final · Practice · done", "Desktop · Practice · done"],
    task: "F110",
    needsDrop: false,
  },
  {
    path: "/practice/live",
    titleKey: "practiceLive",
    headingKey: "practice.introTitle",
    frames: ["A5Intro", "Final · Practice · 3 free round", "Desktop · Practice · 3 free round"],
    task: "F110",
    needsDrop: false,
  },
  {
    path: "/drop/joining",
    titleKey: "dropJoining",
    frames: ["V2Joining"],
    task: "F27",
    needsDrop: true,
  },
  {
    path: "/drop/joined",
    titleKey: "dropJoined",
    // The sr-only h1 while it loads or can't show the drop (`?code=DR-ZZZZZ`): never "You're in!" before the server
    // says so (F27c plan D4). Loaded, the h1 is "You're in!".
    headingKey: "detail.title",
    frames: ["V2Joined"],
    task: "F27c",
    needsDrop: true,
  },
  {
    path: "/drop/bids",
    titleKey: "dropBids",
    // The BackBar's h1 in every state, the exported HTML's included (F31a).
    headingKey: "bidLog.title",
    frames: ["A8BidLog"],
    task: "F31a",
    needsDrop: true,
  },
  {
    path: "/winner",
    titleKey: "winner",
    // The BackBar's h1 "Winner" in every state on the phone, the exported HTML's included; on desktop the page's sr-only
    // h1 says the same (F103).
    headingKey: "winner.title",
    frames: [
      "Final · Winner detail · signed in",
      "Final · Winner detail · guest",
      "Desktop · Winner detail (result + bid log)",
      "Desktop · Winner detail · guest",
    ],
    task: "F103",
    needsDrop: true,
  },
  {
    path: "/drops",
    titleKey: "drops",
    // The shell's AppHeader title (a tab screen), the exported HTML's included (F26b; F36).
    headingKey: "common.navDrops",
    frames: ["V2Drops"],
    task: "F26",
    needsDrop: false,
  },
  {
    path: "/winners",
    titleKey: "winners",
    // The shell's AppHeader title (a tab screen), the exported HTML's included (F31a).
    headingKey: "common.navWinners",
    frames: ["V2Winners"],
    task: "F31a",
    needsDrop: false,
  },
  {
    path: "/me",
    titleKey: "me",
    // The shell's AppHeader title (a tab screen), the exported HTML's included (F30a; F36).
    headingKey: "common.navMe",
    frames: ["V2Me", "V2MeStates", "V2MeLanguage"],
    task: "F30",
    needsDrop: false,
  },
  {
    path: "/me/drops",
    titleKey: "meDrops",
    // The BackBar's h1 (F30b).
    headingKey: "myDrops.title",
    frames: ["V2MyDrops", "V2MyDropsFinished", "V2MyDropsEmpty"],
    task: "F30b",
    needsDrop: false,
  },
  {
    path: "/me/wallet",
    titleKey: "meWallet",
    // The BackBar's h1 (F34a).
    headingKey: "wallet.title",
    frames: ["V2Wallet"],
    task: "F34a",
    needsDrop: false,
  },
  {
    path: "/me/transactions",
    titleKey: "meTransactions",
    // The BackBar's h1 (F34a).
    headingKey: "transactions.title",
    frames: ["V2Transactions", "V2TransactionsEmpty"],
    task: "F34a",
    needsDrop: false,
  },
  {
    path: "/me/notifications",
    titleKey: "meNotifications",
    // The BackBar's h1 (F32a).
    headingKey: "notifications.title",
    frames: ["V2Notifications", "V2NotificationsEmpty"],
    task: "F32a",
    needsDrop: false,
  },
  // Today's limits screen while `flags.saferPlay` is on; off (phase 1) it sends to Me (F34b).
  {
    path: "/me/limits",
    titleKey: "meLimits",
    frames: ["F5Limits"],
    task: "F34",
    needsDrop: false,
  },
  {
    path: "/claim/called",
    titleKey: "claimCalled",
    // The visible h1 in every state, the exported HTML's included (F32b).
    headingKey: "claimCallBack.title",
    frames: ["E2CallBack"],
    task: "F32b",
    needsDrop: true,
  },
  {
    path: "/claim/status",
    titleKey: "claimStatus",
    // The visible h1 in every state, the exported HTML's included (F32b).
    headingKey: "claimStatus.title",
    frames: ["E3Status", "G7Unreachable"],
    task: "F32b",
    needsDrop: true,
  },
  {
    path: "/how-it-works",
    titleKey: "howItWorks",
    // The BackBar's h1 in every state, the exported HTML's included (F34b).
    headingKey: "howItWorks.title",
    frames: ["F3HowItWorks"],
    task: "F34b",
    needsDrop: false,
  },
  {
    path: "/fairness",
    titleKey: "fairness",
    // The BackBar's h1 in every state, the exported HTML's included (F34b).
    headingKey: "fairness.title",
    frames: ["F4Fairness"],
    task: "F34b",
    needsDrop: false,
  },
  {
    path: "/help",
    titleKey: "help",
    // The BackBar's h1 in every state, the exported HTML's included (F34c).
    headingKey: "help.title",
    frames: ["F6Help"],
    task: "F34",
    needsDrop: false,
  },
  {
    path: "/legal/terms",
    titleKey: "terms",
    // The BackBar's h1, the board's "Terms & privacy" (F111; F61's text is the owner's draft, in English for both
    // languages until the translation comes; `?lang=am|en` picks it, as `/config`'s links send it).
    headingKey: "auth.legalPage.title",
    frames: ["Final · Terms", "Desktop · Terms", "Desktop · Terms · guest"],
    task: "F111",
    needsDrop: false,
  },
  {
    path: "/legal/privacy",
    titleKey: "privacy",
    headingKey: "auth.legalPage.title",
    frames: ["Final · Privacy", "Desktop · Privacy", "Desktop · Privacy · guest"],
    task: "F111",
    needsDrop: false,
  },
] as const satisfies readonly MiniappRoute[];

export type RoutePath = (typeof ROUTES)[number]["path"];

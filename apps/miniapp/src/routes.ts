/**
 * Every mini-app route (KICKOFF §3, design-spec §4; V2: docs/v2/routes.md, F21c). Static export: one HTML file per
 * route, and drops are picked with `?id=` instead of a dynamic segment. e2e, axe and screenshots loop over this list;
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
    // A1's h1, in the exported HTML too: the route loops open /welcome signed out (e2e/routes.ts `userFor`). The
    // consent view's (`welcome.title`, a signed-in user who must consent) is checked by e2e/welcome.spec.ts.
    headingKey: "auth.title",
    frames: ["V2Auth"],
    task: "F33a",
    needsDrop: false,
  },
  {
    path: "/drop",
    titleKey: "drop",
    // The sr-only h1 while a drop loads, in the exported HTML and in the read states (`?id=demo-drop` is "not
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
    frames: ["C1–C11", "F7"],
    task: "F06",
    needsDrop: true,
  },
  {
    path: "/drop/result",
    titleKey: "result",
    // The visible h1 in every state, the exported HTML's included (F08a).
    headingKey: "result.title",
    frames: ["D1–D4"],
    task: "F08a",
    needsDrop: true,
  },
  { path: "/practice", titleKey: "practice", frames: ["A5a–c"], task: "F08", needsDrop: false },
  {
    path: "/claim",
    titleKey: "claim",
    // The BackBar's h1 in every state, the exported HTML's included (F32b).
    headingKey: "claimConfirm.title",
    frames: ["E1Confirm"],
    task: "F32b",
    needsDrop: true,
  },
  {
    path: "/settings/how",
    titleKey: "how",
    // The visible h1, the exported HTML's included (F10b).
    headingKey: "how.title",
    frames: ["F3"],
    task: "F10b",
    needsDrop: false,
  },
  {
    path: "/settings/fairness",
    titleKey: "fairness",
    // The visible h1 in every state, the exported HTML's included (F10b). `?id=` is optional (one drop's log, read
    // inside <Suspense>); e2e opens the general page.
    headingKey: "fairness.title",
    frames: ["F4"],
    task: "F10b",
    needsDrop: false,
  },
  {
    path: "/settings/limits",
    titleKey: "limits",
    // The visible h1 in every state, the exported HTML's included (F10a).
    headingKey: "limits.title",
    frames: ["F5", "G6"],
    task: "F10a",
    needsDrop: false,
  },
  { path: "/settings/help", titleKey: "help", frames: ["F6"], task: "F10", needsDrop: false },
  // V2 (F21c, docs/v2/routes.md): every route as a placeholder until its task builds it. `/fairness` and `/help` share
  // V1's placeholder titles (the handoff's copy is the same word for word). `/story`'s `?id=` is a story, not a drop.
  {
    path: "/login",
    titleKey: "login",
    headingKey: "auth.phone",
    frames: ["V2AuthPhone", "V2AuthPhoneError"],
    task: "F33",
    needsDrop: false,
  },
  {
    path: "/login/code",
    titleKey: "loginCode",
    headingKey: "auth.cdTitle",
    frames: ["V2AuthCode", "V2AuthCodeError", "V2AuthCodeResend"],
    task: "F33",
    needsDrop: false,
  },
  {
    path: "/signup",
    titleKey: "signup",
    headingKey: "auth.pfTitle",
    frames: ["V2AuthProfile"],
    task: "F33",
    needsDrop: false,
  },
  { path: "/story", titleKey: "story", frames: ["V2Story"], task: "F35", needsDrop: false },
  {
    path: "/practice/quiz",
    titleKey: "practiceQuiz",
    frames: ["V2PracticeQuiz"],
    task: "F35",
    needsDrop: false,
  },
  {
    path: "/practice/done",
    titleKey: "practiceDone",
    frames: ["V2PracticeDone"],
    task: "F35",
    needsDrop: false,
  },
  {
    path: "/practice/live",
    titleKey: "practiceLive",
    frames: ["A5Intro", "A5Practice", "A5Result"],
    task: "F35",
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
    // The sr-only h1 while it loads or can't show the drop (`?id=demo-drop`): never "You're in!" before the server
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
  { path: "/drops", titleKey: "drops", frames: ["V2Drops"], task: "F26", needsDrop: false },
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
  { path: "/me/limits", titleKey: "meLimits", frames: ["F5Limits"], task: "F34", needsDrop: false },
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
    frames: ["F3HowItWorks"],
    task: "F34",
    needsDrop: false,
  },
  {
    path: "/fairness",
    titleKey: "fairness",
    frames: ["F4Fairness"],
    task: "F34",
    needsDrop: false,
  },
  { path: "/help", titleKey: "help", frames: ["F6Help"], task: "F34", needsDrop: false },
] as const satisfies readonly MiniappRoute[];

export type RoutePath = (typeof ROUTES)[number]["path"];

/**
 * Every mini-app route (KICKOFF §3, design-spec §4). Static export: one HTML file per route, and drops
 * are picked with `?id=` instead of a dynamic segment. e2e, axe and screenshots loop over this list;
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
  /** Reads `?id=` with useSearchParams (inside <Suspense>). */
  needsId: boolean;
};

export const ROUTES = [
  {
    path: "/",
    titleKey: "home",
    headingKey: "home.title",
    frames: ["A2", "G1", "G2", "G3"],
    task: "F04a",
    needsId: false,
  },
  {
    path: "/welcome",
    titleKey: "welcome",
    headingKey: "welcome.title",
    frames: ["A1"],
    task: "F02c",
    needsId: false,
  },
  {
    path: "/drop",
    titleKey: "drop",
    // The sr-only h1 while a drop loads, in the exported HTML and in the read states (`?id=demo-drop` is "not
    // available"); a loaded drop's h1 is its product name (F04b).
    headingKey: "detail.title",
    frames: ["A3", "A4", "A4b", "G5"],
    task: "F04b",
    needsId: true,
  },
  {
    path: "/drop/wait",
    titleKey: "waiting",
    // The visible h1 in every state, the exported HTML's included (F07a).
    headingKey: "wait.title",
    frames: ["B1"],
    task: "F07a",
    needsId: true,
  },
  {
    path: "/drop/live",
    titleKey: "live",
    // The room's h1 is "Live drop" in every state (the app bar's title; F06a).
    headingKey: "live.roomTitle",
    frames: ["C1–C11", "F7"],
    task: "F06",
    needsId: true,
  },
  {
    path: "/drop/result",
    titleKey: "result",
    // The visible h1 in every state, the exported HTML's included (F08a).
    headingKey: "result.title",
    frames: ["D1–D4"],
    task: "F08a",
    needsId: true,
  },
  { path: "/practice", titleKey: "practice", frames: ["A5a–c"], task: "F08", needsId: false },
  {
    path: "/claim",
    titleKey: "claim",
    // The visible h1 in every state, the exported HTML's included (F09).
    headingKey: "claim.pageTitle",
    frames: ["E1–E3", "G7"],
    task: "F09",
    needsId: true,
  },
  { path: "/wallet", titleKey: "wallet", frames: ["F1"], task: "F10", needsId: false },
  {
    path: "/settings",
    titleKey: "settings",
    // The visible h1 in every state, the exported HTML's included (F10a).
    headingKey: "settings.title",
    frames: ["F2"],
    task: "F10a",
    needsId: false,
  },
  {
    path: "/settings/how",
    titleKey: "how",
    // The visible h1, the exported HTML's included (F10b).
    headingKey: "how.title",
    frames: ["F3"],
    task: "F10b",
    needsId: false,
  },
  {
    path: "/settings/fairness",
    titleKey: "fairness",
    // The visible h1 in every state, the exported HTML's included (F10b). `?id=` is optional (one drop's log, read
    // inside <Suspense>); e2e opens the general page.
    headingKey: "fairness.title",
    frames: ["F4"],
    task: "F10b",
    needsId: false,
  },
  {
    path: "/settings/limits",
    titleKey: "limits",
    // The visible h1 in every state, the exported HTML's included (F10a).
    headingKey: "limits.title",
    frames: ["F5", "G6"],
    task: "F10a",
    needsId: false,
  },
  { path: "/settings/help", titleKey: "help", frames: ["F6"], task: "F10", needsId: false },
] as const satisfies readonly MiniappRoute[];

export type RoutePath = (typeof ROUTES)[number]["path"];

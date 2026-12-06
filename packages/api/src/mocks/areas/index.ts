// The mock server by area of the contract (F22a), so two tasks adding answers never edit the same file. Each area is
// a folder with the same five files:
//
//   operations.ts  its OPERATIONS rows (alias and declared errors), checked against the contract at compile time
//   fixtures.ts    createFixtures(sample): its part of the design's sample data (areas/sample.ts is the shared story)
//   store.ts       createStore(fixtures), createCounters(fixtures): its state beyond the sample, and its helpers
//   handlers.ts    createHandlers(kit): one typed MSW handler per operation of the area
//   requests.ts    REQUESTS: the happy-path request contract.test.ts checks each operation's default answer with
//
// The composers (../operations.ts, ../fixtures.ts, ../store.ts, ../handlers.ts, ./requests.ts) list all 14 areas,
// empty ones included, so a task adds an answer in its own area's files only. Areas import each other's helpers
// (`book` from wallet) and the composers' types, never a composer's values (no import cycles); an area's own tests sit
// next to its files. areas.test.ts checks all of it, and
// that every row sits in the area its path belongs to.

/** The areas, in the order the composers list them. `config`, `winners` and `notifications` arrive with 0.13.x, `polls` with
 * 0.13.43–0.13.44. */
export const AREAS = [
  "auth",
  "me",
  "drops",
  "join",
  "bids",
  "wallet",
  "awards",
  "support",
  "live",
  "public",
  "config",
  "winners",
  "notifications",
  "polls",
] as const;

export type Area = (typeof AREAS)[number];

/**
 * Which area a contract path belongs to, first match wins. `join` (the registrations and the user's own state in a
 * drop) is split from `drops` (the lists, the detail, the result) so a task on joining and a task on reading drops
 * can own separate files. It already places 0.13.1's paths (`/me/notifications` is notifications', `/handles` is
 * sign-up's, so auth's), so a sync doesn't edit it.
 */
const RULES: readonly [RegExp, Area][] = [
  [/^\/drops\/\{dropId\}\/(registrations|me)$/, "join"],
  [/^\/drops\/\{dropId\}\/bids$/, "bids"],
  [/^\/drops(\/|$)/, "drops"],
  [/^\/me\/notifications(\/|$)/, "notifications"],
  [/^\/me(\/|$)/, "me"],
  [/^\/(auth|handles)\//, "auth"],
  [/^\/wallet(\/|$)/, "wallet"],
  [/^\/awards\//, "awards"],
  [/^\/winners(\/|$)/, "winners"],
  [/^\/support\//, "support"],
  [/^\/live\//, "live"],
  [/^\/public\//, "public"],
  [/^\/config$/, "config"],
  [/^\/polls\//, "polls"],
];

/**
 * Calls an area's part with what the composer hands every area (the sample, the fixtures or the handler kit). A part
 * that doesn't read it takes no argument and is still called the same way, so filling an empty area later never
 * edits a composer.
 */
export const build = <In, Out>(part: (input: In) => Out, input: In): Out => part(input);

/** `"/drops/{dropId}/bids"` → `"bids"`. A path no area claims (the back office, a new prefix) throws: decide here. */
export function areaOf(path: string): Area {
  const rule = RULES.find(([pattern]) => pattern.test(path));
  if (!rule) throw new Error(`${path} belongs to no area: add a rule in mocks/areas/index.ts.`);
  return rule[1];
}

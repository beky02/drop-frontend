// The queries' old entry, kept as F22b's spec lays it out: the queries are by area now (`queries/<area>.ts`, listed in
// `queries/index.ts`), and this re-exports them for `./queries`'s importers (the package entry, queries.test.ts).
export * from "./queries/index";

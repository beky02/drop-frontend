// Every query of the DROP API by area of the contract (F22b): one file per area of F22a's path rule
// (`mocks/areas/index.ts`), each with its query options, constants and types, and its part of `queryKeys`. A query a
// task adds goes in its area's file only: this lists all 13 areas once, empty ones included, and the package entry
// re-exports it whole.
export * from "./keys";
export * from "./auth";
export * from "./me";
export * from "./drops";
export * from "./join";
export * from "./bids";
export * from "./wallet";
export * from "./awards";
export * from "./support";
export * from "./live";
export * from "./public";
export * from "./config";
export * from "./winners";
export * from "./notifications";

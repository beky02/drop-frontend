// F01c AC 1: the mocks are contract-true. Every fixture, every handler's answer (in the states the mock can be
// in) and every override validates against the schema contracts/openapi.yaml declares for that operation and
// status; every user-facing operation has a handler. openapi-msw already checks the handlers at compile time;
// this checks what actually goes over the wire.
import { readFileSync } from "node:fs";
import { Ajv2020, type ValidateFunction } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { afterAll, afterEach, beforeAll, describe, expect, expectTypeOf, it } from "vitest";
import { parse } from "yaml";
import { createApiClient, type ApiClient } from "../client";
import { idempotencyHeader, newIdempotencyKey } from "../idempotency";
import { ERROR_CODES, toProblem, unwrap, type ErrorCode } from "../problem";
import { FIXTURE_IDS, MOCK_BASE_URL, closeDrop, createMockApi, mockHash } from "./index";
import { setupMockServer } from "./node";
import {
  OPERATIONS,
  USER_OPERATIONS,
  splitOperation,
  type ErrorStatusOf,
  type UserOperation,
} from "./operations";
import { REQUESTS } from "./areas/requests";
import { dropCode } from "./areas/drops/fixtures";
import { DEMO_CREDIT_SANTIM, createDemoAccount } from "./areas/wallet/fixtures";
import { WRITES } from "./respond";
import { SCENARIOS, SCENARIO_NAMES, type ScenarioName } from "./scenarios";
import { ledgerEntry, myDropState } from "./store";
import { pendingClaimOf } from "./areas/me/store";
import { POLL_IDS } from "./areas/polls/fixtures";

// ---------------------------------------------------------------- the contract, as ajv schemas

type Json = Record<string, unknown>;
const CONTRACT = parse(
  readFileSync(new URL("../../../../contracts/openapi.yaml", import.meta.url), "utf8"),
) as { paths: Record<string, Record<string, Json>>; components: Json };
const METHODS = ["get", "put", "post", "patch", "delete"] as const;
const ID = "https://contract.drop.test/openapi.json";

const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
addFormats.default(ajv);
// OpenAPI's annotation, and the two containers the contract's `#/components/…` refs point into: none of
// them validates anything, and every other keyword stays strict.
// The contract's marks (0.13.0) annotate too.
for (const keyword of [
  "example",
  "components",
  "paths",
  "x-implemented",
  "x-task",
  "x-pending",
  "x-unimplemented-values",
]) {
  ajv.addKeyword(keyword);
}
ajv.addSchema({ $id: ID, components: CONTRACT.components, paths: CONTRACT.paths });

const pointer = (...segments: string[]) =>
  segments.map((s) => encodeURIComponent(s.replaceAll("~", "~0").replaceAll("/", "~1"))).join("/");
const validators = new Map<string, ValidateFunction>();
function validatorFor(path: string) {
  let validate = validators.get(path);
  if (!validate) {
    validate = ajv.compile({ $ref: `${ID}#/${path}` });
    validators.set(path, validate);
  }
  return validate;
}
const errorsOf = (validate: ValidateFunction) =>
  (validate.errors ?? []).map((e) => `${e.instancePath} ${e.message}`).join("; ");

/** The contract node at a path of segments, following `$ref`s. */
function nodeAt(segments: string[]): Json {
  let node = segments.reduce<Json>((at, key) => at[key] as Json, CONTRACT as unknown as Json);
  while (typeof node?.$ref === "string") node = nodeAt(node.$ref.replace(/^#\//, "").split("/"));
  return node;
}
const deref = (schema: Json): Json =>
  typeof schema.$ref === "string" ? nodeAt(schema.$ref.replace(/^#\//, "").split("/")) : schema;

/**
 * The fields of `value` that no schema in `schemas` declares. The contract's objects don't set
 * `additionalProperties: false`, so ajv alone accepts an invented field; this closes them, following `allOf`
 * (DropDetail = DropSummary + its own fields, so `product` is allowed both shapes' keys) and `oneOf` (0.13.0's
 * `OtpVerifyResult`: a field any branch declares; ajv checks which branch it is).
 */
function unknownFields(schemas: Json[], value: unknown, path = ""): string[] {
  const parts = schemas
    .map(deref)
    .flatMap((s) => [
      s,
      ...[...((s.allOf as Json[]) ?? []), ...((s.oneOf as Json[]) ?? [])].map(deref),
    ]);
  if (Array.isArray(value)) {
    const items = parts.map((s) => s.items as Json).filter(Boolean);
    return value.flatMap((item, i) => unknownFields(items, item, `${path}[${i}]`));
  }
  if (!value || typeof value !== "object") return [];
  const declaredBy: Record<string, Json[]> = {};
  const open: Json[] = [];
  for (const part of parts) {
    for (const [field, schema] of Object.entries((part.properties as Record<string, Json>) ?? {})) {
      (declaredBy[field] ??= []).push(schema);
    }
    const extra = part.additionalProperties;
    if (extra === true) open.push({});
    else if (extra && typeof extra === "object") open.push(extra as Json);
  }
  return Object.entries(value).flatMap(([field, child]) => {
    const at = `${path}.${field}`;
    if (declaredBy[field]) return unknownFields(declaredBy[field], child, at);
    if (open.length > 0) return unknownFields(open, child, at);
    return [at];
  });
}

/** Validates a value against `components.schemas.<name>`, and finds no field the contract lacks. */
function checkSchema(name: string, value: unknown) {
  const validate = validatorFor(pointer("components", "schemas", name));
  expect(validate(value), `${name}: ${errorsOf(validate)}`).toBe(true);
  expect(
    unknownFields([nodeAt(["components", "schemas", name])], value),
    `${name}: not in the contract`,
  ).toEqual([]);
}

function operationSpec(op: UserOperation) {
  const [method, path] = splitOperation(op);
  const spec = CONTRACT.paths[path]?.[method.toLowerCase()] as
    { responses: Record<string, Json>; parameters?: Json[] } | undefined;
  if (!spec) throw new Error(`${op} is not in openapi.yaml`);
  return { spec, method: method.toLowerCase(), path };
}

/** The response the contract declares for (op, status): its content type and the pointer to its schema. */
function declared(op: UserOperation, status: number) {
  const { spec, method, path } = operationSpec(op);
  let response = spec.responses[String(status)];
  let base = ["paths", path, method, "responses", String(status)];
  if (!response) return null;
  const ref = response.$ref as string | undefined;
  if (ref) {
    base = ref.replace(/^#\//, "").split("/");
    response = base.reduce<Json>((node, key) => node[key] as Json, CONTRACT as unknown as Json);
  }
  const content = response.content as Record<string, Json> | undefined;
  const [contentType] = Object.keys(content ?? {});
  return {
    description: String(response.description ?? ""),
    headers: Object.keys((response.headers as Json | undefined) ?? {}),
    contentType: contentType ?? null,
    schema: contentType ? pointer(...base, "content", contentType, "schema") : null,
    node: contentType ? nodeAt([...base, "content", contentType, "schema"]) : null,
  };
}

/** The answer is one the contract declares for this operation, and its body validates. */
async function checkAnswer(op: UserOperation, response: Response) {
  const spec = declared(op, response.status);
  expect(
    spec,
    `${op} answered ${response.status}, which the contract doesn't declare`,
  ).not.toBeNull();
  // A declared Retry-After (0.4.0 RateLimited, Busy, the auth 503s) is whole seconds, at least 1.
  if (spec?.headers.includes("Retry-After")) {
    expect(response.headers.get("retry-after"), `${op} ${response.status}`).toMatch(/^[1-9]\d*$/);
  }
  const text = await response.text();
  if (!spec?.contentType) {
    expect(text, `${op} ${response.status} must be empty`).toBe("");
    return null;
  }
  // The media type the contract declares; 0.12.0's log.csv adds `; charset=utf-8` in its description.
  expect(response.headers.get("content-type")?.split(";")[0]).toBe(spec.contentType);
  const body: unknown = spec.contentType.includes("json") ? JSON.parse(text) : text;
  const validate = validatorFor(spec.schema!);
  expect(validate(body), `${op} ${response.status}: ${errorsOf(validate)}`).toBe(true);
  expect(
    unknownFields([spec.node!], body),
    `${op} ${response.status}: not in the contract`,
  ).toEqual([]);
  return body;
}

// ---------------------------------------------------------------- one typed request per operation

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

/** The raw answer the client's fetch last got (a clone, so its body can still be read). */
const seen: { response?: Response } = {};
const capture = (signedIn: boolean): ApiClient =>
  createApiClient({
    baseUrl: MOCK_BASE_URL,
    getToken: () => (signedIn ? "mock-access-1" : null),
    fetch: async (request) => {
      const response = await globalThis.fetch(request);
      seen.response = response.clone();
      return response;
    },
  });
const api = capture(true);
const anonymous = capture(false);
const key = () => idempotencyHeader(newIdempotencyKey());
const { galaxy, lgTv, won, lost } = FIXTURE_IDS;
const drop = (dropId: string) => ({ params: { path: { dropId } } });

/**
 * The state a default request needs to succeed where the sample can't give it: the sample's user is in the live
 * Galaxy drop, which locks a rename (0.13.8 HANDLE_LOCKED_LIVE, F30c), so the rename's default runs without it.
 */
const DEFAULT_STATE: Partial<Record<UserOperation, () => void>> = {
  "PATCH /me/handle": () => delete mock.db.myDrops[FIXTURE_IDS.galaxy],
  // 0.13.23 (B20c): the limits and the break are written only with safer play on (phase 1 has it off: 409 FLAG_OFF).
  "PUT /me/limits": () => void (mock.db.config.flags.saferPlay = true),
  "POST /me/break": () => void (mock.db.config.flags.saferPlay = true),
};

/** Sends an operation's request (its area's REQUESTS row by default) and returns the raw answer it got. */
async function send(op: UserOperation, client: ApiClient = api, request = REQUESTS[op]) {
  if (request === REQUESTS[op]) DEFAULT_STATE[op]?.();
  delete seen.response;
  await request(client);
  // Read through a cast: TypeScript can't see the fetch callback set it, and keeps the `delete` narrowing.
  const response = seen.response as Response | undefined;
  if (!response) throw new Error(`${op}: no response`);
  return response;
}

// ---------------------------------------------------------------- coverage

const contractOperations = () =>
  Object.entries(CONTRACT.paths).flatMap(([path, item]) =>
    METHODS.filter((m) => item[m]).map((m) => `${m.toUpperCase()} ${path}`),
  );

describe("coverage", () => {
  it("every user-facing operation in openapi.yaml has a handler, and no other", () => {
    // 0.13.14's share page (`GET /share/{code}`) is the share host's, not the app's: no mock (its 404 is HTML).
    const userFacing = contractOperations().filter((op) => !/ \/(admin|webhooks|share)\//.test(op));
    // 28 until 0.8.0 removed POST /wallet/returns (its GET status route was never built here); 0.13.0 added 14;
    // 0.13.43 GET /polls/current and 0.13.44 POST /polls/{pollId}/votes.
    expect(userFacing).toHaveLength(43);
    expect([...USER_OPERATIONS].sort()).toEqual([...userFacing].sort());
    const handled = mock.handlers.map((handler) => {
      const { method, path } = handler.info as { method: string; path: string };
      return `${method} ${path.slice(MOCK_BASE_URL.length).replace(/:(\w+)/g, "{$1}")}`;
    });
    expect(handled.sort()).toEqual([...userFacing].sort());
  });

  it("the error statuses and codes the mocks override are exactly the ones the contract declares", () => {
    const enumCodes = (CONTRACT.components.schemas as Record<string, { enum?: string[] }>).ErrorCode
      ?.enum;
    expect(enumCodes).toEqual(ERROR_CODES);
    for (const op of USER_OPERATIONS) {
      const statuses = Object.keys(operationSpec(op).spec.responses).filter(
        (s) => Number(s) >= 400,
      );
      const errors = OPERATIONS[op].errors as Record<string, readonly ErrorCode[]>;
      expect(Object.keys(errors).sort(), op).toEqual(statuses.sort());
      for (const status of statuses) {
        // A code named with another status ("… is 409 TOO_LATE" in the bid's 503, 0.10.1) is that answer's, not this one's.
        const own = declared(op, Number(status))
          ?.description.replace(/\b(\d{3}) [A-Z][A-Z_]{3,}\b/g, (named, other: string) =>
            other === status ? named : "",
          )
          // "ALREADY_JOINED and a replay answer 200/201 before all of these" (0.13.0): a success, not this status's.
          .replace(/\b[A-Z][A-Z_]{3,}\b(?= and a replay answer 2\d\d)/g, "")
          // "Checked after the body's rules (422 VALIDATION) and before the name (NAME_REQUIRED / NAME_LOCKED)" (the
          // claim's 409, 0.13.16): the order of the checks names other answers' codes.
          .replace(/\bChecked after [^.]*\./g, "");
        // Each code once: 0.13.0's join 409 names ON_BREAK and EXCLUDED twice (the order and the safer-play rule).
        const listed = [...new Set(own?.match(/\b[A-Z][A-Z_]{3,}\b/g) ?? [])].filter((word) =>
          ERROR_CODES.includes(word as ErrorCode),
        );
        // Where the contract lists the codes, ours are that list; on a bare Problem, one code its name implies.
        if (listed.length > 0)
          expect([...(errors[status] ?? [])].sort(), `${op} ${status}`).toEqual(listed.sort());
        else expect(errors[status], `${op} ${status}`).toHaveLength(1);
      }
    }
  });

  it("any non-2xx status the contract adds counts as an error status (typecheck)", () => {
    expectTypeOf<ErrorStatusOf<{ 200: 1; 201: 1; 410: 1; 423: 1; 504: 1 }>>().toEqualTypeOf<
      410 | 423 | 504
    >();
  });

  it("the writes that need an Idempotency-Key are exactly the operations whose contract requires one", () => {
    const required = USER_OPERATIONS.filter((op) =>
      (operationSpec(op).spec.parameters ?? []).some(
        // 0.13.3: verify and sign-up take `IdempotencyKeyV4` (a v4 UUID only; every mock write already checks v4).
        (p) =>
          p.$ref === "#/components/parameters/IdempotencyKey" ||
          p.$ref === "#/components/parameters/IdempotencyKeyV4",
      ),
    );
    expect([...WRITES].sort()).toEqual(required.sort());
  });

  it("there is a scenario for every declared code, a NETWORK one per operation and a LOST one per write", () => {
    const coded = [
      ...new Set(
        USER_OPERATIONS.flatMap((op) =>
          Object.values(OPERATIONS[op].errors as Record<string, readonly string[]>)
            .flat()
            .map((code) => `${OPERATIONS[op].alias}:${code}`),
        ),
      ),
    ];
    // 0.1.1's 27, plus the 22 that 0.2.0 declares on /auth and /me: auth 403 ×2, 422, 502; refresh 422; me 401, 403;
    // consent 401, 403, 422; preferences, limits and break 401, 403 ×2, 422 each. Plus 40 from 0.3.0/0.4.0: 429 on
    // auth, refresh, consent, preferences, limits, break, join, leave (8); refresh 503; drops 401, 403, 422; drop
    // 401, 403, 422; join 401, 403 ×2, 404, 422; leave 401, 403 ×2, 404, 422, JOIN_CLOSED; myDrop 401, 403, 404, 422;
    // bid 401, 403 ×2, 404, 422, 503; share 401, 403, 404, 422. auth's 503 INTERNAL is `auth:INTERNAL` with
    // `{ status: 503 }` (the same code as its 502). 0.7.0–0.8.0: minus return's INSUFFICIENT_REFUNDABLE, plus 23: wallet
    // 401, 403; ledger 401, 403, 422; topup 401, 403 ×2, 409 ×4 more (FLAG_OFF, EXCLUDED, ON_BREAK,
    // TOPUP_CLOSED_FINAL_PHASE), 422, 429, INTERNAL (502, and 503 as `{ status: 503 }`); topupStatus 401, 403, 404, 422;
    // liveTicket 401, 403, 429, 503. 0.11.0, plus 16: award 401, 422; claim and callback 401, 403 ×2, 409, 422, 429,
    // 503 each. 0.12.0, plus 19: bidLog 404, 422, 503; result 401, 403, 404, 409, 422; support 401, 403 ×2, 422, 429,
    // 503; logCsv 404, 422, 503; dailyHash 404, 422. 0.12.2 and 0.13.0, plus 67: the 14 new operations' codes, the
    // join's 409s (10 now: ALREADY_JOINED is a 200) and 503, bidLog 401, 403 ×2, 429, limits and break 409, logCsv 409 and 429, dailyHash 429,
    // claim 422 NAME_REQUIRED and NAME_LOCKED.
    // 0.13.3–0.13.4, plus 7: 404 on auth, otpRequest, otpVerify, signup; logout 503; handleCheck and handleSuggest 403.
    // 0.13.5, plus 1: signup's 409 FLAG_OFF (a database that refuses demo money).
    // 0.13.8, plus 1: PATCH /me/handle's 503 (handle:INTERNAL). 0.13.10, plus 1: GET /winners' 503 (winners:INTERNAL).
    // 0.13.22 (B21e), plus 6: KeyBusy's 503 INTERNAL on consent, preferences, limits, break, notificationsRead and
    // photoConsent.
    // 0.13.43 (B34a), plus 1: currentPoll 503. 0.13.44 (B34b), plus 9: pollVote 401, 403 ×2, 404, 409, 410, 422,
    // 429, 503.
    expect(coded).toHaveLength(240);
    expect(SCENARIOS["auth:INTERNAL"].statuses).toEqual([502, 503]);
    expect(SCENARIOS["topup:INTERNAL"].statuses).toEqual([502, 503]);
    const network = USER_OPERATIONS.map((op) => `${OPERATIONS[op].alias}:NETWORK`);
    const lost = [...WRITES].map((op) => `${OPERATIONS[op].alias}:LOST`);
    expect(lost).toHaveLength(17); // 0.13.0: otpVerify, signup, handle, notificationsRead, photoConsent; 0.13.44: pollVote
    expect([...SCENARIO_NAMES].sort()).toEqual([...coded, ...network, ...lost].sort());
  });
});

// ---------------------------------------------------------------- fixtures

describe("fixtures", () => {
  const { db } = createMockApi(); // its own state: the shared mock's db is replaced by every reset()
  const rows: [string, string, unknown][] = [
    // As GET /me serves it: the stored user and the claim it derives (0.13.26).
    ["Me", "Me", { ...db.me, pendingClaim: pendingClaimOf(db), openPollChoice: null }],
    // 0.13.43 (B34a): the sample poll, as GET /polls/current serves it.
    ...Object.values(db.polls).map(
      (poll) => [`poll ${poll.id}`, "Poll", poll] as [string, string, unknown],
    ),
    ["Me.preferences", "Preferences", db.me.preferences],
    ["Me.limits", "Limits", db.me.limits],
    ...Object.values(db.drops).map(
      (d) => [`drop ${d.product.name} (${d.status})`, "DropDetail", d] as [string, string, unknown],
    ),
    ...Object.values(db.results).map(
      (r) => [`result ${r.status} ${r.dropId}`, "DropResult", r] as [string, string, unknown],
    ),
    ...Object.values(db.claims).map(
      (c) => [`claim ${c.dropId}`, "Claim", c] as [string, string, unknown],
    ),
    ...Object.values(db.bids)
      .flat()
      .map((b) => [`public bid #${b.seq}`, "PublicBid", b] as [string, string, unknown]),
    ...(["am", "en"] as const).flatMap((locale) =>
      db.ledger.map(
        (row) =>
          [`ledger ${locale} ${row.id}`, "LedgerEntry", ledgerEntry(row, locale)] as [
            string,
            string,
            unknown,
          ],
      ),
    ),
    ...Object.keys(db.drops).map(
      (id) =>
        [`my state in ${id}`, "MyDropState", myDropState(db, id)] as [string, string, unknown],
    ),
  ];

  it.each(rows)("%s validates against components.schemas.%s", (_, schema, value) => {
    checkSchema(schema, value);
  });
});

// ---------------------------------------------------------------- answers

describe("default answers", () => {
  it.each(USER_OPERATIONS)(
    "%s answers a status it declares, with a body that validates",
    async (op) => {
      const response = await send(op);
      expect(response.status, op).toBeLessThan(300);
      await checkAnswer(op, response);
    },
  );
});

describe("state-driven answers", () => {
  // Paid bids only (ADR-F09): `useFreeToken` is required by contract 0.12.0 and always false (request 018).
  const bidBody = (expectedBidNumber: number) => ({ expectedBidNumber, useFreeToken: false });
  const bidOn = (dropId: string, expected: number) => (c: ApiClient) =>
    c.POST("/drops/{dropId}/bids", {
      params: { path: { dropId }, header: key() },
      body: bidBody(expected),
    });
  const joinOn =
    (dropId: string, header = key()) =>
    (c: ApiClient) =>
      c.POST("/drops/{dropId}/registrations", { params: { path: { dropId }, header } });

  /** The live Galaxy A17 closed now, as the simulated drop closes it (F06h). */
  const closeLive = (winnerHandle: string) =>
    closeDrop(mock.db, galaxy, {
      closedAt: new Date().toISOString(),
      winnerHandle,
      totalBids: 3,
      finalHash: mockHash(315),
    });

  /** [name, set up, op, request, expected status, expected code] */
  const CASES: [
    string,
    () => void | Promise<unknown>,
    UserOperation,
    (c: ApiClient) => Promise<unknown>,
    number,
    ErrorCode | null,
  ][] = [
    [
      "result: a drop the user won, closed by closeDrop (F06h)",
      () => closeLive("Selam_42"),
      "GET /drops/{dropId}/result",
      (c) => c.GET("/drops/{dropId}/result", { params: { path: { dropId: galaxy } } }),
      200,
      null,
    ],
    [
      "result: someone else won it (F06h)",
      () => closeLive("Abel_77"),
      "GET /drops/{dropId}/result",
      (c) => c.GET("/drops/{dropId}/result", { params: { path: { dropId: galaxy } } }),
      200,
      null,
    ],
    [
      "result: the panel's Closed event, whose sample finalHash is a short placeholder (F06h review C1)",
      () =>
        closeDrop(mock.db, galaxy, {
          closedAt: new Date().toISOString(),
          winnerHandle: "Meron_19",
          totalBids: 312,
          finalHash: "9f2c4e", // packages/live/src/testing/samples.ts's `closed`
        }),
      "GET /drops/{dropId}/result",
      (c) => c.GET("/drops/{dropId}/result", { params: { path: { dropId: galaxy } } }),
      200,
      null,
    ],
    [
      "award: the user's new award after that close (F06h)",
      () => closeLive("Selam_42"),
      "GET /awards/{dropId}",
      (c) => c.GET("/awards/{dropId}", { params: { path: { dropId: galaxy } } }),
      200,
      null,
    ],
    [
      "join: short of the entry fee",
      () => void (mock.db.wallet.balanceSantim = 600),
      "POST /drops/{dropId}/registrations",
      joinOn(lgTv),
      409,
      "INSUFFICIENT_FUNDS",
    ],
    [
      "join: joining closed",
      () => {},
      "POST /drops/{dropId}/registrations",
      joinOn(FIXTURE_IDS.noWinner),
      409,
      "JOIN_CLOSED",
    ],
    // 0.13.0 (B21, ADR-019 §3–4): no spectator ticket; the bid log while LIVE or PAUSED is for the drop's players.
    [
      "liveTicket: 401 without a session",
      () => {},
      "POST /live/ticket",
      () => anonymous.POST("/live/ticket"),
      401,
      "UNAUTHENTICATED",
    ],
    [
      "bidLog: while LIVE, 401 without a session",
      () => {},
      "GET /drops/{dropId}/bids",
      () => anonymous.GET("/drops/{dropId}/bids", drop(galaxy)),
      401,
      "UNAUTHENTICATED",
    ],
    [
      "bidLog: while PAUSED, 403 NOT_REGISTERED for a user who hasn't joined",
      () => {
        mock.db.drops[galaxy]!.status = "PAUSED";
        delete mock.db.myDrops[galaxy];
      },
      "GET /drops/{dropId}/bids",
      (c) => c.GET("/drops/{dropId}/bids", drop(galaxy)),
      403,
      "NOT_REGISTERED",
    ],
    [
      "bidLog: public once the drop has ended",
      () => {},
      "GET /drops/{dropId}/bids",
      () => anonymous.GET("/drops/{dropId}/bids", drop(won)),
      200,
      null,
    ],
    // 0.13.0 (B20, ADR-019): joining stays open while LIVE before the deadline; closed while PAUSED or at 0:00.
    [
      "join: open while LIVE before its deadline (a late join)",
      () => void delete mock.db.myDrops[galaxy],
      "POST /drops/{dropId}/registrations",
      joinOn(galaxy),
      201,
      null,
    ],
    [
      "join: closed while PAUSED",
      () => {
        mock.db.drops[galaxy]!.status = "PAUSED";
        delete mock.db.myDrops[galaxy];
      },
      "POST /drops/{dropId}/registrations",
      joinOn(galaxy),
      409,
      "JOIN_CLOSED",
    ],
    [
      "join: closed once the live clock reaches 0:00",
      () => {
        mock.db.drops[galaxy]!.deadlineAt = new Date(Date.now() - 1000).toISOString();
        delete mock.db.myDrops[galaxy];
      },
      "POST /drops/{dropId}/registrations",
      joinOn(galaxy),
      409,
      "JOIN_CLOSED",
    ],
    [
      "join: a registered user's repeat with another key is 200 ALREADY_JOINED before any 409, even while PAUSED (0.13.0)",
      () => void (mock.db.drops[galaxy]!.status = "PAUSED"),
      "POST /drops/{dropId}/registrations",
      joinOn(galaxy),
      200,
      null,
    ],
    [
      "join: before registration opens",
      () =>
        void (mock.db.drops[lgTv]!.registrationOpensAt = new Date(
          Date.now() + 60_000,
        ).toISOString()),
      "POST /drops/{dropId}/registrations",
      joinOn(lgTv),
      409,
      "JOIN_CLOSED",
    ],
    [
      "join: already joined, another key (ALREADY_JOINED)",
      () => unwrap(joinOn(lgTv)(api)),
      "POST /drops/{dropId}/registrations",
      joinOn(lgTv),
      200,
      null,
    ],
    [
      "join: replay of the same key (the stored 201)",
      () => joinOn(lgTv, REPLAY_KEY)(api),
      "POST /drops/{dropId}/registrations",
      joinOn(lgTv, REPLAY_KEY),
      201,
      null,
    ],
    [
      "leave: entry fee paid",
      () => unwrap(joinOn(lgTv)(api)),
      "DELETE /drops/{dropId}/registrations",
      (c) =>
        c.DELETE("/drops/{dropId}/registrations", {
          params: { path: { dropId: lgTv }, header: key() },
        }),
      409,
      "CANNOT_LEAVE_PAID",
    ],
    [
      "leave: registration closed",
      () => {},
      "DELETE /drops/{dropId}/registrations",
      (c) =>
        c.DELETE("/drops/{dropId}/registrations", {
          params: { path: { dropId: galaxy }, header: key() },
        }),
      409,
      "JOIN_CLOSED",
    ],
    [
      "leave: a free drop",
      async () => {
        mock.db.drops[lgTv]!.entryFeeSantim = 0;
        await unwrap(joinOn(lgTv)(api));
      },
      "DELETE /drops/{dropId}/registrations",
      (c) =>
        c.DELETE("/drops/{dropId}/registrations", {
          params: { path: { dropId: lgTv }, header: key() },
        }),
      204,
      null,
    ],
    [
      "bid: not live",
      () => unwrap(joinOn(lgTv)(api)),
      "POST /drops/{dropId}/bids",
      bidOn(lgTv, 1),
      409,
      "NOT_LIVE",
    ],
    [
      "bid: not registered",
      () => void delete mock.db.myDrops[galaxy],
      "POST /drops/{dropId}/bids",
      bidOn(galaxy, 1),
      409,
      "NOT_REGISTERED",
    ],
    [
      "bid: already leading",
      () => void (mock.db.leaders[galaxy] = "Selam_42"),
      "POST /drops/{dropId}/bids",
      bidOn(galaxy, 5),
      409,
      "ALREADY_LEADING",
    ],
    [
      "bid: all 10 used",
      () => void (mock.db.myDrops[galaxy]!.bidsUsed = 10),
      "POST /drops/{dropId}/bids",
      bidOn(galaxy, 10),
      409,
      "NO_BIDS_LEFT",
    ],
    [
      "bid: fee changed",
      () => {},
      "POST /drops/{dropId}/bids",
      bidOn(galaxy, 4),
      409,
      "FEE_CHANGED",
    ],
    [
      "bid: short of the fee",
      () => void (mock.db.wallet.balanceSantim = 400),
      "POST /drops/{dropId}/bids",
      bidOn(galaxy, 5),
      409,
      "INSUFFICIENT_FUNDS",
    ],
    [
      "top-up: over the balance cap",
      () => {},
      "POST /wallet/topups",
      (c) =>
        c.POST("/wallet/topups", { params: { header: key() }, body: { amountSantim: 100000 } }),
      409,
      "BALANCE_CAP",
    ],
    [
      "top-up: paid",
      () => void (mock.db.topupPendingPolls = 0),
      "GET /wallet/topups/{orderId}",
      REQUESTS["GET /wallet/topups/{orderId}"],
      200,
      null,
    ],
    [
      "top-up: failed",
      () => {
        mock.db.topupPendingPolls = 0;
        mock.db.topupOutcome = "FAILED";
      },
      "GET /wallet/topups/{orderId}",
      REQUESTS["GET /wallet/topups/{orderId}"],
      200,
      null,
    ],
    [
      "award: not the winner",
      () => {},
      "GET /awards/{dropId}",
      (c) => c.GET("/awards/{dropId}", drop(lost)),
      403,
      "FORBIDDEN",
    ],
    [
      "detail: unknown drop",
      () => {},
      "GET /drops/{dropId}",
      (c) => c.GET("/drops/{dropId}", drop(UNKNOWN)),
      404,
      "NOT_FOUND",
    ],
    [
      "detail: anonymous",
      () => {},
      "GET /drops/{dropId}",
      () => anonymous.GET("/drops/{dropId}", drop(lgTv)),
      200,
      null,
    ],
    [
      "Home: upcoming",
      () => {},
      "GET /drops",
      (c) => c.GET("/drops", { params: { query: { status: "upcoming" } } }),
      200,
      null,
    ],
    [
      "Home: results",
      () => {},
      "GET /drops",
      (c) => c.GET("/drops", { params: { query: { status: "results" } } }),
      200,
      null,
    ],
    [
      "result: still live",
      () => {},
      "GET /drops/{dropId}/result",
      (c) => c.GET("/drops/{dropId}/result", drop(galaxy)),
      409,
      "INVALID_STATE",
    ],
    [
      "result: lost",
      () => {},
      "GET /drops/{dropId}/result",
      (c) => c.GET("/drops/{dropId}/result", drop(lost)),
      200,
      null,
    ],
    [
      "result: cancelled",
      () => {},
      "GET /drops/{dropId}/result",
      (c) => c.GET("/drops/{dropId}/result", drop(FIXTURE_IDS.cancelled)),
      200,
      null,
    ],
    [
      "result: no winner",
      () => {},
      "GET /drops/{dropId}/result",
      (c) => c.GET("/drops/{dropId}/result", drop(FIXTURE_IDS.noWinner)),
      200,
      null,
    ],
    [
      "limits: raised (pending)",
      // Lowered first: the maximums are the defaults, so only a lowered limit can be raised. Safer play on (0.13.23).
      () => {
        mock.db.config.flags.saferPlay = true;
        Object.assign(mock.db.me.limits, { dailyLimitSantim: 20000, monthlyLimitSantim: 150000 });
      },
      "PUT /me/limits",
      (c) =>
        c.PUT("/me/limits", {
          params: { header: key() },
          body: { dailyLimitSantim: 30000, monthlyLimitSantim: 200000 },
        }),
      200,
      null,
    ],
    [
      "break: self-exclusion, 6 months",
      () => void (mock.db.config.flags.saferPlay = true),
      "POST /me/break",
      (c) => c.POST("/me/break", { params: { header: key() }, body: { duration: "6m" } }),
      200,
      null,
    ],
    [
      // 0.13.23 (B20c): safer play off (phase 1) refuses the change.
      "limits: safer play off",
      () => void (mock.db.config.flags.saferPlay = false),
      "PUT /me/limits",
      (c) => c.PUT("/me/limits", { params: { header: key() }, body: { dailyLimitSantim: 20000 } }),
      409,
      "FLAG_OFF",
    ],
    [
      "break: safer play off",
      () => void (mock.db.config.flags.saferPlay = false),
      "POST /me/break",
      (c) => c.POST("/me/break", { params: { header: key() }, body: { duration: "24h" } }),
      409,
      "FLAG_OFF",
    ],
    [
      "ledger: in Amharic",
      () => void (mock.db.me.preferences.locale = "am"),
      "GET /wallet/ledger",
      REQUESTS["GET /wallet/ledger"],
      200,
      null,
    ],
    [
      "daily hash: a day without drops",
      () => {},
      "GET /public/hash/daily/{date}",
      (c) => c.GET("/public/hash/daily/{date}", { params: { path: { date: "2026-01-01" } } }),
      200,
      null,
    ],
  ];

  it.each(CASES)("%s", async (_, setUp, op, request, status, code) => {
    await setUp();
    const response = await send(op, api, request);
    expect(response.status).toBe(status);
    const body = (await checkAnswer(op, response)) as { code?: string } | null;
    if (code) expect(body?.code).toBe(code);
  });

  it("answers outside the contract are problem+json with a contract code: 422 for a missing key, a malformed request or a reused key, 404 for an unknown id, 403 for a claim that isn't yours, 401 for an expired session (contract requests 001, 004, 007)", async () => {
    // Sessions issued before mock-access-1 have expired (F02b): mock-access-0 answers 401 everywhere but /auth.
    mock.db.auth.accessTokensValidFrom = 1;
    type Outside = [name: string, send: () => Promise<Response>, status: number, code: ErrorCode];
    const call = (
      op: UserOperation,
      ids: Record<string, string>,
      init: { key?: string; body?: unknown; token?: boolean | string } = {},
    ) => {
      const [method, path] = splitOperation(op);
      const url = MOCK_BASE_URL + path.replace(/\{(\w+)\}/g, (_, name: string) => ids[name] ?? "");
      const headers: Record<string, string> = {};
      if (init.key) headers["Idempotency-Key"] = init.key;
      if (init.token !== false) {
        headers.Authorization = `Bearer ${typeof init.token === "string" ? init.token : "mock-access-1"}`;
      }
      if (init.body !== undefined) headers["Content-Type"] = "application/json";
      return () =>
        fetch(url, {
          method,
          headers,
          body: init.body === undefined ? undefined : JSON.stringify(init.body),
        });
    };
    // 0.13.44: the vote goes to the sample poll (an empty pollId would hit `/polls//votes`, which no handler matches).
    const ids = { dropId: lgTv, orderId: UNKNOWN, date: "2026-11-17", pollId: POLL_IDS.poll };
    const bodyFor = (op: UserOperation): unknown =>
      ({
        "POST /me/consent": { version: "2026-11-19", isAdult: true },
        "PATCH /me/preferences": { smsReminders: true },
        "PUT /me/limits": { dailyLimitSantim: 20000 },
        "POST /me/break": { duration: "24h" },
        "POST /drops/{dropId}/bids": { expectedBidNumber: 1, useFreeToken: false },
        "POST /wallet/topups": { amountSantim: 10000 },
        // A phone account types the name it shows at delivery (no KYC name: the sample since F30e).
        "POST /awards/{dropId}/claim": {
          contactPhone: "+251912345142",
          recipientName: "Selam Tesfaye",
        },
        "POST /support/cases": { category: "OTHER", message: "Hello" },
        "POST /polls/{pollId}/votes": { optionId: POLL_IDS.iphone },
      })[op as string];
    // The award routes answer an unknown id 403 FORBIDDEN, like any drop that isn't yours (0.11.0, below).
    const withUnknownId = USER_OPERATIONS.filter(
      (op) => /\{(dropId|orderId)\}/.test(op) && !declared(op, 404) && !op.includes(" /awards/"),
    );
    const outside: Outside[] = [
      ...[...WRITES].map((op): Outside => [
        `${op} without a key`,
        call(op, ids, { body: bodyFor(op) }),
        422,
        "VALIDATION",
      ]),
      ...withUnknownId.map((op): Outside => [
        `${op} for an unknown id`,
        call(op, { ...ids, dropId: UNKNOWN }, { key: newIdempotencyKey(), body: bodyFor(op) }),
        404,
        "NOT_FOUND",
      ]),
      ...(
        [
          "GET /awards/{dropId}",
          "POST /awards/{dropId}/claim",
          "POST /awards/{dropId}/callback",
        ] as const
      ).map((op): Outside => [
        `${op} for an unknown id`,
        call(op, { ...ids, dropId: UNKNOWN }, { key: newIdempotencyKey(), body: bodyFor(op) }),
        403,
        "FORBIDDEN",
      ]),
      ...(["POST /awards/{dropId}/claim", "POST /awards/{dropId}/callback"] as const).flatMap(
        (op): Outside[] => [
          [
            `${op} by someone who didn't win`,
            call(op, { dropId: lost }, { key: newIdempotencyKey(), body: bodyFor(op) }),
            403,
            "FORBIDDEN",
          ],
          [
            `${op} without a session`,
            call(
              op,
              { dropId: won },
              { key: newIdempotencyKey(), body: bodyFor(op), token: false },
            ),
            403,
            "FORBIDDEN",
          ],
        ],
      ),
      ...USER_OPERATIONS.filter((op) => !op.includes(" /auth/")).map((op): Outside => [
        `${op} with an expired session`,
        call(op, ids, { key: newIdempotencyKey(), body: bodyFor(op), token: "mock-access-0" }),
        401,
        "UNAUTHENTICATED",
      ]),
      ["GET /drops without a tab", call("GET /drops", {}), 422, "VALIDATION"],
      [
        "POST /wallet/topups with an unreadable body",
        async () =>
          fetch(`${MOCK_BASE_URL}/wallet/topups`, {
            method: "POST",
            headers: { "Idempotency-Key": newIdempotencyKey(), "Content-Type": "application/json" },
            body: "{",
          }),
        422,
        "VALIDATION",
      ],
      [
        "POST /wallet/topups in birr, not santim",
        call("POST /wallet/topups", {}, { key: newIdempotencyKey(), body: { amountSantim: 50 } }),
        422,
        "VALIDATION",
      ],
    ];
    // 0.3.0 declares 404 on join, leave, myDrop, bid and share, 0.7.0 on topupStatus, and 0.12.0 on bidLog, result
    // and logCsv (contract request 007): none is left. 0.11.0 answers award, claim and callback 403 instead.
    expect(withUnknownId).toHaveLength(0);
    for (const [name, request, status, code] of outside) {
      const response = await request();
      expect(response.status, name).toBe(status);
      expect(response.headers.get("content-type"), name).toBe("application/problem+json");
      const body = await response.json();
      checkSchema("Problem", body);
      expect(body.code, name).toBe(code);
    }
    // The same key with another body.
    const k = newIdempotencyKey();
    expect(
      (await call("POST /wallet/topups", {}, { key: k, body: { amountSantim: 10000 } })()).status,
    ).toBe(201);
    const reused = await call(
      "POST /wallet/topups",
      {},
      { key: k, body: { amountSantim: 20000 } },
    )();
    expect([reused.status, (await reused.json()).code]).toEqual([422, "VALIDATION"]);
  });
});

const REPLAY_KEY = idempotencyHeader(newIdempotencyKey());
const UNKNOWN = "00000000-0000-4000-8000-00000000dead";

// ---------------------------------------------------------------- overrides

const EXTRA_FIELDS = {
  INSUFFICIENT_FUNDS: "shortfallSantim",
  TOO_LATE: "lateByMs",
  ON_BREAK: "breakUntil",
} as const;
const coded = SCENARIO_NAMES.filter((name) => SCENARIOS[name].code !== null);
const network = SCENARIO_NAMES.filter((name) => SCENARIOS[name].status === "NETWORK");
const lostAnswers = SCENARIO_NAMES.filter((name) => SCENARIOS[name].status === "LOST");

describe("overrides", () => {
  it.each(
    coded.flatMap((name) =>
      SCENARIOS[name].statuses.map((status) => [name, status, SCENARIOS[name].code] as const),
    ),
  )("%s answers %d with code %s and validates", async (name: ScenarioName, status, code) => {
    const { op } = SCENARIOS[name];
    mock.use(name, status === SCENARIOS[name].status ? {} : { status });
    const response = await send(op);
    expect(response.status).toBe(status);
    const body = (await checkAnswer(op, response)) as Record<string, unknown>;
    expect(body.code).toBe(code);
    for (const [owner, field] of Object.entries(EXTRA_FIELDS)) {
      if (owner === code) expect(body[field], field).toBeDefined();
      else expect(body, field).not.toHaveProperty(field);
    }
  });

  it.each(network)("%s makes fetch reject (NETWORK)", async (name) => {
    const { op } = SCENARIOS[name];
    mock.use(name);
    const outcome = await REQUESTS[op](api).then(
      (result) => (result as { error?: unknown }).error,
      (error: unknown) => error,
    );
    expect(toProblem(outcome).code).toBe("NETWORK");
  });

  it.each(lostAnswers)(
    "%s carries out the write, then loses the answer (NETWORK)",
    async (name) => {
      const { op } = SCENARIOS[name];
      DEFAULT_STATE[op]?.();
      mock.use(name);
      const outcome = await REQUESTS[op](api).then(
        (result) => (result as { error?: unknown }).error,
        (error: unknown) => error,
      );
      expect(toProblem(outcome).code).toBe("NETWORK");
      const logged = mock.log.filter((entry) => entry.op === op).at(-1);
      expect(logged?.scenario).toBe(name);
      expect(logged?.status).toBeGreaterThanOrEqual(200);
      expect(logged?.status).toBeLessThan(300); // the server did it
    },
  );
});

describe("the mock's log (F23, security review SEC1)", () => {
  it("keeps no full phone number, OTP code or sign-up token from 0.13's phone login", async () => {
    for (const op of [
      "POST /auth/otp/request",
      "POST /auth/otp/verify",
      "POST /auth/signup",
    ] as const) {
      await REQUESTS[op](api);
    }
    const bodies = JSON.stringify(
      mock.log.filter((entry) => entry.op.startsWith("POST /auth/")).map((entry) => entry.body),
    );
    expect(bodies).not.toMatch(/\+251911234567|123456|mock-signup-token/);
    // 0.13.16: a claim's typed name is never kept either (security SEC2).
    await api.POST("/awards/{dropId}/claim", {
      params: { path: { dropId: won }, header: key() },
      body: { contactPhone: "+251911000042", recipientName: "Selam Tesfaye Abebe" },
    });
    expect(JSON.stringify(mock.log.map((entry) => entry.body))).not.toContain("Tesfaye Abebe");
    expect(bodies).toContain("+251 9•• ••• •67");
  });
});

// F25 AC 1: the mock's `/config` in each variant a test can set (each flag, `money.demo`, `minAppBuild`) is the contract's.
describe("GET /config's variants (F25)", () => {
  const FLAGS = ["otpLogin", "telebirrLogin", "topup", "paidBidding", "saferPlay"] as const;
  it.each(FLAGS)("flags.%s flipped validates, and the answer is the mock's state", async (flag) => {
    mock.db.config.flags[flag] = !mock.db.config.flags[flag];
    const response = await send("GET /config");
    await checkAnswer("GET /config", response.clone());
    expect((await response.json()).flags[flag]).toBe(mock.db.config.flags[flag]);
  });
  it("money.demo off and a higher minAppBuild validate", async () => {
    mock.db.config.money.demo = false;
    mock.db.config.minAppBuild = 2;
    const response = await send("GET /config");
    await checkAnswer("GET /config", response.clone());
    expect(await response.json()).toMatchObject({ money: { demo: false }, minAppBuild: 2 });
  });
  it("the default drop has the contract's five phases, the last a LAST at 0:10 from 60 min", async () => {
    const config = await (await send("GET /config")).json();
    expect(config.defaultDrop.phases.map((p: { kind: string }) => p.kind)).toEqual([
      "WARMUP",
      "HEATING",
      "HOT",
      "FINAL",
      "LAST",
    ]);
    expect(config.defaultDrop.phases.at(-1)).toEqual({ fromS: 3600, resetS: 10, kind: "LAST" });
  });
});

// F25 AC 1, 5, 6: the 0.13 fields the core loop's screens read, as served, are the contract's.
describe("the core loop's 0.13 fixtures (F25)", () => {
  const galaxyCode = dropCode(FIXTURE_IDS.galaxy);
  const byCode = (code: string) =>
    send("GET /drops/by-code/{code}", api, (c) =>
      c.GET("/drops/by-code/{code}", { params: { path: { code } } }),
    );

  it.each([
    ["the code as given", galaxyCode],
    ["lower case", galaxyCode.toLowerCase()],
    ["without DR-", galaxyCode.slice(3)],
    ["lower case without dr-", galaxyCode.slice(3).toLowerCase()],
    ["with Crockford's look-alikes (O for 0)", galaxyCode.replaceAll("0", "O")],
  ])("by-code finds the drop: %s", async (_, code) => {
    const response = await byCode(code);
    await checkAnswer("GET /drops/by-code/{code}", response.clone());
    expect(await response.json()).toMatchObject({ id: FIXTURE_IDS.galaxy, code: galaxyCode });
  });

  it.each(["DR-ZZZZZ", "DR-7K2Q", "GALAXY", "DR-U0000"])(
    "by-code %s is 404 NOT_FOUND",
    async (code) => {
      const response = await byCode(code);
      await checkAnswer("GET /drops/by-code/{code}", response.clone());
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({ code: "NOT_FOUND" });
    },
  );

  it.each(["live", "upcoming", "results"] as const)(
    "GET /drops?status=%s: every summary has its code, joinOpen and the product's category and images",
    async (status) => {
      const response = await send("GET /drops", api, (c) =>
        c.GET("/drops", { params: { query: { status } } }),
      );
      await checkAnswer("GET /drops", response.clone());
      const { items } = await response.json();
      expect(items.length).toBeGreaterThan(0);
      for (const item of items) {
        expect(item.code).toBe(dropCode(item.id));
        expect(typeof item.joinOpen).toBe("boolean");
        expect(item.postponedFromStartAt).toBeNull();
        expect(item.product).toMatchObject({
          category: expect.any(String),
          imageSmall: expect.stringMatching(/^https:/),
          imageMedium: expect.stringMatching(/^https:/),
          referencePriceSantim: expect.any(Number),
        });
      }
      // Joining is open for a live or upcoming drop past its opening, never for an ended one.
      expect(
        items.every((item: { joinOpen: boolean }) => item.joinOpen === (status !== "results")),
      ).toBe(true);
    },
  );

  it("every sample drop has its own code", () => {
    const codes = Object.values(mock.db.drops).map((drop) => drop.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("the live drop is a V2 drop: five named phases ending LAST at 0:10, no hard stop", async () => {
    const detail = await (
      await send("GET /drops/{dropId}", api, (c) =>
        c.GET("/drops/{dropId}", { params: { path: { dropId: FIXTURE_IDS.galaxy } } }),
      )
    ).json();
    expect(detail.phases.map((p: { kind: string }) => p.kind)).toEqual([
      "WARMUP",
      "HEATING",
      "HOT",
      "FINAL",
      "LAST",
    ]);
    expect(detail.phases.at(-1)).toEqual({ fromS: 3600, resetS: 10, kind: "LAST" });
    expect(detail.maxDurationS).toBeNull();
  });

  it.each([
    ["won", FIXTURE_IDS.won, "Selam_42"],
    ["lost", FIXTURE_IDS.lost, "Abel_77"],
    ["cancelled", FIXTURE_IDS.cancelled, null],
    ["no winner", FIXTURE_IDS.noWinner, null],
  ])("the %s result carries 0.13's fields and validates", async (_, dropId, winner) => {
    const response = await send("GET /drops/{dropId}/result", api, (c) =>
      c.GET("/drops/{dropId}/result", { params: { path: { dropId } } }),
    );
    await checkAnswer("GET /drops/{dropId}/result", response.clone());
    const result = await response.json();
    expect(result).toMatchObject({
      code: dropCode(dropId),
      endedAt: expect.any(String),
      bidderCount: expect.any(Number),
    });
    if (winner) {
      expect(result.winningBid).toMatchObject({ seq: result.totalBids, handle: winner });
      expect(result.winnerBidsUsed).toBeGreaterThan(0);
      expect(result.winnerSpentSantim).toBeGreaterThan(0);
    } else {
      expect(result).toMatchObject({
        winningBid: null,
        winnerBidsUsed: null,
        winnerSpentSantim: null,
      });
    }
  });

  it("the lost drop's winner used 6 bids: ETB 20 entry + ETB 2–10 = ETB 63", async () => {
    const result = await (
      await send("GET /drops/{dropId}/result", api, (c) =>
        c.GET("/drops/{dropId}/result", { params: { path: { dropId: FIXTURE_IDS.lost } } }),
      )
    ).json();
    expect(result).toMatchObject({ winnerBidsUsed: 6, winnerSpentSantim: 6300 });
  });

  it("the won result's winner figures are what the winner's own `mine` says", async () => {
    const result = await (
      await send("GET /drops/{dropId}/result", api, (c) =>
        c.GET("/drops/{dropId}/result", { params: { path: { dropId: FIXTURE_IDS.won } } }),
      )
    ).json();
    expect(result.winnerBidsUsed).toBe(result.mine.bidsUsed);
    expect(result.winnerSpentSantim).toBe(result.mine.spentSantim);
    // One bid, one time: the winning bid is her bid #2 in the ledger.
    mock.db.me.preferences.locale = "en";
    const { items } = await (await send("GET /wallet/ledger")).json();
    const bid2 = items.find(
      (row: { dropId: string; bidNumber?: number }) =>
        row.dropId === FIXTURE_IDS.won && row.bidNumber === 2,
    );
    expect(result.winningBid.acceptedAt).toBe(bid2.createdAt);
  });

  it("Me carries her own masked number, a phone login, stats, onboarding and the pending claim", async () => {
    const response = await send("GET /me");
    await checkAnswer("GET /me", response.clone());
    const me = await response.json();
    expect(me).toMatchObject({
      phoneMaskedOwn: "+251 9•• ••• 142",
      verification: "SMS",
      stats: { dropsJoined: 3, wins: 1 },
      onboarding: { dropJoined: true, checklistHidden: false },
      pendingClaim: {
        dropId: FIXTURE_IDS.won,
        code: dropCode(FIXTURE_IDS.won),
        status: "UNCLAIMED",
      },
      entryFeeAcknowledged: true,
      // The inbox's unread notices (F32a: the outbid and the prize).
      unreadNotifications: 2,
    });
  });

  it("every sample ledger row has its group; drop rows their code, product and reference", async () => {
    const response = await send("GET /wallet/ledger");
    await checkAnswer("GET /wallet/ledger", response.clone());
    const { items } = await response.json();
    for (const row of items) {
      expect(row.group, row.type).toBe(
        { TOPUP_CREDIT: "TOPUP", ENTRY_FEE_DEBIT: "ENTRY", BID_DEBIT: "BID" }[row.type as string],
      );
      if (row.type === "BID_DEBIT") {
        const short = dropCode(row.dropId).slice(3);
        expect(row.reference).toBe(`DRP-${short}-B${String(row.bidNumber).padStart(2, "0")}`);
      }
      if (row.type === "ENTRY_FEE_DEBIT")
        expect(row.reference).toBe(`DRP-${dropCode(row.dropId).slice(3)}-E`);
    }
  });

  it("a new phone account: the ETB 1,000 TEST_CREDIT row validates and the balance agrees", async () => {
    const account = createDemoAccount({ at: (ms) => new Date(Date.now() + ms).toISOString() });
    mock.db.wallet = { ...mock.db.wallet, ...account.wallet };
    mock.db.ledger = account.ledger;
    mock.db.me = account.me(mock.db.me);
    // A new account has won nothing: no claim behind `Me.pendingClaim` (derived from the claims since 0.13.26).
    for (const dropId of Object.keys(mock.db.claims)) delete mock.db.claims[dropId];
    const ledgerResponse = await send("GET /wallet/ledger");
    await checkAnswer("GET /wallet/ledger", ledgerResponse.clone());
    const walletResponse = await send("GET /wallet");
    await checkAnswer("GET /wallet", walletResponse.clone());
    const [{ items }, wallet] = [await ledgerResponse.json(), await walletResponse.json()];
    expect(items).toEqual([
      expect.objectContaining({
        type: "TEST_CREDIT",
        group: "TOPUP",
        amountSantim: 100_000, // ETB 1,000: drop-backend's sign-up default, the balance cap
        balanceAfterSantim: 100_000,
        // 0.13.12's pattern: a DEMO- tail is 6 upper-case hex characters.
        reference: expect.stringMatching(/^DEMO-[0-9A-F]{6}$/),
        dropId: null,
        label: "Demo money",
      }),
    ]);
    expect(wallet.balanceSantim).toBe(100_000);
    expect(DEMO_CREDIT_SANTIM).toBe(100_000);
    // A new account has spent nothing and joined nothing: Me agrees with the ledger.
    const me = await (await send("GET /me")).json();
    expect(me.limits).toMatchObject({ todaySpentSantim: 0, monthSpentSantim: 0 });
    expect(me).toMatchObject({
      stats: { dropsJoined: 0, wins: 0, monthWins: 0 },
      onboarding: { dropJoined: false },
      pendingClaim: null,
      entryFeeAcknowledged: false,
    });
  });

  it("after a sign-up (the mock's own new account): GET /me and GET /me/drops?tab=active validate (F12d C7)", async () => {
    const signedUp = await send("POST /auth/signup", anonymous);
    expect(signedUp.status).toBe(201);
    const me = await checkAnswer("GET /me", await send("GET /me"));
    expect(me).toMatchObject({ handle: "Abebe_7", consentRequired: false });
    const active = await checkAnswer("GET /me/drops", await send("GET /me/drops"));
    expect(active).toMatchObject({ items: [] });
  });
});

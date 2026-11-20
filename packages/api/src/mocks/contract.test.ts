// F01c AC 1: the mocks are contract-true. Every fixture, every handler's answer (in the states the mock can be
// in) and every override validates against the schema contracts/openapi.yaml declares for that operation and
// status; every user-facing operation has a handler. openapi-msw already checks the handlers at compile time;
// this checks what actually goes over the wire.
import { readFileSync } from "node:fs";
import { Ajv2020, type ValidateFunction } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { createApiClient, type ApiClient } from "../client";
import { idempotencyHeader, newIdempotencyKey } from "../idempotency";
import { ERROR_CODES, toProblem, unwrap, type ErrorCode } from "../problem";
import { FIXTURE_IDS, MOCK_BASE_URL } from "./index";
import { setupMockServer } from "./node";
import { OPERATIONS, USER_OPERATIONS, splitOperation, type UserOperation } from "./operations";
import { WRITES } from "./respond";
import { SCENARIOS, SCENARIO_NAMES, type ScenarioName } from "./scenarios";
import { ledgerEntry, myDropState } from "./store";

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
for (const keyword of ["example", "components", "paths"]) ajv.addKeyword(keyword);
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

/** Validates a value against `components.schemas.<name>`. */
function checkSchema(name: string, value: unknown) {
  const validate = validatorFor(pointer("components", "schemas", name));
  expect(validate(value), `${name}: ${errorsOf(validate)}`).toBe(true);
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
    contentType: contentType ?? null,
    schema: contentType ? pointer(...base, "content", contentType, "schema") : null,
  };
}

/** The answer is one the contract declares for this operation, and its body validates. */
async function checkAnswer(op: UserOperation, response: Response) {
  const spec = declared(op, response.status);
  expect(
    spec,
    `${op} answered ${response.status}, which the contract doesn't declare`,
  ).not.toBeNull();
  const text = await response.text();
  if (!spec?.contentType) {
    expect(text, `${op} ${response.status} must be empty`).toBe("");
    return null;
  }
  expect(response.headers.get("content-type")).toBe(spec.contentType);
  const body: unknown = spec.contentType.includes("json") ? JSON.parse(text) : text;
  const validate = validatorFor(spec.schema!);
  expect(validate(body), `${op} ${response.status}: ${errorsOf(validate)}`).toBe(true);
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

/** The request each operation's default answer is checked with (sample data, a happy path). */
const REQUESTS: Record<UserOperation, (client: ApiClient) => Promise<unknown>> = {
  "POST /auth/telebirr": (c) => c.POST("/auth/telebirr", { body: { authCode: "test-auth-code" } }),
  "POST /auth/refresh": (c) =>
    c.POST("/auth/refresh", { body: { refreshToken: "mock-refresh-1" } }),
  "GET /me": (c) => c.GET("/me"),
  "POST /me/consent": (c) =>
    c.POST("/me/consent", {
      params: { header: key() },
      body: { version: "2026-11-19", isAdult: true },
    }),
  "PATCH /me/preferences": (c) =>
    c.PATCH("/me/preferences", { params: { header: key() }, body: { smsReminders: true } }),
  "PUT /me/limits": (c) =>
    c.PUT("/me/limits", { params: { header: key() }, body: { dailyLimitSantim: 20000 } }),
  "POST /me/break": (c) =>
    c.POST("/me/break", { params: { header: key() }, body: { duration: "24h" } }),
  "GET /drops": (c) => c.GET("/drops", { params: { query: { status: "live" } } }),
  "GET /drops/{dropId}": (c) => c.GET("/drops/{dropId}", drop(galaxy)),
  "POST /drops/{dropId}/registrations": (c) =>
    c.POST("/drops/{dropId}/registrations", { params: { path: { dropId: lgTv }, header: key() } }),
  "DELETE /drops/{dropId}/registrations": (c) =>
    c.DELETE("/drops/{dropId}/registrations", {
      params: { path: { dropId: lgTv }, header: key() },
    }),
  "GET /drops/{dropId}/me": (c) => c.GET("/drops/{dropId}/me", drop(galaxy)),
  "POST /drops/{dropId}/bids": (c) =>
    c.POST("/drops/{dropId}/bids", {
      params: { path: { dropId: galaxy }, header: key() },
      body: { expectedBidNumber: 5, useFreeToken: false },
    }),
  "GET /drops/{dropId}/bids": (c) => c.GET("/drops/{dropId}/bids", drop(galaxy)),
  "GET /drops/{dropId}/result": (c) => c.GET("/drops/{dropId}/result", drop(won)),
  "GET /drops/{dropId}/share": (c) => c.GET("/drops/{dropId}/share", drop(galaxy)),
  "GET /wallet": (c) => c.GET("/wallet"),
  "GET /wallet/ledger": (c) => c.GET("/wallet/ledger"),
  "POST /wallet/topups": (c) =>
    c.POST("/wallet/topups", { params: { header: key() }, body: { amountSantim: 10000 } }),
  "GET /wallet/topups/{orderId}": async (c) => {
    const order = await unwrap(
      c.POST("/wallet/topups", { params: { header: key() }, body: { amountSantim: 10000 } }),
    );
    return c.GET("/wallet/topups/{orderId}", { params: { path: { orderId: order.id } } });
  },
  "POST /wallet/returns": (c) =>
    c.POST("/wallet/returns", { params: { header: key() }, body: { amountSantim: 5000 } }),
  "GET /awards/{dropId}": (c) => c.GET("/awards/{dropId}", drop(won)),
  "POST /awards/{dropId}/claim": (c) =>
    c.POST("/awards/{dropId}/claim", {
      params: { path: { dropId: won }, header: key() },
      body: { contactPhone: "+251912345142" },
    }),
  "POST /awards/{dropId}/callback": (c) =>
    c.POST("/awards/{dropId}/callback", { params: { path: { dropId: won }, header: key() } }),
  "POST /support/cases": (c) =>
    c.POST("/support/cases", {
      params: { header: key() },
      body: { category: "BID", dropId: galaxy, message: "My bid didn't show up." },
    }),
  "POST /live/ticket": (c) => c.POST("/live/ticket"),
  "GET /public/drops/{dropId}/log.csv": (c) =>
    c.GET("/public/drops/{dropId}/log.csv", { ...drop(galaxy), parseAs: "text" }),
  "GET /public/hash/daily/{date}": (c) =>
    c.GET("/public/hash/daily/{date}", { params: { path: { date: "2026-11-17" } } }),
};

/** Sends an operation's request and returns the raw answer it got. */
async function send(op: UserOperation, client: ApiClient = api, request = REQUESTS[op]) {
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
    const userFacing = contractOperations().filter((op) => !/ \/(admin|webhooks)\//.test(op));
    expect(userFacing).toHaveLength(28);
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
        const listed = (
          declared(op, Number(status))?.description.match(/\b[A-Z][A-Z_]{3,}\b/g) ?? []
        ).filter((word) => ERROR_CODES.includes(word as ErrorCode));
        // Where the contract lists the codes, ours are that list; on a bare Problem, one code its name implies.
        if (listed.length > 0)
          expect([...(errors[status] ?? [])].sort(), `${op} ${status}`).toEqual(listed.sort());
        else expect(errors[status], `${op} ${status}`).toHaveLength(1);
      }
    }
  });

  it("the writes that need an Idempotency-Key are exactly the operations whose contract requires one", () => {
    const required = USER_OPERATIONS.filter((op) =>
      (operationSpec(op).spec.parameters ?? []).some(
        (p) => p.$ref === "#/components/parameters/IdempotencyKey",
      ),
    );
    expect([...WRITES].sort()).toEqual(required.sort());
  });

  it("there is a scenario for every declared code and a NETWORK one per operation", () => {
    const coded = USER_OPERATIONS.flatMap((op) =>
      Object.values(OPERATIONS[op].errors as Record<string, readonly string[]>)
        .flat()
        .map((code) => `${OPERATIONS[op].alias}:${code}`),
    );
    expect(coded).toHaveLength(27);
    const network = USER_OPERATIONS.map((op) => `${OPERATIONS[op].alias}:NETWORK`);
    expect([...SCENARIO_NAMES].sort()).toEqual([...coded, ...network].sort());
  });
});

// ---------------------------------------------------------------- fixtures

describe("fixtures", () => {
  const { db } = mock;
  const rows: [string, string, unknown][] = [
    ["Me", "Me", db.me],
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
  const bidBody = (expectedBidNumber: number, useFreeToken = false) => ({
    expectedBidNumber,
    useFreeToken,
  });
  const bidOn =
    (dropId: string, expected: number, free = false) =>
    (c: ApiClient) =>
      c.POST("/drops/{dropId}/bids", {
        params: { path: { dropId }, header: key() },
        body: bidBody(expected, free),
      });
  const joinOn =
    (dropId: string, header = key()) =>
    (c: ApiClient) =>
      c.POST("/drops/{dropId}/registrations", { params: { path: { dropId }, header } });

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
    [
      "join: already joined, another key",
      () => {},
      "POST /drops/{dropId}/registrations",
      joinOn(galaxy),
      200,
      null,
    ],
    [
      "join: replay of the same key",
      () => joinOn(lgTv, REPLAY_KEY)(api),
      "POST /drops/{dropId}/registrations",
      joinOn(lgTv, REPLAY_KEY),
      200,
      null,
    ],
    [
      "leave: entry fee paid",
      () => {},
      "DELETE /drops/{dropId}/registrations",
      (c) =>
        c.DELETE("/drops/{dropId}/registrations", {
          params: { path: { dropId: galaxy }, header: key() },
        }),
      409,
      "CANNOT_LEAVE_PAID",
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
      "bid: with a free token",
      () => {},
      "POST /drops/{dropId}/bids",
      bidOn(galaxy, 5, true),
      201,
      null,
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
      "return: more than is refundable",
      () => {},
      "POST /wallet/returns",
      (c) => c.POST("/wallet/returns", { params: { header: key() }, body: { amountSantim: 8600 } }),
      409,
      "INSUFFICIENT_REFUNDABLE",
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
      (c) => c.GET("/drops/{dropId}", drop(lgTv)),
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
      200,
      null,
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
      () => {},
      "PUT /me/limits",
      (c) =>
        c.PUT("/me/limits", {
          params: { header: key() },
          body: { dailyLimitSantim: 50000, monthlyLimitSantim: 300000 },
        }),
      200,
      null,
    ],
    [
      "break: self-exclusion, 6 months",
      () => {},
      "POST /me/break",
      (c) => c.POST("/me/break", { params: { header: key() }, body: { duration: "6m" } }),
      200,
      null,
    ],
    [
      "ledger: in English",
      () => void (mock.db.me.preferences.locale = "en"),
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
    const client = _ === "detail: anonymous" ? anonymous : api;
    const response = await send(op, client, request);
    expect(response.status).toBe(status);
    const body = (await checkAnswer(op, response)) as { code?: string } | null;
    if (code) expect(body?.code).toBe(code);
  });

  it("answers outside the contract are problems with a contract code: only a missing key, an unknown id, or a claim by someone else", async () => {
    const outside: [string, () => Promise<Response>, number, ErrorCode][] = [
      [
        "no Idempotency-Key",
        () => fetch(`${MOCK_BASE_URL}/drops/${lgTv}/registrations`, { method: "POST" }),
        400,
        "VALIDATION",
      ],
      ...(["me", "bids", "result", "share"] as const).map(
        (tail) =>
          [
            `unknown drop: ${tail}`,
            () => fetch(`${MOCK_BASE_URL}/drops/${UNKNOWN}/${tail}`),
            404,
            "NOT_FOUND",
          ] as [string, () => Promise<Response>, number, ErrorCode],
      ),
      ["unknown order", () => fetch(`${MOCK_BASE_URL}/wallet/topups/${UNKNOWN}`), 404, "NOT_FOUND"],
      [
        "claim by someone else",
        () =>
          fetch(`${MOCK_BASE_URL}/awards/${lost}/claim`, {
            method: "POST",
            headers: { "Idempotency-Key": newIdempotencyKey(), "Content-Type": "application/json" },
            body: JSON.stringify({ contactPhone: "+251912345142" }),
          }),
        403,
        "FORBIDDEN",
      ],
    ];
    for (const [name, request, status, code] of outside) {
      const response = await request();
      expect(response.status, name).toBe(status);
      expect(response.headers.get("content-type"), name).toBe("application/problem+json");
      const body = await response.json();
      checkSchema("Problem", body);
      expect(body.code, name).toBe(code);
    }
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
const network = SCENARIO_NAMES.filter((name) => SCENARIOS[name].code === null);

describe("overrides", () => {
  it.each(coded.map((name) => [name, SCENARIOS[name].status, SCENARIOS[name].code] as const))(
    "%s answers %d with code %s and validates",
    async (name: ScenarioName, status, code) => {
      const { op } = SCENARIOS[name];
      mock.use(name);
      const response = await send(op);
      expect(response.status).toBe(status);
      const body = (await checkAnswer(op, response)) as Record<string, unknown>;
      expect(body.code).toBe(code);
      for (const [owner, field] of Object.entries(EXTRA_FIELDS)) {
        if (owner === code) expect(body[field], field).toBeDefined();
        else expect(body, field).not.toHaveProperty(field);
      }
    },
  );

  it.each(network)("%s makes fetch reject (NETWORK)", async (name) => {
    const { op } = SCENARIOS[name];
    mock.use(name);
    const outcome = await REQUESTS[op](api).then(
      (result) => (result as { error?: unknown }).error,
      (error: unknown) => error,
    );
    expect(toProblem(outcome).code).toBe("NETWORK");
  });
});

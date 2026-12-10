import { randomInt, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { get as httpsGet } from "node:https";
import {
  devices,
  expect,
  test,
  type APIRequestContext,
  type BrowserContext,
  type Page,
  type WebSocketRoute,
} from "@playwright/test";
import type { Schemas } from "../packages/api/src";
import { cumulativeSpend, formatEtb } from "../packages/core-ts/src/index";
import type { Lobby, Snapshot } from "../packages/live/src/ws-types";
import { SMOKE_ORIGIN } from "../playwright.smoke.config";
import { MESSAGES } from "./routes";
import { isLocalBackend } from "./local-backend";
import { devCaPath, untrustable } from "./smoke-dev-ca.setup";
import { KEPT_STORAGE_KEY, SESSION_STORAGE_KEY } from "../apps/miniapp/src/lib/session-keys";

// F25's real-backend smoke (`pnpm smoke`, README § "Real-backend smoke"): the mini-app's live build against
// drop-backend running locally (contract 0.13.27 or later since F45's inbox rows, seeded with `make seed`). It proves the
// wiring the mocks can't: the app reads drop-backend's `/config` across CORS and lists its drops, a new phone account
// signs up with a code from drop-backend's SMS sink and gets its ETB 1,000 of demo money (B16a), logs in again, and
// joins a drop with it in the app's own screens: Detail, the join sheet, Pay, then You're in with the server's entry and
// balance (F27c), and renames itself in Me's sheet (F30c: the check, the 200, a replay, too soon, and the lock while in a
// live drop). The seed's winner claims their prize in the app (F32b: H4 with a KYC name, the claim's 200, H5, H6 with
// the mask). Sign-up, login and logout go through the app's own screens since F33 (a fresh number per run); later steps
// hand the app that session the way it keeps one (sessionStorage `drop.session`). F12e adds the journeys F12b asked for:
// a live join in the app with the entry and the most it can cost before the first bid; a bid back to lead; a cancelled
// drop's refunds (two dev admins, SMOKE_ADMIN_TOKENS) on the result, H1 and H2; and the win on the server's clock, then
// its claim in the app. F44 runs the live room itself on drop-backend's `DEV_TLS=1` gateway: the dev CA is trusted for
// the smoke's own requests (e2e/smoke-dev-ca.setup.ts) and for one browser context, the room's, which bids, is outbid,
// reconnects and sees the close; without that gateway the room's steps skip and the bids go through the API.
// Run it right after `make seed-drop`: the waits follow the server's deadlines (about 10 minutes). No fake balance,
// drop or bid.

const API = (process.env.SMOKE_API_BASE_URL ?? "http://localhost:8000/v1").replace(/\/+$/, "");
const SMS_SINK = (process.env.SMOKE_SMS_SINK_URL ?? "http://127.0.0.1:9091").replace(/\/+$/, "");

/** A fresh number per run (`+2519` and eight digits): drop-backend caps codes per number, so runs never share one. */
const PHONE = `+2519${String(randomInt(0, 100_000_000)).padStart(8, "0")}`;
/** E1's own number as its field shows it, grouped after +251 (`912 345 142`, F66a QA3; 02-rules §12). */
const grouped = (e164: string) => {
  const national = e164.slice(4);
  return `${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`;
};
/** The own number on the user's own screens: the contract's `phoneMaskedOwn` form (`+251 9•• ••• 142`, F66a D3). */
const ownMask = (e164: string) => `+251 ${e164[4]}•• ••• ${e164.slice(-3)}`;
/** Letters, then at most five digits (0.13.4's handle rule). */
const HANDLE = `Smoke${String(randomInt(0, 100_000)).padStart(5, "0")}`;
/** The rename's new handle (F30c): the same rule, never the sign-up one. */
const RENAMED = `Renamed${String(randomInt(0, 100_000)).padStart(5, "0")}`;

/** What the earlier steps learned, for the later ones (the steps run in order, `workers: 1`). */
const run: {
  consentVersion?: string;
  accessToken?: string;
  refreshToken?: string;
  /** The rename (F30c): when the next one is allowed, from its 200. */
  renamedChangeableAt?: string;
  /** The live drop the account joined in the app (F12e), for the rename's lock and the win. */
  liveDropId?: string;
  liveDropCode?: string;
  /** F31b's rival bid after the account in it; F12e's bid back then leads. */
  rivalBid?: boolean;
  /** F31b's rival, for F44's reconnect (its bid while the room is cut off). */
  rival?: {
    headers: { Authorization: string };
    handle: string;
    /** Its session, for a page signed in as the rival (F52: its H3). */
    session: { accessToken: string; refreshToken: string };
  };
  leads?: boolean;
  /** F12e's claim of the account's own award went through (F50's delivered step reads it). */
  claimed?: boolean;
  /** F12e's cancelled drop and what came back for it (F52's Finished tab reads both). */
  cancelledDropId?: string;
  cancelledRefundSantim?: number;
  /** The app's join (F27c): the drop, the key its tap sent and the 201's body. */
  join?: {
    dropId: string;
    key: string;
    /** What the tap sent: the tick's body goes only where the contract marks it built (B20). */
    body: unknown;
    result: Record<string, unknown> & { entryFeeSantim: number };
  };
} = {};
const auth = () => ({ Authorization: `Bearer ${run.accessToken}` });
/** An Idempotency-Key as the app makes one: a v4 UUID (rule 5). */
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/**
 * The app signed in as the new account, set once per tab, in the shape it keeps since F63: this tab's copy
 * (sessionStorage `drop.session`: the access token and the login) and the refresh token kept with that login
 * (localStorage `drop.refresh`). Each tab writes both, so a page shares no other account's kept token (review Q2).
 */
async function signedIn(
  page: Page,
  session: { accessToken?: string; refreshToken?: string } = {
    accessToken: run.accessToken,
    refreshToken: run.refreshToken,
  },
) {
  const login = `smoke-${randomUUID()}`;
  await page.addInitScript(
    ({ copy, kept, keys }) => {
      if (!window.sessionStorage.getItem(keys.session)) {
        window.sessionStorage.setItem(keys.session, copy);
        window.localStorage.setItem(keys.kept, kept);
      }
    },
    {
      keys: { session: SESSION_STORAGE_KEY, kept: KEPT_STORAGE_KEY }, // the app's own (F72, F12h review Q3)
      copy: JSON.stringify({ accessToken: session.accessToken, consentRequired: false, login }),
      kept: JSON.stringify({ refreshToken: session.refreshToken, login }),
    },
  );
}

/**
 * The live room's own browser context (F44): the only one that takes drop-backend's dev gateway certificate
 * (`ignoreHTTPSErrors`, plan D2), held from the gate to the close (D4). It lets through the gated gateway's sockets,
 * straight to the server, so the reconnect step can close one as a network drop would (D5), and this machine's https
 * only (review SEC3). Unset: the room's steps skip, for `roomSkipped`.
 */
let room:
  | {
      context: BrowserContext;
      page: Page;
      sockets: WebSocketRoute[];
      /** The gated gateway's origin, and the room's own session: F49's new pages in this context need both. */
      gateway: string;
      session: { accessToken?: string; refreshToken?: string };
      /** The gateway's close code of each routed socket (F49's 4409 step reads the room's). */
      serverCloses: Map<WebSocketRoute, number>;
    }
  | undefined;
let roomSkipped = "the gate step didn't run";

/**
 * Whether the room's steps can run on this drop-backend, or why not (plan D3). The smoke can't read drop-backend's env:
 * a `ws:` ticket, a dev CA missing or not limited to this machine, or a gateway certificate the dev CA alone doesn't
 * verify skips them. A `wss:` gateway elsewhere fails, and so does a gateway that doesn't answer while its tickets are
 * `wss:` (the room must never skip quietly: review Q4).
 */
async function roomGate(ticketUrl: string): Promise<string | null> {
  const gateway = new URL(ticketUrl);
  if (gateway.protocol !== "wss:") {
    return `drop-backend's gateway hands out ${gateway.protocol} tickets: run its stack with \`DEV_TLS=1 make dev\` for the room's steps`;
  }
  expect(
    isLocalBackend(ticketUrl),
    `a wss: gateway that isn't this machine (${gateway.host}): the dev CA is trusted for a local one only`,
  ).toBe(true);
  const ca = devCaPath();
  const refused = untrustable(ca);
  if (refused !== null) return refused;
  if (process.env.NODE_EXTRA_CA_CERTS !== ca) {
    return `NODE_EXTRA_CA_CERTS is ${process.env.NODE_EXTRA_CA_CERTS ?? "unset"}, not the dev CA at ${ca} (e2e/smoke-dev-ca.setup.ts sets it only when nothing else did)`;
  }
  // The gateway's certificate against the dev CA alone (review SEC5): any HTTP answer proves it.
  const failure = await new Promise<string | null>((resolve) => {
    const probe = httpsGet(
      {
        host: gateway.hostname,
        port: Number(gateway.port || 443),
        path: "/healthz",
        ca: readFileSync(ca),
      },
      (answer) => {
        answer.resume();
        resolve(null);
      },
    );
    probe.on("error", (error: NodeJS.ErrnoException) => resolve(error.code ?? error.message));
    probe.setTimeout(5_000, () =>
      probe.destroy(Object.assign(new Error("timeout"), { code: "ETIMEDOUT" })),
    );
  });
  if (failure === null) return null;
  if (/CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ERR_TLS/.test(failure)) {
    return `drop-backend's gateway certificate doesn't verify against the dev CA at ${ca} (${failure}): a new CA? its \`make dev\` says so`;
  }
  throw new Error(
    `drop-backend's gateway at ${gateway.host} doesn't answer (${failure}), though its tickets are wss:`,
  );
}

/**
 * How long a room page gets to open on drop-backend. A full run's earlier steps can spend the account's 30 tickets
 * this minute. The room's client then waits the 429's Retry-After (up to ~60 s, the window's rest) plus its own
 * backoff (1–30 s, `packages/live` client), which is the contract's way. Steps that wait for the room's bar allow for
 * it, and the step's own timeout is raised to match. The flake-triager found it on 8 Dec 2026: F49's and F44's room
 * steps failed by turns at 25 s and 15 s while the client was correctly waiting out a 429.
 */
const ROOM_OPENS_MS = 95_000;

/**
 * The account's ticket for the smoke's own socket. drop-backend allows about 30 a minute per user, and since F60 the
 * account's screens (Home's and Drops' live cards, signed in) take theirs too: a 429 waits its Retry-After and asks
 * again, at most four times, never a different answer.
 */
async function liveTicket(request: APIRequestContext) {
  for (let attempt = 0; ; attempt += 1) {
    const ticket = await request.post(`${API}/live/ticket`, { headers: auth() });
    if (ticket.status() !== 429 || attempt === 4) return ticket;
    // Seconds; an HTTP date (or nothing readable) waits the default 5 s, never 0 (review Q9).
    const said = Number(ticket.headers()["retry-after"] ?? "5");
    const wait = Number.isFinite(said) ? said : 5;
    await new Promise((resolve) => setTimeout(resolve, Math.min(Math.max(wait, 1), 20) * 1000));
  }
}

/**
 * The drop as drop-backend's gateway sends it (F44, plan D7): a ticket, a `sub`, its snapshot, over the smoke's own
 * wss: socket (Node trusts the dev CA: e2e/smoke-dev-ca.setup.ts). What the room shows is compared with it. A close, an
 * `error` or a `lobby` (not registered) rejects at once, saying which (review C1, L6).
 */
async function serverSnapshot(
  request: APIRequestContext,
  dropId: string,
): Promise<Snapshot & { arrivedAtMs: number }> {
  const ticket = await liveTicket(request);
  expect(ticket.status(), await ticket.text()).toBe(200);
  const { url } = (await ticket.json()) as { url: string };
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    const done = (outcome: () => void) => {
      clearTimeout(timer);
      socket.onclose = null;
      socket.close();
      outcome();
    };
    const timer = setTimeout(
      () => done(() => reject(new Error("no snapshot from drop-backend's gateway within 10 s"))),
      10_000,
    );
    socket.onopen = () => socket.send(JSON.stringify({ type: "sub", dropId }));
    socket.onclose = (event) =>
      done(() =>
        reject(new Error(`the gateway closed the smoke's socket: ${event.code} ${event.reason}`)),
      );
    socket.onmessage = (event) => {
      const message = JSON.parse(String(event.data)) as {
        type: string;
        dropId?: string;
        code?: string;
      };
      if (message.type === "error") {
        done(() => reject(new Error(`the gateway refused the sub: ${message.code}`)));
      } else if (message.type === "lobby" && message.dropId === dropId) {
        done(() =>
          reject(new Error("the gateway sent a lobby: the account isn't registered in the drop")),
        );
      } else if (message.type === "snapshot" && message.dropId === dropId) {
        // When it arrived, on this machine's clock: with its serverTime, the server's offset (F52 review L9).
        done(() => resolve({ ...(message as Snapshot), arrivedAtMs: Date.now() }));
      }
    };
  });
}

/** The gateway's lobby for a drop the account isn't in (F52: Detail before the live join). One ticket, one sub. */
async function serverLobby(request: APIRequestContext, dropId: string) {
  const ticket = await liveTicket(request);
  expect(ticket.status(), await ticket.text()).toBe(200);
  const { url } = (await ticket.json()) as { url: string };
  return new Promise<Lobby>((resolve, reject) => {
    const socket = new WebSocket(url);
    const done = (outcome: () => void) => {
      clearTimeout(timer);
      socket.onclose = null;
      socket.close();
      outcome();
    };
    const timer = setTimeout(
      () => done(() => reject(new Error("no lobby from drop-backend's gateway within 10 s"))),
      10_000,
    );
    socket.onopen = () => socket.send(JSON.stringify({ type: "sub", dropId }));
    socket.onclose = (event) =>
      done(() =>
        reject(new Error(`the gateway closed the smoke's socket: ${event.code} ${event.reason}`)),
      );
    socket.onmessage = (event) => {
      const message = JSON.parse(String(event.data)) as {
        type: string;
        dropId?: string;
        code?: string;
      };
      if (message.type === "error") {
        done(() => reject(new Error(`the gateway refused the sub: ${message.code}`)));
      } else if (message.type === "snapshot" && message.dropId === dropId) {
        done(() => reject(new Error("the gateway sent a snapshot: the account is in the drop")));
      } else if (message.type === "lobby" && message.dropId === dropId) {
        done(() => resolve(message as Lobby));
      }
    };
  });
}

/** The room's latest bids, newest first (its "Latest bids" section). */
const feedRows = (page: Page) =>
  page.getByRole("region", { name: MESSAGES.en.live.feedTitle }).getByRole("listitem");

/**
 * A bid tapped in the room (F44): the button at the drop's own fee for that bid; the request held before it reaches the
 * server (never its answer, plan D6) for well under the bid's decision ceiling (review L7), and meanwhile the room's lock,
 * no "You're leading", and the wallet chip and spend line as the server left them (rule 2); then the 201, the server's
 * balance on `/wallet` and in the chip, and its leading. Returns the 201, the tap's key and body, `/me` before it, and the
 * fee.
 */
async function bidInTheRoom(
  page: Page,
  request: APIRequestContext,
  dropId: string,
  state: "ready" | "back",
) {
  const copy = MESSAGES.en;
  const mine = (await (
    await request.get(`${API}/drops/${dropId}/me`, { headers: auth() })
  ).json()) as Schemas["MyDropState"];
  expect(mine.nextBidNumber).not.toBeNull();
  // The fee is the drop's own ladder at that bid (review M2), never `/me`'s word alone.
  const { ladderSantim } = (await (
    await request.get(`${API}/drops/${dropId}`)
  ).json()) as Schemas["DropDetail"];
  const fee = ladderSantim[mine.nextBidNumber! - 1]!;
  expect(mine.nextFeeSantim).toBe(fee);
  const before = await balanceOf(request);
  const { bid } = (await (await request.get(`${API}/config`)).json()) as {
    bid: { decisionCeilingMs: number };
  };
  const holdMs = Math.min(1_000, Math.floor(bid.decisionCeilingMs / 3));
  const button = page.locator("button[data-state]");
  await expect(button).toHaveAttribute("data-state", state, { timeout: 15_000 });
  await expect(button).toHaveText(
    (state === "ready" ? copy.live.bid : copy.live.bidBack).replace("{fee}", formatEtb(fee, "en")),
  );
  const chip = page.locator('header a[href="/me/wallet/"]');
  const spend = page.locator("p").filter({ hasText: / bids left · spent / });
  await expect(chip).toContainText(formatEtb(before, "en"));
  // The spend line shows once the room has the user (the server's `you` or its REST reads).
  await expect(spend.first()).toBeVisible();
  const spendBefore = await spend.first().textContent();
  const url = `${API}/drops/${dropId}/bids`;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(url, async (route) => {
    await gate;
    await route.continue();
  });
  try {
    const sent = page.waitForRequest((r) => r.method() === "POST" && r.url() === url);
    await button.click();
    const held = await sent;
    // The app's own body (use-bid.ts; rule 11): the number the server says is next, and paid.
    expect(held.postDataJSON()).toEqual({
      expectedBidNumber: mine.nextBidNumber,
      useFreeToken: false,
    });
    // Sent and not answered: locked, nothing says it leads, nothing taken off the balance (rule 2).
    await expect(button).toHaveAttribute("data-state", "sending");
    await expect(button).toHaveAttribute("aria-busy", "true");
    await expect(button).toHaveText(copy.live.loading);
    await page.waitForTimeout(holdMs);
    await expect(button).toHaveAttribute("data-state", "sending");
    await expect(page.getByText(copy.live.leading)).toHaveCount(0);
    await expect(chip).toContainText(formatEtb(before, "en"));
    expect(await spend.first().textContent()).toBe(spendBefore);
    release();
    const answer = await held.response();
    expect(answer?.status(), await answer?.text()).toBe(201);
    const body = (await answer!.json()) as Schemas["BidAccepted"];
    expect(body).toMatchObject({
      bidNumber: mine.nextBidNumber,
      feeSantim: fee,
      paidWith: "BALANCE",
      balanceAfterSantim: before - fee,
    });
    expect(await balanceOf(request)).toBe(before - fee);
    // The server's word: leading, its line, the account's row on top of the feed, and the balance after.
    await expect(button).toHaveAttribute("data-state", "leading");
    await expect(button).toHaveText(copy.live.leading);
    await expect(page.locator('[data-tone="leading"]')).toBeVisible();
    await expect(feedRows(page).first()).toHaveAttribute("data-you", "true");
    await expect(chip).toContainText(formatEtb(body.balanceAfterSantim, "en"));
    await expect(spend.first()).toContainText(formatEtb(mine.spentSantim + fee, "en"));
    return {
      body,
      key: held.headers()["idempotency-key"]!,
      sent: held.postDataJSON() as unknown,
      mine,
      fee,
    };
  } finally {
    release();
    await page.unroute(url);
  }
}

/** The new account's balance, as the server keeps it. */
const balanceOf = async (request: APIRequestContext) =>
  (
    (await (await request.get(`${API}/wallet`, { headers: auth() })).json()) as {
      balanceSantim: number;
    }
  ).balanceSantim;

/**
 * A drop's status for a poll, or "unreachable" while drop-backend's API reloads (its `make dev` runs uvicorn with
 * --reload, so a change there drops open connections): the poll keeps waiting instead of failing on one request.
 */
async function statusOf(request: APIRequestContext, dropId: string) {
  try {
    // The public read (GET /drops/{id} takes no token): an access token can expire during these waits (review L1).
    const answer = await request.get(`${API}/drops/${dropId}`);
    return answer.ok()
      ? ((await answer.json()) as { status: string }).status
      : `HTTP ${answer.status()}`;
  } catch {
    return "unreachable";
  }
}

/** A plural message's `one {…}` branch with its `#` (the app formats it with use-intl; the smoke reads the same copy). */
const oneOf = (icu: string, n: 1) => /\bone \{([^}]*)\}/.exec(icu)![1]!.replace("#", String(n));

/** Detail's players line from its own plural ("1 player", "1,284 players"), as use-intl formats `#` in English. */
const playersLine = (count: number) => {
  const icu = MESSAGES.en.dropDetail.players;
  return count === 1
    ? oneOf(icu, 1)
    : /other \{([^}]*)\}/.exec(icu)![1]!.replace("#", count.toLocaleString("en"));
};

/** Home's bell as the app names it for `count` unread ("Notifications, 2 new"), from the app's own copy. */
const bellName = (count: number) => {
  const icu = MESSAGES.en.common.bell;
  return count === 0
    ? /=0 \{([^}]*)\}/.exec(icu)![1]!
    : /other \{([^}]*)\}/.exec(icu)![1]!.replace("#", String(count));
};

type InboxRow = Schemas["Notification"];
/** The account's inbox (`GET /me/notifications`), newest first, with the unread count. */
async function inboxOf(request: APIRequestContext, headers: Record<string, string>) {
  const answer = await request.get(`${API}/me/notifications`, { headers });
  expect(answer.status(), await answer.text()).toBe(200);
  return (await answer.json()) as { items: InboxRow[]; unreadCount: number };
}

/** A notice of `type` about `dropId` in an inbox, once the server has written it (a few seconds after the event). */
async function rowOf(
  request: APIRequestContext,
  headers: Record<string, string>,
  type: InboxRow["type"],
  dropId: string,
) {
  let row: InboxRow | undefined;
  await expect
    .poll(
      async () => {
        row = (await inboxOf(request, headers)).items.find(
          (item) => item.type === type && item.dropId === dropId,
        );
        return row !== undefined;
      },
      {
        timeout: 30_000,
        intervals: [2_000],
        message: `no ${type} notice for the drop within 30 s`,
      },
    )
    .toBe(true);
  return row!;
}

/** A new access token for the run (they last 15 minutes; F12e's waits make the run longer). */
async function refreshTokens(request: APIRequestContext) {
  const refreshed = await request.post(`${API}/auth/refresh`, {
    data: { refreshToken: run.refreshToken },
  });
  expect(refreshed.status(), await refreshed.text()).toBe(200);
  const session = (await refreshed.json()) as { accessToken: string; refreshToken: string };
  run.accessToken = session.accessToken;
  run.refreshToken = session.refreshToken;
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  // It signs up random +2519… numbers: only ever against a drop-backend on this machine, never one that sends real SMS
  // (review SEC3).
  expect(isLocalBackend(API), `SMOKE_API_BASE_URL must be this machine's: ${API}`).toBe(true);
  const health = await request.get(`${API.replace(/\/v1$/, "")}/healthz`).catch(() => null);
  expect(
    health?.ok(),
    `drop-backend isn't answering at ${API}. Start it with \`CORS_ORIGINS=http://localhost:3000,http://localhost:3001,${SMOKE_ORIGIN} make dev\` in ../drop-backend.`,
  ).toBe(true);
  const sink = await request.get(`${SMS_SINK}/healthz`).catch(() => null);
  expect(
    sink?.ok(),
    `drop-backend's SMS sink isn't answering at ${SMS_SINK} (make dev starts it).`,
  ).toBe(true);
});

type SinkMessage = { to: string; text: string };

/** The SMS sink's messages now: the mark that `codeFor` reads what came after from. */
const sinkMessages = async (request: APIRequestContext) =>
  (await (await request.get(`${SMS_SINK}/messages`)).json()) as SinkMessage[];

/**
 * The messages that reached the sink after `before` was read. The sink keeps its last 200, so once full a count stops
 * moving (F47b): the old window is found again at the start of `after`, shifted by as many as were dropped.
 */
function arrivedSince(before: SinkMessage[], after: SinkMessage[]): SinkMessage[] {
  const was = before.map((message) => JSON.stringify(message));
  const now = after.map((message) => JSON.stringify(message));
  for (let dropped = 0; dropped <= was.length; dropped++) {
    const kept = was.length - dropped;
    if (kept <= now.length && was.slice(dropped).every((message, i) => now[i] === message)) {
      return after.slice(kept);
    }
  }
  return after;
}

/**
 * The code drop-backend's dev SMS sink got for `phone` after the `since` snapshot (see `arrivedSince`): never a real
 * SMS while the dev stack's sink is on.
 */
async function codeFor(
  request: APIRequestContext,
  phone: string,
  since: SinkMessage[],
): Promise<string> {
  let code: string | undefined;
  await expect
    .poll(
      async () => {
        const mine = arrivedSince(since, await sinkMessages(request)).filter((m) =>
          m.to.replace(/\D/g, "").endsWith(phone.slice(-9)),
        );
        code = mine.at(-1)?.text.match(/\b(\d{6})\b/)?.[1];
        return code;
      },
      {
        message: `no code reached the SMS sink for the number ending ${phone.slice(-3)}`,
        timeout: 10_000,
      },
    )
    .toMatch(/^\d{6}$/);
  return code!;
}

/**
 * Asks for a code and verifies it, as F33's screens will: one v4 key per verify. `skipWhenCapped`: a number past
 * drop-backend's daily code cap (429) skips the step instead of failing it (the seed winner's, shared by every run and
 * lane: F45 plan D3), so the run's later steps still go.
 */
async function verifyByPhone(
  request: APIRequestContext,
  phone = PHONE,
  { skipWhenCapped = false }: { skipWhenCapped?: boolean } = {},
) {
  const since = await sinkMessages(request);
  const asked = await request.post(`${API}/auth/otp/request`, {
    data: { phone, channel: "sms", locale: "en" },
  });
  if (skipWhenCapped && asked.status() === 429) {
    // Only the rate limit skips (an OTP_LOCKED or anything else fails on the 202 below, with its body).
    const problem = (await asked.json().catch(() => ({}))) as { code?: string };
    test.skip(
      problem.code === "RATE_LIMITED",
      `the seed winner's number is past drop-backend's code limit (RATE_LIMITED; Retry-After ${asked.headers()["retry-after"] ?? "?"} s): run again after it resets`,
    );
  }
  expect(asked.status(), await asked.text()).toBe(202);
  const code = await codeFor(request, phone, since);
  const verified = await request.post(`${API}/auth/otp/verify`, {
    headers: { "Idempotency-Key": randomUUID() },
    data: { phone, code },
  });
  expect(verified.status(), await verified.text()).toBe(200);
  return verified.json();
}

test("the live app reads drop-backend's /config at boot: phone login on, demo money", async ({
  page,
}) => {
  const config = page.waitForResponse((response) => response.url() === `${API}/config`);
  await page.goto("/");
  const answer = await config;
  expect(answer.status()).toBe(200);
  // The request left without a token (public) and came back across CORS to this origin.
  expect(answer.request().headers().authorization).toBeUndefined();
  expect(answer.headers()["access-control-allow-origin"]).toBe(SMOKE_ORIGIN);
  const body = await answer.json();
  expect(body.flags.otpLogin).toBe(true);
  console.log(
    `/config: flags ${JSON.stringify(body.flags)}, money ${JSON.stringify(body.money)}, minAppBuild ${body.minAppBuild}`,
  );
  run.consentVersion = body.consent.currentVersion;
});

test("the live app's Home lists drop-backend's drops", async ({ page }) => {
  // V2 Home reads several lists (live, upcoming…; F26a): every answer, whichever comes first or is empty.
  const answers: { search: string; status: number; items: { product: { name: string } }[] }[] = [];
  page.on("response", async (response) => {
    if (!response.url().startsWith(`${API}/drops?`)) return;
    const body = response.ok()
      ? ((await response.json()) as { items: { product: { name: string } }[] })
      : null;
    answers.push({
      search: new URL(response.url()).search,
      status: response.status(),
      items: body?.items ?? [],
    });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
  await expect.poll(() => answers.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(2);
  for (const { search, status, items } of answers) {
    console.log(`GET ${search}: ${status}, ${items.length} drop(s)`);
    expect(status, search).toBe(200);
  }
  const listed = answers.flatMap((answer) => answer.items);
  expect(listed.length, "no drops: seed drop-backend first (`make seed`, README)").toBeGreaterThan(
    0,
  );
  // The app shows what the server listed, on a visible element: the hero's slides off screen carry the name hidden (a
  // kit listed first is in the hero's kit slide; F91).
  await expect(
    page.getByText(listed[0]!.product.name).filter({ visible: true }).first(),
  ).toBeVisible();
});

// F92 (the owner's Version B, 7 Dec 2026; was F52's Starting soon): the Drops tab's Today and Later this week are GET
// /drops?status=upcoming's drops of the next seven Addis days (today to day 6), in start order; a later one waits. Ended
// drops are Winners' (Just ended reads /winners); Live now's clocks are F49's. By each card's own link, not the name every
// seed drop shares.
test("F92: the Drops tab on drop-backend — Today and Later this week list GET /drops?status=upcoming's drops of the next seven Addis days, by start", async ({
  page,
  request,
}) => {
  const upcoming = (
    (await (await request.get(`${API}/drops?status=upcoming`)).json()) as {
      items: { code: string; status: string; startAt: string }[];
    }
  ).items;
  const addisDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa" });
  const day = (ms: number) => Date.parse(`${addisDate.format(ms)}T00:00:00Z`) / 86_400_000;
  const week = upcoming
    .filter(
      ({ status, startAt }) =>
        status === "SCHEDULED" && day(Date.parse(startAt)) - day(Date.now()) <= 6,
    )
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))
    .map(({ code }) => code);
  test.skip(
    week.length === 0,
    "no upcoming drop this week on drop-backend: `make seed-drop` adds one",
  );
  await page.goto("/drops/");
  const cards = page.getByRole("article").filter({ has: page.locator('a[href*="code="]') });
  await expect(cards.first()).toBeVisible({ timeout: 15_000 });
  const shown = () =>
    cards.evaluateAll((nodes) =>
      nodes.map((node) =>
        new URL(
          node.querySelector('a[href*="code="]')!.getAttribute("href")!,
          location.href,
        ).searchParams.get("code"),
      ),
    );
  await expect
    .poll(async () => (await shown()).filter((code) => week.includes(code!)), { timeout: 15_000 })
    .toEqual(week);
  console.log(
    `F92 drops: Today and Later this week show the server's ${week.length} upcoming drop(s) of the next seven days, by start`,
  );
});

// The first listed drop (upcoming, live, then results; at most 30 read) whose product passes `has`: the list's cards
// carry no prize content, so each drop is read.
async function firstDropWith(
  request: APIRequestContext,
  has: (product: Schemas["Product"]) => boolean,
): Promise<Schemas["DropDetail"] | null> {
  const ids: string[] = [];
  for (const status of ["upcoming", "live", "results"]) {
    const listed = await request.get(`${API}/drops?status=${status}`);
    expect(listed.status()).toBe(200);
    ids.push(...((await listed.json()) as { items: { id: string }[] }).items.map(({ id }) => id));
  }
  for (const id of ids.slice(0, 30)) {
    const read = await request.get(`${API}/drops/${id}`);
    expect(read.status(), `GET /drops/${id}`).toBe(200); // a 429 or 404 says so (review Q5)
    const drop = (await read.json()) as Schemas["DropDetail"];
    if (has(drop.product)) return drop;
  }
  return null;
}

// F90b (0.13.45, B36, request 027): Detail draws a product's prize content as drop-backend serves it: the description
// with its line breaks, the key facts and the highlights in the admin's order, the specifications in the order received,
// and an upcoming drop's "N joined in the last hour" by the contract's launch-mode rule. On the first listed drop whose
// product has the content (`make seed` gives its seed phone and TV the board's content; a product made before 0.13.45
// has none). Public reads only, before any account step.
test("F90b: Detail on drop-backend — a product's prize content (0.13.45): the description, key facts, highlights, specs in the server's order, the joined line", async ({
  page,
  request,
}) => {
  const found = await firstDropWith(
    request,
    ({ kind, description, keyFacts, highlights }) =>
      kind === "PRODUCT" && !!description && keyFacts.length > 0 && highlights.length > 0,
  );
  test.skip(
    found === null,
    "no drop on drop-backend whose product has B36 content: `make seed` on a fresh database seeds it",
  );
  const drop = found!;
  const display = ((await (await request.get(`${API}/config`)).json()) as Schemas["Config"])
    .display;
  await page.goto(`/drop/?code=${drop.code}`);
  const description = page.getByTestId("description");
  await expect(description).toBeAttached({ timeout: 15_000 });
  expect(await description.textContent()).toBe(drop.product.description); // its \n kept, as text
  const facts = page.getByTestId("key-facts").getByRole("listitem");
  await expect(facts).toHaveCount(drop.product.keyFacts.length);
  for (const [at, fact] of drop.product.keyFacts.entries()) {
    await expect(facts.nth(at)).toHaveText(`${fact.value}${fact.label}`);
  }
  const highlights = page.getByTestId("highlights").getByRole("listitem");
  await expect(highlights).toHaveCount(drop.product.highlights.length);
  await expect(highlights.first()).toContainText(drop.product.highlights[0]!.title);
  const specs = Object.keys(drop.product.specs ?? {});
  if (specs.length > 0) {
    await expect(page.getByTestId("specs").locator("dt")).toHaveText(specs);
  }
  const joinedShows =
    drop.status === "SCHEDULED" &&
    drop.joinedLastHour > 0 &&
    (!display.launchMode || drop.registeredCount >= display.minPlayersToShow);
  await expect(page.getByTestId("joined")).toHaveCount(joinedShows ? 1 : 0);
  console.log(
    `F90b detail: ${drop.code} (${drop.status}) shows its description, ${drop.product.keyFacts.length} key facts, ${drop.product.highlights.length} highlights, ${specs.length} specs in order; joined line ${joinedShows ? "shown" : "hidden"} (joinedLastHour ${drop.joinedLastHour})`,
  );
});

// F90b, a business kit (0.13.45): each row's note and value (the row's total, never times its qty) as served, the
// server's Total value, the Start your business ideas in order, and no highlights. Public reads only.
test("F90b: Detail on drop-backend — a business kit's rows with their notes and values, Total value, Start your business (0.13.45)", async ({
  page,
  request,
}) => {
  const found = await firstDropWith(
    request,
    ({ kind, items, businessIdeas }) =>
      kind === "KIT" &&
      businessIdeas.length > 0 &&
      items.length > 0 &&
      items.every((item) => typeof item.valueSantim === "number"),
  );
  test.skip(found === null, "no business kit on drop-backend with B36 rows and ideas");
  const drop = found!;
  const { items, businessIdeas, referencePriceSantim, description } = drop.product;
  await page.goto(`/drop/?code=${drop.code}`);
  const rows = page.getByTestId("kit").getByRole("listitem");
  await expect(rows).toHaveCount(items.length, { timeout: 15_000 });
  for (const [at, item] of items.entries()) {
    const value = formatEtb(item.valueSantim!, "en");
    await expect(rows.nth(at)).toContainText(item.name);
    if (item.note) await expect(rows.nth(at)).toContainText(item.note);
    await expect(rows.nth(at)).toContainText(value);
    if (item.qty > 1) {
      await expect(rows.nth(at)).not.toContainText(formatEtb(item.valueSantim! * item.qty, "en"));
    }
  }
  if (referencePriceSantim !== null) {
    await expect(page.getByTestId("kit-total")).toContainText(
      formatEtb(referencePriceSantim, "en"),
    );
  }
  await expect(page.getByTestId("business").getByRole("listitem")).toHaveText(businessIdeas);
  await expect(page.getByTestId("highlights")).toHaveCount(0);
  if (description) {
    expect(await page.getByTestId("description").textContent()).toBe(description);
  }
  console.log(
    `F90b kit: ${drop.code} (${drop.status}) shows ${items.length} rows with notes and values (${items.map((item) => formatEtb(item.valueSantim!, "en")).join(" / ")}), Total value ${referencePriceSantim === null ? "none" : formatEtb(referencePriceSantim, "en")}, ${businessIdeas.length} business ideas, no highlights`,
  );
});

test("F26a: V2 Home on drop-backend — each card priced from the server's fee; no Your drops before a join; Recent winners from GET /winners (0.13.10)", async ({
  page,
  request,
}) => {
  const answers = new Map<string, { items: { entryFeeSantim: number; status: string }[] }>();
  page.on("response", async (response) => {
    const url = new URL(response.url());
    if (response.url().startsWith(`${API}/drops?`) && response.ok()) {
      answers.set(url.searchParams.get("status") ?? "", await response.json());
    }
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeAttached();
  await expect.poll(() => answers.size, { timeout: 15_000 }).toBeGreaterThanOrEqual(2);
  const live = answers.get("live")?.items ?? [];
  const upcoming = answers.get("upcoming")?.items ?? [];
  console.log(`Home: ${live.length} live, ${upcoming.length} upcoming from drop-backend`);
  if (upcoming.length > 0) {
    // A guest's Home (this tab has no session) says "Live & coming up" since V3 (F77); signed in, "Starting soon" (F83).
    const soon = page.getByRole("region", { name: /^(Starting soon|Live & coming up)/ });
    await expect(soon).toBeVisible();
    // Every Join on Home names its own drop's fee, from the server (rule 7).
    const fees = new Set(upcoming.map((drop) => formatEtb(drop.entryFeeSantim, "en")));
    const ctas = await soon.getByRole("link", { name: /^Join · ETB/ }).allTextContents();
    for (const cta of ctas)
      expect([...fees].some((fee) => cta.replace(/\s/g, " ").endsWith(fee))).toBe(true);
    console.log(`Starting soon CTAs: ${ctas.join(" | ")}`);
  }
  // Nothing joined yet in this tab (0.13.24 serves GET /me/drops; F30d's step lists a join): no section, no error.
  await expect(page.getByRole("region", { name: "Your drops" })).toHaveCount(0);
  // 0.13.10 (B23a) serves GET /winners: "They tapped last" shows its cards when the server has a won drop (the seed has
  // one), else "Our first winners will show here" (V3, F77).
  const winnersAnswer = await request.get(`${API}/winners`);
  expect(winnersAnswer.status()).toBe(200);
  const winners = (await winnersAnswer.json()) as { items: unknown[] };
  console.log(`GET /winners: ${winners.items.length} winner(s)`);
  const winnersRegion = page.getByRole("region", { name: "They tapped last" });
  await expect(winnersRegion).toHaveCount(1);
  await expect(
    winnersRegion.getByRole("link", { name: /Our first winners will show here/ }),
  ).toHaveCount(winners.items.length > 0 ? 0 : 1);
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
});

test("F29a: G4 the result V2 on drop-backend, public — the winner, what the win cost, How it was won from the latest bids", async ({
  page,
  request,
}) => {
  const winners = (await (await request.get(`${API}/winners`)).json()) as {
    items: { dropId: string; code: string }[];
  };
  test.skip(winners.items.length === 0, "no won drop on drop-backend: `make seed` has one");
  const { dropId, code: wonCode } = winners.items[0]!;
  const answer = await request.get(`${API}/drops/${dropId}/result`);
  expect(answer.status(), await answer.text()).toBe(200);
  const result = (await answer.json()) as {
    status: string;
    winnerHandle: string;
    winnerPhoneMask: string | null;
    winnerSpentSantim: number;
    winningBid: { seq: number } | null;
  };
  let latestStatus: number | null = null;
  let latestSeqs: number[] | null = null;
  page.on("response", async (response) => {
    if (!response.url().startsWith(`${API}/drops/${dropId}/bids?`)) return;
    latestStatus = response.status();
    if (response.ok()) {
      latestSeqs = ((await response.json()) as { items: { seq: number }[] }).items.map(
        (bid) => bid.seq,
      );
    }
  });
  // No session: the result is public, so the screen reads it as a spectator (no `mine`, no claim).
  await page.goto(`/drop/result/?code=${wonCode}`); // by its code (F41)
  await expect(page.getByRole("heading", { level: 1, name: "Result" })).toBeAttached();
  await expect(page.locator("[data-winner]")).toHaveText(`${result.winnerHandle} won`);
  await expect(page.locator("[data-won-for]")).toHaveText(
    formatEtb(result.winnerSpentSantim, "en"),
  );
  if (result.winnerPhoneMask === null) {
    await expect(page.getByText("Verified · number hidden")).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "How it was won" })).toBeVisible();
  if (result.winningBid) {
    await expect(page.locator('[data-beat="winning"]')).toContainText(result.winnerHandle);
    await expect.poll(() => latestStatus, { timeout: 10_000 }).toBe(200);
    // The rows as parsed (the status lands before the body: F29b's run caught the race).
    await expect.poll(() => latestSeqs !== null, { timeout: 10_000 }).toBe(true);
    // The newest first from drop-backend: with the bid just before the winning one, three beats (it, the winning one,
    // 0:00); without it (a one-bid drop), the winning one alone.
    const withBefore = latestSeqs!.includes(result.winningBid.seq - 1);
    await expect(page.locator("section ol > li")).toHaveCount(withBefore ? 3 : 1);
  }
  await expect(page.getByRole("link", { name: "Claim my prize" })).toHaveCount(0);
  console.log(
    `result of ${dropId}: ${result.status}, ${result.winnerHandle} won for ${result.winnerSpentSantim} santim; latest bids ${latestStatus} (seqs ${latestSeqs?.join(", ") ?? "none"})`,
  );
});

// F52 (D4 on drop-backend): a drop nobody bid in ends NO_WINNER (a seeded drop left alone makes one). Its public result
// says so: no winner, and the entry fees aren't refunded.
test("F52: a NO_WINNER result on drop-backend, public — nobody bid: no winner, and the entry fees aren't refunded", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en;
  const listed = (await (await request.get(`${API}/drops?status=results`)).json()) as {
    items: { code: string; status: string; product: { name: string } }[];
  };
  const none = listed.items.find((drop) => drop.status === "NO_WINNER");
  test.skip(
    !none,
    "no NO_WINNER drop on GET /drops?status=results's first page (a seeded drop nobody bids in makes one)",
  );
  await page.goto(`/drop/result/?code=${none!.code}`);
  await expect(page.getByText(copy.resultStates.noBody)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: copy.resultStates.noTitle })).toBeVisible();
  await expect(page.locator("[data-refund]")).toHaveCount(0); // no refund: entry fees stay paid
  await expect(page.getByText(copy.resultStates.winnerBadge, { exact: true })).toHaveCount(0);
  console.log(
    `F52 result: ${none!.code} (${none!.product.name}) ended NO_WINNER — nobody bid, no winner shown`,
  );
});

// F31a: a won drop's bid log on drop-backend, public — newest first by 50 (`order=desc`), the winning bid's card; and
// Winners, from `GET /winners`, the latest as the hero and a search by its code.
test("F31a: G5 the bid log and G3 Winners on drop-backend, public — the log newest first, the winner's card; the hero and a search by code", async ({
  page,
  request,
}) => {
  const winners = (await (await request.get(`${API}/winners`)).json()) as {
    items: { dropId: string; code: string; winnerHandle: string }[];
  };
  test.skip(winners.items.length === 0, "no won drop on drop-backend: `make seed` has one");
  const latest = winners.items[0]!;
  const result = (await (await request.get(`${API}/drops/${latest.dropId}/result`)).json()) as {
    winningBid: { seq: number } | null;
    totalBids: number;
  };
  const logReads: { query: URLSearchParams; status: number }[] = [];
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (url.pathname.endsWith(`/drops/${latest.dropId}/bids`)) {
      logReads.push({ query: url.searchParams, status: response.status() });
    }
  });
  await page.goto(`/drop/bids/?code=${latest.code}`);
  await expect(page.getByRole("heading", { level: 1, name: "Every bid" })).toBeVisible();
  await expect(page.locator("li[data-seq]").first()).toBeVisible();
  const shown = await page.locator("li[data-seq]").count();
  expect(shown).toBe(Math.min(50, result.totalBids));
  expect(logReads[0]).toMatchObject({ status: 200 });
  expect([logReads[0]!.query.get("order"), logReads[0]!.query.get("limit")]).toEqual([
    "desc",
    "50",
  ]);
  if (result.winningBid) {
    await expect(
      page.locator(`li[data-winner][data-seq="${result.winningBid.seq}"]`),
    ).toContainText(latest.winnerHandle);
  }
  await page.goto("/winners/");
  await expect(page.locator("[data-hero]")).toContainText(latest.code);
  // A search by an earlier winner's code (the latest's when there's one winner): the screen shows the answer, that
  // winner as the hero and no other row (review Q8).
  const target = winners.items[1] ?? latest;
  await page.getByRole("searchbox", { name: "Search by prize or code" }).fill(target.code);
  await page.waitForResponse((response) =>
    response.url().includes(`q=${encodeURIComponent(target.code)}`),
  );
  await expect(page.locator("[data-hero]")).toContainText(target.code);
  await expect(page.locator("[data-hero]")).toContainText(target.winnerHandle);
  await expect(page.locator("[data-winner-row]")).toHaveCount(0);
});

/**
 * The sign-in sheet (F79) for `phone` (the old /login/ link opens it), Send code, then the code step with the code
 * drop-backend's SMS sink got: the app's own phone login.
 */
async function logInInTheApp(
  page: import("@playwright/test").Page,
  request: APIRequestContext,
  phone = PHONE,
) {
  const copy = MESSAGES.en.auth.signIn;
  const since = await sinkMessages(request);
  await page.goto("/login/");
  await expect(page.getByRole("dialog", { name: copy.genTitle })).toBeVisible();
  await page.getByRole("textbox", { name: copy.phoneL }).fill(phone.slice(4));
  await page.getByRole("button", { name: copy.send }).click();
  await expect(page.getByRole("heading", { name: copy.cdTitle })).toBeVisible();
  // The user's own number only in its field while typed (rule 9): never in the URL.
  expect(page.url()).not.toContain(phone.slice(4));
  await page
    .getByRole("dialog")
    .getByRole("textbox")
    .fill(await codeFor(request, phone, since));
}

/**
 * The session the app keeps, once signed in: this tab's access token (sessionStorage `drop.session`, F02b) and the
 * refresh token kept between launches (localStorage `drop.refresh`, F63; a tab's copy has none of its own since).
 */
async function appSession(page: import("@playwright/test").Page) {
  await expect
    .poll(() => page.evaluate((key) => window.sessionStorage.getItem(key), SESSION_STORAGE_KEY))
    .not.toBeNull();
  // The app's own keys (F74, F12i review Q4: a renamed key can't pass this vacuously).
  const [copy, kept] = await page.evaluate(
    ([session, keep]) => [
      window.sessionStorage.getItem(session),
      window.localStorage.getItem(keep),
    ],
    [SESSION_STORAGE_KEY, KEPT_STORAGE_KEY] as const,
  );
  const tab = JSON.parse(copy!) as { accessToken: string; refreshToken?: string };
  const refreshToken =
    tab.refreshToken ??
    (JSON.parse(kept ?? "null") as { refreshToken: string } | null)?.refreshToken;
  expect(refreshToken, "no refresh token kept").toBeTruthy();
  return { accessToken: tab.accessToken, refreshToken: refreshToken! };
}

test("F33/F79: a new phone account signs up in the app's sign-in sheet — the number, the SMS code, the nickname and tick — with ETB 1,000 of demo money", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en.auth;
  await logInInTheApp(page, request);
  await expect(page.getByRole("dialog", { name: copy.signIn.nickTitle })).toBeVisible();
  await page.getByRole("textbox", { name: copy.nickL }).fill(HANDLE);
  // drop-backend's own check, with the sign-up token (F33 AC 5).
  await expect(page.getByText(copy.nickFree).first()).toBeVisible();
  await page.getByText(copy.signIn.age).click();
  await page.getByRole("button", { name: copy.signIn.create }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  const session = await appSession(page);
  const me = await request.get(`${API}/me`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  expect(me.status()).toBe(200);
  const profile = await me.json();
  expect(profile.handle).toBe(HANDLE);
  // Only the masked number comes back (rule 9).
  expect(JSON.stringify(profile)).not.toContain(PHONE.slice(4));
  const wallet = await request.get(`${API}/wallet`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  expect(wallet.status()).toBe(200);
  // 0.13.5 (B16a): a new account gets ETB 1,000 of demo money (the server's default, the balance cap) in one
  // TEST_CREDIT entry, where `/config` says demo money.
  expect(await wallet.json()).toMatchObject({ balanceSantim: 100_000 });
  const ledger = await request.get(`${API}/wallet/ledger`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  expect(ledger.status()).toBe(200);
  const { items } = (await ledger.json()) as { items: { type: string; amountSantim: number }[] };
  expect(items.map(({ type, amountSantim }) => ({ type, amountSantim }))).toEqual([
    { type: "TEST_CREDIT", amountSantim: 100_000 },
  ]);
  // F45 (0.13.27, B22f): the credit is in the inbox as soon as the sign-up answered: one DEMO_CREDIT row with the
  // ledger's amount and no drop, unread.
  const inbox = await inboxOf(request, { Authorization: `Bearer ${session.accessToken}` });
  const credits = inbox.items.filter((item) => item.type === "DEMO_CREDIT");
  expect(credits, JSON.stringify(inbox.items.map((item) => item.type))).toHaveLength(1);
  expect(credits[0]).toMatchObject({
    params: { amountSantim: items[0]!.amountSantim },
    dropId: null,
    dropCode: null,
    productName: null,
    readAt: null,
  });
  expect(inbox.unreadCount).toBe(1);
  // In the app: Home read afresh, its bell says the one unread row; H3 writes the row from its params (the server's
  // amount through formatEtb), and its link opens the history (H2) with the demo money, never a drop.
  const notices = MESSAGES.en.notifications;
  await page.reload();
  await expect(page.getByRole("link", { name: bellName(1) })).toBeVisible();
  await page.goto("/me/notifications/");
  const demoRow = page.getByRole("link").filter({
    hasText: notices.demo.replace("{amount}", formatEtb(items[0]!.amountSantim, "en")),
  });
  await expect(demoRow).toHaveCount(1);
  await expect(demoRow).toContainText(notices.demoSub);
  await expect(demoRow).toContainText(notices.unread);
  await expect(demoRow).toHaveAttribute("href", /^\/me\/transactions\/\?group=TOPUP$/);
  await demoRow.click();
  await expect(page).toHaveURL(/\/me\/transactions\/\?group=TOPUP$/);
  const demoEntry = page.getByRole("listitem").filter({ hasText: MESSAGES.en.transactions.demo });
  await expect(demoEntry).toHaveCount(1);
  await expect(demoEntry).toContainText(
    MESSAGES.en.transactions.credit.replace("{amount}", formatEtb(items[0]!.amountSantim, "en")),
  );
  console.log(
    `signed up ${HANDLE} (${profile.phoneMasked}) in the app: ETB 1,000 of demo money, one TEST_CREDIT entry, one DEMO_CREDIT row`,
  );
});

test("F33: the same number logs in again in the app, then logs out from Me", async ({
  page,
  request,
}) => {
  await logInInTheApp(page, request);
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  const session = await appSession(page);
  run.accessToken = session.accessToken;
  run.refreshToken = session.refreshToken;
  const me = await request.get(`${API}/me`, { headers: auth() });
  expect(me.status()).toBe(200);
  expect((await me.json()).handle).toBe(HANDLE);

  // Log out in a second login's tab, so the session the later steps use stays live.
  const other = await page.context().browser()!.newPage();
  await logInInTheApp(other, request);
  const second = await appSession(other);
  await other.goto("/me/");
  await other.getByRole("button", { name: MESSAGES.en.me.logout }).click();
  await expect(other).toHaveURL(/\/\?sheet=signin&step=start/);
  expect(
    await other.evaluate((key) => window.sessionStorage.getItem(key), SESSION_STORAGE_KEY),
  ).toBeNull();
  // drop-backend ended that session: its refresh token no longer works.
  const refreshed = await request.post(`${API}/auth/refresh`, {
    data: { refreshToken: second.refreshToken },
  });
  expect(refreshed.status()).toBe(401);
  await other.close();
});

// F64 (0.13.35, B31): the anonymous answers of the public reads are shared for a few seconds, a request with a token
// gets a private one; the signed-in app sends its public reads without the token, so the server can share them.
test("F64: B31's shared answers — a token-less list read is public (s-maxage), one with a token no-store; the signed-in app's lists go without it", async ({
  page,
  request,
}) => {
  const shared = await request.get(`${API}/drops?status=upcoming`);
  expect(shared.status()).toBe(200);
  const sharedCache = shared.headers()["cache-control"] ?? "";
  expect(sharedCache, "B31: drop-backend's local main must include 0.13.35").toMatch(/\bpublic\b/);
  expect(sharedCache).toMatch(/\bs-maxage=\d+/);
  const own = await request.get(`${API}/drops?status=upcoming`, { headers: auth() });
  expect(own.status()).toBe(200);
  expect(own.headers()["cache-control"] ?? "").toMatch(/\bno-store\b/);
  const ownItems = (await own.json()).items as object[];
  const sharedItems = (await shared.json()).items as object[];
  // Only with a drop listed does the contrast say anything (review SEC2): seed-drop adds an upcoming one.
  expect(ownItems.length, "no upcoming drop: `make seed-drop` first").toBeGreaterThan(0);
  expect(sharedItems.length).toBeGreaterThan(0);
  expect(ownItems.every((drop) => "isRegistered" in drop)).toBe(true);
  expect(sharedItems.some((drop) => "isRegistered" in drop)).toBe(false);

  // Every header as sent (`allHeaders()`: `headers()` may leave security headers out, review SEC1).
  const sent: Promise<{ url: string; authorization: string | undefined }>[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith(`${API}/drops?`) || request.url().startsWith(`${API}/me/drops`)) {
      sent.push(
        request.allHeaders().then((headers) => ({
          url: request.url(),
          authorization: headers.authorization,
        })),
      );
    }
  });
  await signedIn(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeAttached();
  await expect.poll(() => sent.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(3);
  const requests = await Promise.all(sent);
  const lists = requests.filter((r) => r.url.startsWith(`${API}/drops?`));
  const mine = requests.filter((r) => r.url.startsWith(`${API}/me/drops`));
  expect(lists.length).toBeGreaterThanOrEqual(2);
  expect(lists.every((r) => r.authorization === undefined)).toBe(true);
  // The positive control: the user's own read carries the token, so the reading above can see one.
  expect(mine.length).toBeGreaterThan(0);
  expect(mine.every((r) => r.authorization?.startsWith("Bearer "))).toBe(true);
  console.log(`F64: shared ${sharedCache}; with a token ${own.headers()["cache-control"]}`);
});

test("F30e: Me on drop-backend (0.13.26) — the new phone account's own mask and Verified by SMS; GET /me's four fields", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en;
  const me = await request.get(`${API}/me`, { headers: auth() });
  expect(me.status()).toBe(200);
  const profile = await me.json();
  // The own mask: the number's first digit and its last 3 (O15), never the number (rule 9).
  expect(profile.phoneMaskedOwn).toBe(`+251 ${PHONE[4]}•• ••• ${PHONE.slice(-3)}`);
  expect(profile.verification).toBe("SMS"); // made by sign-up
  expect(profile.pendingClaim).toBeNull(); // nothing won yet
  // Never renamed: allowed now, the time of this answer (not in the future).
  expect(Date.parse(profile.handleChangeableAt)).toBeLessThanOrEqual(Date.now() + 60_000);
  expect(JSON.stringify(profile)).not.toContain(PHONE.slice(4));
  await page.addInitScript(
    ({ key, value }) => {
      if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
    },
    {
      key: SESSION_STORAGE_KEY,
      value: JSON.stringify({
        accessToken: run.accessToken,
        refreshToken: run.refreshToken,
        consentRequired: false,
      }),
    },
  );
  await page.goto("/me/");
  const card = page.locator("section").filter({ hasText: HANDLE }).first();
  await expect(card).toContainText(profile.phoneMaskedOwn.replaceAll(" ", "\u00a0"));
  await expect(card).toContainText(copy.me.verification);
  // No full number anywhere on Me, spaced or in local form (rule 9; review SEC1).
  expect(await page.locator("body").innerText()).not.toMatch(
    /\+?251\s?[79](?:\s?\d){8}|\b0[79](?:\s?\d){8}\b/,
  );
  console.log(`Me shows ${profile.phoneMaskedOwn} and "${copy.me.verification}" from drop-backend`);
});

// F52 (rule 12): phase 1 on drop-backend — /config's telebirr login, top-ups and safer play are off, and the app shows
// none of their entry points: welcome, Me, the limits route, the wallet, transactions.
test("F52: phase 1 on drop-backend — /config's telebirr login, top-ups and safer play off, and none of their entry points: welcome, Me, the limits route, the wallet, transactions", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en;
  const { flags } = (await (await request.get(`${API}/config`)).json()) as {
    flags: { telebirrLogin: boolean; topup: boolean; saferPlay: boolean };
  };
  const on = (["telebirrLogin", "topup", "saferPlay"] as const).filter((name) => flags[name]);
  test.skip(
    on.length > 0,
    `drop-backend's /config has phase 2 on (${on.join(", ")}): this step pins phase 1`,
  );
  // Each screen is read only once the app holds the server's /config: its built-in fallback is phase 1 too, so an absence
  // read before the answer would prove nothing (review Q1).
  const open = async (path: string) => {
    const read = page.waitForResponse(
      (answer) =>
        answer.url() === `${API}/config` && answer.request().method() === "GET" && answer.ok(),
    );
    await page.goto(path);
    await read;
  };
  // The sign-in sheet, signed out (the old A1 link opens it, F79): the phone login, never telebirr's.
  await open("/welcome/");
  await expect(page.getByRole("textbox", { name: copy.auth.signIn.phoneL })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole("button", { name: copy.auth.signIn.tb })).toHaveCount(0);
  // Signed in: Me without "Play safe" or My limits, and the limits route back to Me (F34b).
  await signedIn(page);
  await open("/me/");
  await expect(page.getByText(copy.wallet.demo).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(copy.me.gSafe)).toHaveCount(0);
  await expect(page.getByRole("link", { name: new RegExp(copy.me.limits) })).toHaveCount(0);
  await page.goto("/me/limits/");
  await expect(page).toHaveURL(/\/me\/$/, { timeout: 10_000 });
  // Transactions with no Top-ups chip, a `?group=TOPUP` link falling back to All (F34a review S5). The wallet isn't read:
  // it draws no top-up control in any phase (wallet-screen.tsx), so there is nothing there to pin (review M1).
  await open("/me/transactions/?group=TOPUP");
  const all = page.getByRole("button", { name: copy.transactions.chipAll });
  await expect(all).toBeVisible({ timeout: 15_000 });
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: copy.transactions.chipTopup })).toHaveCount(0);
  console.log(
    "F52 flags: phase 1 on the server's /config — no telebirr login, no safer play (the limits route goes to Me), no Top-ups in transactions",
  );
});

test("F30c: the new account renames itself in the app's sheet — the check, Save, the server's nickname on the card; a replay is the stored 200, and the next rename is too soon", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en;
  await page.addInitScript(
    ({ key, value }) => {
      if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
    },
    {
      key: SESSION_STORAGE_KEY,
      value: JSON.stringify({
        accessToken: run.accessToken,
        refreshToken: run.refreshToken,
        consentRequired: false,
      }),
    },
  );
  await page.goto("/me/?sheet=handle");
  const sheet = page.getByRole("dialog", { name: copy.me.nickTitle });
  const field = sheet.getByRole("textbox", { name: copy.auth.nickL });
  await expect(field).toHaveValue(HANDLE);
  await expect(field).toHaveAccessibleDescription(copy.me.nickSame);
  // drop-backend's check, with the session: free.
  const checked = page.waitForResponse(
    (r) => r.url().startsWith(`${API}/handles/check?`) && r.url().includes(RENAMED),
  );
  await field.fill(RENAMED);
  expect(await (await checked).json()).toEqual({ available: true, reason: null });
  await expect(field).toHaveAccessibleDescription(copy.auth.nickFree);
  const sent = page.waitForRequest((r) => r.method() === "PATCH" && r.url() === `${API}/me/handle`);
  await sheet.getByRole("button", { name: copy.me.nickSave }).click();
  const renamed = await (await sent).response();
  expect(renamed?.status(), await renamed?.text()).toBe(200);
  const key = (await sent).headers()["idempotency-key"]!;
  expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const answer = (await renamed!.json()) as { handle: string; handleChangeableAt: string };
  expect(answer.handle).toBe(RENAMED);
  // O13: the next change 30 days on the database clock (a fresh account renamed at once).
  const days = (Date.parse(answer.handleChangeableAt) - Date.now()) / 86_400_000;
  expect(days).toBeGreaterThan(29.9);
  expect(days).toBeLessThan(30.1);
  run.renamedChangeableAt = answer.handleChangeableAt;
  // The sheet closes with the toast, and the card shows the nickname `/me` now has.
  await expect(page.getByText(copy.me.nickSaved)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText(RENAMED, { exact: true })).toBeVisible();
  expect((await (await request.get(`${API}/me`, { headers: auth() })).json()).handle).toBe(RENAMED);

  // The same tap retried: the stored 200. The same key with another body would be 422, so this also proves the app sent
  // exactly `{handle}` (Playwright can't read a fetch Request's body). A new rename: too soon, with the same time.
  const replay = await request.patch(`${API}/me/handle`, {
    headers: { ...auth(), "Idempotency-Key": key },
    data: { handle: RENAMED },
  });
  expect(replay.status(), await replay.text()).toBe(200);
  expect(await replay.json()).toEqual(answer);
  const again = await request.patch(`${API}/me/handle`, {
    headers: { ...auth(), "Idempotency-Key": randomUUID() },
    data: { handle: `${RENAMED}x` },
  });
  expect(again.status(), await again.text()).toBe(409);
  expect(await again.json()).toMatchObject({
    code: "HANDLE_CHANGE_TOO_SOON",
    nextChangeAt: answer.handleChangeableAt,
  });
  // The check with the session: your own exact handle is TAKEN, a case-only change of it free (it would count).
  const check = async (handle: string) =>
    (
      await request.get(`${API}/handles/check?handle=${encodeURIComponent(handle)}`, {
        headers: auth(),
      })
    ).json();
  expect(await check(RENAMED)).toEqual({ available: false, reason: "TAKEN" });
  expect(await check(RENAMED.toLowerCase())).toEqual({ available: true, reason: null });
  console.log(
    `renamed ${HANDLE} → ${RENAMED} in the app; next change ${answer.handleChangeableAt}`,
  );
});

type Listed = {
  id: string;
  code: string;
  status: string;
  registrationOpensAt: string;
  entryFeeSantim: number;
  isRegistered?: boolean;
  product: { name: string };
};

/** The plural's `other` form of an ICU message, as Me's tiles show it ("Wins"). */
const icuOther = (message: string) => message.replace(/^.*other \{([^}]*)\}.*$/, "$1");
/** Me's two count tiles by their names: "7 Drops joined", "0 Wins", "1 Win" (review Q4: not a style class). */
const meTile = (page: Page, count: number, label: string) =>
  page.getByRole("link", { name: new RegExp(`^${count}\\s*${label}$`) });

// F47b (0.13.29, B22e): Me's stats and Home's Get started from drop-backend, before the new account's first join.
test("F47b: a fresh account on drop-backend (0.13.29) — GET /me's stats 0/0/0 and onboarding; Home's Get started; Me's tiles 0 and 0", async ({
  page,
  request,
}) => {
  expect(run.accessToken, "the sign-up step didn't run").toBeTruthy();
  const answer = await request.get(`${API}/me`, { headers: auth() });
  expect(answer.status()).toBe(200);
  const me = (await answer.json()) as Schemas["Me"];
  expect(
    me.stats,
    "drop-backend must serve 0.13.29's Me.stats (B22e): restart its `make dev` after merges",
  ).toEqual({ dropsJoined: 0, wins: 0, monthWins: 0 });
  expect(me.onboarding).toEqual({ dropJoined: false, checklistHidden: false });
  expect(me.preferences.homeChecklistHidden).toBe(false);
  await signedIn(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: MESSAGES.en.home.gsTitle })).toBeVisible({
    timeout: 15_000,
  });
  await page.goto("/me/");
  await expect(meTile(page, 0, MESSAGES.en.me.sDrops)).toBeVisible({ timeout: 15_000 });
  await expect(meTile(page, 0, icuOther(MESSAGES.en.me.sWins))).toBeVisible();
  console.log("A fresh account: stats 0/0/0, Get started on Home, Me's tiles 0 and 0");
});

// F81 (0.13.43–0.13.44, B34): the current poll, shared and token-less; the fresh account votes on Home through the app
// (the row's tap sends its key), the 201's choice on screen; a replay of the tap's key is the stored 201, another key
// 409 ALREADY_VOTED; GET /me's openPollChoice says the same. It needs a poll opened through the admin API (POST
// /admin/polls, then /open): without one the step says so and is skipped.
test("F81: the vote on drop-backend — the current poll token-less (s-maxage 30); a tap on Home sends the vote with its key, the 201's choice on screen; a replay is the stored 201, another key 409, /me's openPollChoice", async ({
  page,
  request,
}) => {
  expect(run.accessToken, "the sign-up step didn't run").toBeTruthy();
  const current = await request.get(`${API}/polls/current`);
  expect(current.status(), "drop-backend must serve 0.13.43's GET /polls/current (B34a)").toBe(200);
  expect(current.headers()["cache-control"]).toContain("s-maxage=30");
  const { poll } = (await current.json()) as { poll: Schemas["Poll"] | null };
  test.skip(
    poll === null,
    "no poll open on drop-backend: open one through the admin API (POST /admin/polls, then POST /admin/polls/{id}/open)",
  );
  const target = poll!.options[0]!;
  await signedIn(page);
  const read = page.waitForRequest(
    (r) => r.method() === "GET" && r.url() === `${API}/polls/current`,
  );
  await page.goto("/");
  // The app's own read goes without the token (the contract: the shared copy).
  expect((await read).headers().authorization).toBeUndefined();
  const vote = page.getByRole("region", { name: MESSAGES.en.home.voteT });
  await expect(vote).toBeVisible({ timeout: 15_000 });
  // Before the vote: "Tap a prize to vote · N votes so far", no percents.
  await expect(vote).toContainText(MESSAGES.en.home.voteNow.split(" · ")[0]!);
  const url = `${API}/polls/${poll!.id}/votes`;
  const sent = page.waitForRequest((r) => r.method() === "POST" && r.url() === url);
  await vote.getByRole("button").nth(0).click();
  const voted = await (await sent).response();
  expect(voted?.status(), await voted?.text()).toBe(201);
  const key = (await sent).headers()["idempotency-key"]!;
  expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  // Chromium doesn't always show Playwright a fetch's body (as the join's steps found): checked when it does; the 201's
  // choice is the server's word for the option sent either way.
  const body = { optionId: target.id };
  if ((await sent).postData() !== null) expect((await sent).postDataJSON()).toEqual(body);
  const answer = (await voted!.json()) as { poll: Schemas["Poll"]; choice: Schemas["PollChoice"] };
  expect(answer.choice).toEqual({ pollId: poll!.id, optionId: target.id });
  await expect(vote).toContainText(MESSAGES.en.home.voted.replace("{label}", target.label));
  await expect(vote.getByRole("button")).toHaveCount(0);
  // The same key and body: the stored 201 (its totals as they were then). Another key: 409, the first choice stands.
  const replay = await request.post(url, {
    headers: { ...auth(), "Idempotency-Key": key },
    data: body,
  });
  expect(replay.status(), await replay.text()).toBe(201);
  expect(await replay.json()).toEqual(answer);
  const again = await request.post(url, {
    headers: { ...auth(), "Idempotency-Key": randomUUID() },
    data: { optionId: poll!.options[1]!.id },
  });
  expect(again.status(), await again.text()).toBe(409);
  expect((await again.json()).code).toBe("ALREADY_VOTED");
  const me = (await (await request.get(`${API}/me`, { headers: auth() })).json()) as Schemas["Me"];
  expect(me.openPollChoice).toEqual(answer.choice);
  console.log(
    `F81 vote: ${target.label} in poll ${poll!.id} (${answer.poll.totalVotes} votes now); the replay the stored 201, another key 409`,
  );
});
// F63 (the owner's "Stay signed in"): the account's refresh token is kept on the phone, so a new page in the same
// browser is signed in after one silent refresh, with no SMS code. Its rotated tokens are the run's from here on (the
// one it sent is spent: drop-backend allows no reuse).
test("F63: a new page in the same browser stays signed in — one silent POST /auth/refresh, no SMS code", async ({
  page,
  context,
}) => {
  const copy = MESSAGES.en;
  await signedIn(page);
  await page.goto("/me/");
  await expect(page.getByRole("button", { name: copy.me.logout })).toBeVisible();
  // The live build keeps the refresh token with its login (signedIn seeds that shape).
  await expect
    .poll(() => page.evaluate((key) => window.localStorage.getItem(key), KEPT_STORAGE_KEY))
    .not.toBeNull();
  const next = await context.newPage();
  const auth: string[] = [];
  next.on("response", (answer) => {
    if (answer.url().startsWith(`${API}/auth/`)) {
      auth.push(
        `${answer.request().method()} ${new URL(answer.url()).pathname} ${answer.status()}`,
      );
    }
  });
  await next.goto("/me/");
  await expect(next.getByRole("button", { name: copy.me.logout })).toBeVisible();
  expect(auth).toEqual(["POST /v1/auth/refresh 200"]);
  const rotated = await appSession(next);
  expect(rotated.refreshToken).not.toBe(run.refreshToken);
  run.accessToken = rotated.accessToken;
  run.refreshToken = rotated.refreshToken;
  console.log("F63: a new page signed in after one refresh, no SMS code; the run's tokens rotated");
  await next.close();
});

// F68 (0.13.37, B16g): a refresh whose answer is lost after the server rotated is retried once, at once, with the same
// token, and the server accepts it within its 30 s window: the launch stays signed in, no SMS code.
test("F68: a launch whose refresh answer is lost retries once with the same token and stays signed in (0.13.37)", async ({
  page,
  context,
}) => {
  const copy = MESSAGES.en;
  await signedIn(page);
  await page.goto("/me/");
  await expect(page.getByRole("button", { name: copy.me.logout })).toBeVisible();
  await expect
    .poll(() => page.evaluate((key) => window.localStorage.getItem(key), KEPT_STORAGE_KEY))
    .not.toBeNull();
  const next = await context.newPage();
  const sent: string[] = [];
  let lost = false;
  await next.route(`${API}/auth/refresh`, async (route) => {
    sent.push((route.request().postDataJSON() as { refreshToken: string }).refreshToken);
    if (lost) return route.continue();
    lost = true;
    await route.fetch(); // the server rotates the token...
    await route.abort("connectionreset"); // ...and its answer never reaches the app
  });
  const answers: string[] = [];
  next.on("response", (answer) => {
    if (answer.url() === `${API}/auth/refresh`) answers.push(String(answer.status()));
  });
  await next.goto("/me/");
  await expect(
    next.getByRole("button", { name: copy.me.logout }),
    "signed out after the lost answer: the running drop-backend must serve 0.13.37 (B16g, 7f66344)",
  ).toBeVisible({ timeout: 30_000 });
  expect(sent).toHaveLength(2);
  expect(sent[1] === sent[0], "the one retry sends the same token").toBe(true); // never printed (review note)
  expect(answers).toEqual(["200"]); // the retry's answer, kept
  const rotated = await appSession(next);
  run.accessToken = rotated.accessToken;
  run.refreshToken = rotated.refreshToken;
  console.log(
    "F68: the lost answer's retry signed the launch in with the same token; the run's tokens rotated",
  );
  await next.close();
});

/** An amount as the app writes it: "ETB 990", "ETB 1,250" (any space). */
/** An amount as the app writes it (core-ts `formatEtb`, any space), at the end of a row's text (review M2). */
const etbText = (santim: number) =>
  new RegExp(
    `${formatEtb(santim, "en")
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(" ", "\\s")}$`,
  );

test("F27c: the new account joins a drop in the app — Detail, the join sheet, Pay, You're in with the server's entry and balance", async ({
  page,
  request,
}) => {
  const upcoming = await request.get(`${API}/drops?status=upcoming`, { headers: auth() });
  expect(upcoming.status()).toBe(200);
  const open = ((await upcoming.json()).items as Listed[]).find(
    (drop) =>
      drop.status === "SCHEDULED" &&
      Date.parse(drop.registrationOpensAt) <= Date.now() &&
      drop.isRegistered === false,
  );
  expect(
    open,
    "no upcoming drop open for joining: seed drop-backend first (`make seed`, README)",
  ).toBeTruthy();
  // The app signed in as the new account: the session it keeps (phone login's screens are F33). Set once per tab.
  await page.addInitScript(
    ({ key, value }) => {
      if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
    },
    {
      key: SESSION_STORAGE_KEY,
      value: JSON.stringify({
        accessToken: run.accessToken,
        refreshToken: run.refreshToken,
        consentRequired: false,
      }),
    },
  );
  await page.goto(`/drop/?code=${open!.code}`); // by its code (F41)
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(open!.product.name);
  // The bar's Join and the sheet's Pay carry the server's fee (rule 7).
  const fee = formatEtb(open!.entryFeeSantim, "en");
  await page.getByRole("button", { name: `Join · ${fee}` }).click();
  const sheet = page.getByRole("dialog", { name: "Join this drop" });
  await expect(sheet).toBeVisible();
  // The one-time tick shows until the server records it (B20); Pay waits for it (review Q7: decided from `/me`).
  const me = await (await request.get(`${API}/me`, { headers: auth() })).json();
  const tick = sheet.getByRole("checkbox");
  if (me.entryFeeAcknowledged === true) {
    await expect(tick).toHaveCount(0);
  } else {
    await expect(tick).toBeVisible();
    await tick.check();
  }
  const sent = page.waitForRequest(
    (r) => r.method() === "POST" && r.url() === `${API}/drops/${open!.id}/registrations`,
  );
  await sheet.getByRole("button", { name: `Pay ${fee} & join` }).click();
  const joined = await (await sent).response();
  expect(joined?.status(), await joined?.text()).toBe(201);
  const key = (await sent).headers()["idempotency-key"]!;
  expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const result = await joined!.json();
  expect(result).toMatchObject({
    dropId: open!.id,
    entryFeeSantim: open!.entryFeeSantim,
    balanceAfterSantim: 100_000 - open!.entryFeeSantim,
  });
  const body = (await sent).postData() === null ? undefined : (await sent).postDataJSON();
  run.join = { dropId: open!.id, key, body, result };

  // You're in: the entry the server says was paid, and the balance from a wallet read made after it opened.
  await expect(page).toHaveURL(/\/drop\/joined\/\?(code|id)=/);
  await expect(page.getByRole("heading", { level: 1, name: "You're in!" })).toBeVisible();
  const wallet = await (await request.get(`${API}/wallet`, { headers: auth() })).json();
  expect(wallet.balanceSantim).toBe(100_000 - open!.entryFeeSantim);
  const row = (label: string) => page.getByText(label, { exact: true }).locator("..");
  await expect(row("Entry paid")).toHaveText(
    new RegExp(`^Entry paid.*${etbText(result.entryFeeSantim).source}`),
  );
  await expect(row("Balance now")).toHaveText(
    new RegExp(`^Balance now.*${etbText(wallet.balanceSantim).source}`),
  );
  // The account signed up with SMS reminders off: the sub says when it starts, no SMS promise.
  await expect(page.getByText(/^The drop starts .+\.$/)).toBeVisible();
  console.log(
    `joined ${open!.product.name} in the app for ${result.entryFeeSantim} santim; You're in shows balance ${wallet.balanceSantim} santim`,
  );
});

test("a replay of the app's join with its own key is the stored answer, and nothing more is charged", async ({
  request,
}) => {
  expect(run.join, "the app's join didn't run").toBeTruthy();
  const { dropId, key, body, result } = run.join!;
  // The same request as the tap, key and body: another body under the key is a 422, not the stored answer.
  const replay = await request.post(`${API}/drops/${dropId}/registrations`, {
    headers: { ...auth(), "Idempotency-Key": key },
    ...(body === undefined ? {} : { data: body }),
  });
  expect(replay.status(), await replay.text()).toBe(201);
  expect(await replay.json()).toEqual(result);
  const wallet = await (await request.get(`${API}/wallet`, { headers: auth() })).json();
  expect(wallet.balanceSantim).toBe(100_000 - result.entryFeeSantim);
  const detail = await (await request.get(`${API}/drops/${dropId}`, { headers: auth() })).json();
  expect(detail.isRegistered).toBe(true);
});

// F30d (0.13.24, B22b): the drop the app joined, on My drops (Active) from GET /me/drops, and on Home's Your drops.
test("F30d: My drops on drop-backend — the joined drop in Active from GET /me/drops (0.13.24), and on Home's Your drops", async ({
  page,
  request,
}) => {
  expect(run.join, "the app's join didn't run").toBeTruthy();
  const answer = await request.get(`${API}/me/drops?tab=active`, { headers: auth() });
  expect(
    answer.status(),
    "drop-backend must serve GET /me/drops (B22b, 0.13.24): restart its `make dev` after merges",
  ).toBe(200);
  const rows = (await answer.json()).items as {
    dropId: string;
    product: { name: string; image: string };
  }[];
  const row = rows.find((item) => item.dropId === run.join!.dropId);
  expect(row, "the joined drop isn't in the Active tab").toBeTruthy();
  expect(row!.product.image).toMatch(/^https?:\/\//); // request 021
  await page.addInitScript(
    ({ key, value }) => {
      if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
    },
    {
      key: SESSION_STORAGE_KEY,
      value: JSON.stringify({
        accessToken: run.accessToken,
        refreshToken: run.refreshToken,
        consentRequired: false,
      }),
    },
  );
  const name = new RegExp(row!.product.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  await page.goto("/me/drops/?tab=active");
  await expect(page.getByRole("link", { name })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Coming soon/)).toHaveCount(0);
  await page.goto("/");
  const yours = page.getByRole("region", { name: "Your drops" });
  await expect(yours).toBeVisible({ timeout: 15_000 });
  await expect(yours.getByRole("link", { name })).toBeVisible();
  console.log(`My drops (Active) and Your drops list ${row!.product.name} from GET /me/drops`);
});

// F47b: after the app's join (F27c), before F12e's live join makes it 2.
test("F47b: after its join (0.13.29) — GET /me's dropsJoined 1 and onboarding.dropJoined; Me's tile 1; Home's Get started gone", async ({
  page,
  request,
}) => {
  expect(run.join, "the app's join (F27c) didn't run").toBeTruthy();
  const read = await request.get(`${API}/me`, { headers: auth() });
  expect(read.status()).toBe(200);
  const me = (await read.json()) as Schemas["Me"];
  expect(me.stats).toMatchObject({ dropsJoined: 1, wins: 0 });
  expect(me.onboarding.dropJoined).toBe(true);
  await signedIn(page);
  await page.goto("/me/");
  await expect(meTile(page, 1, MESSAGES.en.me.sDrops)).toBeVisible({ timeout: 15_000 });
  // Home's card decides on GET /me (Your drops on GET /me/drops, in parallel): wait for the page's own /me answer and
  // for the page to settle, then assert the card's absence (review Q1). The card has no join row since F36.
  const meRead = page.waitForResponse(
    (r) => r.url() === `${API}/me` && r.request().method() === "GET",
  );
  await page.goto("/");
  // The page's own answer has come (its body may already be gone: the step's GET /me above says dropJoined).
  expect((await meRead).status()).toBe(200);
  await expect(page.getByRole("region", { name: "Your drops" })).toBeVisible({ timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { name: MESSAGES.en.home.gsTitle })).toHaveCount(0);
  console.log("After its join: dropsJoined 1, Me's tile 1, no Get started");
});

// F29b: the drop the app joined, in its waiting room — the entry the server says was paid and "covers N of M" from the
// server's balance, ladder and `maxBids` (REST; 0.13.16, F30c's sync, sends a SCHEDULED drop's socket lifecycle only). No
// socket opens on this page (drop-backend's dev tickets are `ws:`, which a live build refuses, or `wss:` with a dev
// certificate only the room's own context takes, F44): the countdown must wait for the server's clock, never fall back
// to the phone's (the socket's own path is the mock e2e's).
test("F29b: C5 the waiting room on drop-backend — Get ready from the server's numbers; no countdown from the phone's clock", async ({
  page,
  request,
}) => {
  expect(run.join, "the app's join didn't run").toBeTruthy();
  const { dropId, result } = run.join!;
  const detail = (await (
    await request.get(`${API}/drops/${dropId}`, { headers: auth() })
  ).json()) as { status: string; code: string; ladderSantim: number[]; entryFeeSantim: number };
  test.skip(detail.status !== "SCHEDULED", `the joined drop is ${detail.status} by now`);
  const mine = (await (
    await request.get(`${API}/drops/${dropId}/me`, { headers: auth() })
  ).json()) as { maxBids: number; spentSantim: number };
  const wallet = (await (await request.get(`${API}/wallet`, { headers: auth() })).json()) as {
    balanceSantim: number;
  };
  await page.addInitScript(
    ({ key, value }) => {
      if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
    },
    {
      key: SESSION_STORAGE_KEY,
      value: JSON.stringify({
        accessToken: run.accessToken,
        refreshToken: run.refreshToken,
        consentRequired: false,
      }),
    },
  );
  // The app asks for a live ticket it can't use: drop-backend's dev gateway hands out `ws:` tickets, which a live build
  // refuses (it takes wss: only, F12d SEC2), or, with DEV_TLS=1, `wss:` ones whose dev certificate this page doesn't
  // take (only the room's context does, F44). Either way the client asks again: after its second ticket, a placeholder means no fallback
  // to the phone's clock (asserted at first paint it would prove nothing: review Q6; F45 plan D2).
  let tickets = 0;
  page.on("response", (answer) => {
    // Tickets only: a refused call (401, 429, 503) isn't a ticket the client tried.
    if (
      answer.url() === `${API}/live/ticket` &&
      answer.request().method() === "POST" &&
      answer.ok()
    ) {
      tickets += 1;
    }
  });
  await page.goto(`/drop/wait/?code=${detail.code}`);
  await expect(page.getByRole("heading", { level: 1, name: "Waiting room" })).toBeVisible();
  await expect(page.locator('[data-row="entry"]')).toHaveText(etbText(result.entryFeeSantim));
  // N of M as the server's numbers make it: the most of the first M fees the balance pays for, in order.
  const fees = (k: number) =>
    cumulativeSpend({
      bidsUsed: k,
      entryFeeSantim: detail.entryFeeSantim,
      ladderSantim: detail.ladderSantim,
    }) - mine.spentSantim;
  let covered = 0;
  while (covered < mine.maxBids && fees(covered + 1) <= wallet.balanceSantim) covered += 1;
  await expect(page.locator('[data-row="cover"]')).toHaveText(
    new RegExp(`covers ${covered} of your ${mine.maxBids} bids$`),
  );
  // No server clock without the socket here: once a ticket failed, the boxes and the button keep their placeholder.
  await expect
    .poll(() => tickets, {
      timeout: 30_000,
      message:
        "the app never asked for a second ticket: did its first socket open? (this browser may trust drop-backend's dev certificate: F44)",
    })
    .toBeGreaterThanOrEqual(2);
  await expect(page.locator("[data-start-boxes]")).toHaveAttribute(
    "data-start-boxes",
    "placeholder",
  );
  await expect(page.getByRole("button", { name: /^Starts in –:––$/ })).toBeVisible();
  console.log(
    `waiting room of ${detail.code}: covers ${covered} of ${mine.maxBids} with ${wallet.balanceSantim} santim`,
  );
});

// F44 (B27c): the live room over wss. drop-backend's `DEV_TLS=1 make dev` gateway hands out wss: tickets signed by a dev
// CA. The smoke trusts it for its own requests (e2e/smoke-dev-ca.setup.ts) and for one browser context, the room's
// (`ignoreHTTPSErrors`), for a gateway on this machine only (plan D2, D3; `roomGate`). Without it the room's steps skip
// saying why, and the journeys keep their API bids.
test("F44: drop-backend's live gateway over wss — the dev CA for the smoke's requests and the room's own context, a gateway on this machine only", async ({
  browser,
  request,
}) => {
  const answer = await request.post(`${API}/live/ticket`, { headers: auth() });
  expect(answer.status(), await answer.text()).toBe(200);
  const { url } = (await answer.json()) as { url: string };
  const reason = await roomGate(url);
  if (reason !== null) roomSkipped = reason;
  test.skip(reason !== null, reason ?? "");
  const gateway = new URL(url);
  // The room's own session (a login of the account's number): the smoke's refreshes rotate its own, never this one.
  const verified = await verifyByPhone(request);
  expect(verified.result).toBe("SIGNED_IN");
  const context = await browser.newContext({
    ...devices["Pixel 5"],
    viewport: { width: 360, height: 800 },
    baseURL: SMOKE_ORIGIN,
    ignoreHTTPSErrors: true,
  });
  // What this context may reach with any certificate (review SEC3): this machine's https, and the gated gateway's
  // sockets, straight through to the server (the reconnect step closes one, D5). Anything else is refused.
  await context.route(/^https:\/\//, (route) =>
    isLocalBackend(route.request().url()) ? route.continue() : route.abort(),
  );
  const sockets: WebSocketRoute[] = [];
  const serverCloses = new Map<WebSocketRoute, number>();
  await context.routeWebSocket(/.*/, (socket) => {
    if (new URL(socket.url()).origin !== gateway.origin) {
      void socket.close({ code: 1008, reason: "not the gated gateway" });
      return;
    }
    // The gateway's close code kept (F49: the room's 4409), and the close passed on to the page as Playwright would
    // without a handler (a reserved code, 1005 or 1006, can't be sent: the page sees a close without one).
    socket.connectToServer().onClose((code, reason) => {
      serverCloses.set(socket, code ?? 1005);
      const sendable = code !== undefined && code !== 1005 && code !== 1006;
      void socket.close(sendable ? { code, reason } : {}).catch(() => {});
    });
    sockets.push(socket);
  });
  const page = await context.newPage();
  await signedIn(page, verified.session);
  room = {
    context,
    page,
    sockets,
    gateway: gateway.origin,
    session: verified.session,
    serverCloses,
  };
  console.log(
    `the room's context takes drop-backend's gateway ${gateway.origin} (dev CA ${devCaPath()})`,
  );
});

test.afterAll(async () => {
  await room?.context.close();
});

/**
 * F49: a new page in the room's context, signed in as the room, its own sockets straight through to the gated gateway
 * only (a page's route comes before the context's, so they are this page's alone).
 */
async function roomPage() {
  const { context, gateway, session } = room!;
  const page = await context.newPage();
  const sockets: WebSocketRoute[] = [];
  await page.routeWebSocket(/.*/, (socket) => {
    if (new URL(socket.url()).origin !== gateway) {
      void socket.close({ code: 1008, reason: "not the gated gateway" });
      return;
    }
    socket.connectToServer();
    sockets.push(socket);
  });
  await signedIn(page, session);
  return { page, sockets };
}

/** F49: cut off as a dropped network would: the context offline, and the given open sockets closed (3000 for 1006). */
async function cutOff(context: BrowserContext, sockets: WebSocketRoute[]) {
  await context.setOffline(true);
  for (const socket of sockets) await socket.close({ code: 3000, reason: "network lost" });
}

/** A socket of the account's own, from Node (the dev CA through NODE_EXTRA_CA_CERTS), once it has opened or closed. */
async function openSocket(url: string) {
  const socket = new WebSocket(url);
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 5_000);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    socket.addEventListener("open", done, { once: true });
    socket.addEventListener("close", done, { once: true });
  });
  return socket;
}

// F49 (F43's scenario 11 on drop-backend): Home's and Drops' live cards follow the real gateway's lobby. Cut off, every
// live clock holds still, dimmed, under the offline banner; back online, the client's own retry and the gateway's lobby
// run them again. In the room's context (the gateway's certificate), before the account is in any live drop.
test("F49: Home's and Drops' live cards on drop-backend — cut off, every live clock frozen and dimmed under the offline banner; back online, running again", async () => {
  test.skip(!room, roomSkipped);
  test.setTimeout(150_000); // two paths, each up to ~77 s of waits
  const copy = MESSAGES.en;
  for (const path of ["/", "/drops/"]) {
    const { page, sockets } = await roomPage();
    // The live cards' clocks: not an upcoming card's countdown (in `data-unit`s), nor Next up's start countdown for a
    // joined drop starting soon (F80's waiting card), which rightly runs offline (F76: smoke step 23 on main 576c31ce).
    const clocks = page.locator(
      '[data-digits]:not([data-unit] > [data-digits]):not([data-card="next-waiting"] [data-digits])',
    );
    await page.goto(path);
    await expect(clocks.first()).toBeVisible({ timeout: 15_000 });
    const start = await clocks.allTextContents();
    await expect.poll(() => clocks.allTextContents(), { timeout: 5_000 }).not.toEqual(start);
    await expect(page.locator("[data-stale]")).toHaveCount(0);
    await cutOff(room!.context, sockets);
    await expect(page.locator("[data-stale]").first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(copy.states.offTitle).first()).toBeVisible();
    const frozen = await clocks.allTextContents();
    await page.waitForTimeout(2_000);
    expect(await clocks.allTextContents()).toEqual(frozen);
    await expect(page.locator("[data-stale]")).toHaveCount(await clocks.count());
    const cut = sockets.length;
    await room!.context.setOffline(false);
    await expect.poll(() => sockets.length, { timeout: 25_000 }).toBeGreaterThan(cut);
    await expect(page.locator("[data-stale]")).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByText(copy.states.offTitle)).toHaveCount(0);
    const resumed = await clocks.allTextContents();
    await expect.poll(() => clocks.allTextContents(), { timeout: 5_000 }).not.toEqual(resumed);
    console.log(
      `F49 cards: ${path} — ${frozen.length} live clock(s) frozen and dimmed under the offline banner, running again online`,
    );
    await page.close();
  }
});

// F54 (0.13.32, B25): a postponed drop on drop-backend. Its own upcoming drop, at least 32 minutes out (the contract's
// move must land 30 minutes or more away; `make seed-drop MINUTES=45` adds one), never the soon one the cancel step
// takes: joined by API, then two dev admins move its start five minutes later. The gateway sends the move (`postponed`
// with `startAt`, read on the account's own socket); its waiting room, open in the room's context, shows the moved
// banner and counts to the new start with no reload; the balance doesn't move; then the Drops tab's card, Detail's bar, My drops'
// row and H3's DROP_POSTPONED row say it moved (the approved §8 lines).
test("F54: a postponed drop on drop-backend — two admins move a joined drop's start; the gateway's move, the waiting room's banner and new countdown with no reload; the Drops tab's card, Detail's bar, My drops and H3's DROP_POSTPONED row", async ({
  page,
  request,
}) => {
  test.skip(!room, roomSkipped);
  test.skip(
    ADMIN_TOKENS.length < 2,
    "SMOKE_ADMIN_TOKENS needs two dev admins' tokens (README § Real-backend smoke)",
  );
  test.setTimeout(180_000);
  const copy = MESSAGES.en;
  const admin = (i: 0 | 1) => ({ Authorization: `Bearer ${ADMIN_TOKENS[i]}` });
  await refreshTokens(request);
  for (const i of [0, 1] as const) {
    const probe = await request.get(`${API}/admin/drops`, { headers: admin(i) });
    test.skip(
      probe.status() === 401,
      "drop-backend refuses the dev admin tokens (401): its running `make dev` must load the dev admin key, or the tokens are past their 15 minutes",
    );
    expect(probe.status(), await probe.text()).toBe(200);
  }
  // A drop of its own: upcoming, open, never moved, at least 32 minutes out.
  const listed = await request.get(`${API}/drops?status=upcoming`, { headers: auth() });
  expect(listed.status(), await listed.text()).toBe(200);
  const found = (
    (await listed.json()).items as (Listed & {
      startAt: string;
      postponedFromStartAt: string | null;
    })[]
  ).find(
    (candidate) =>
      candidate.status === "SCHEDULED" &&
      candidate.postponedFromStartAt === null &&
      Date.parse(candidate.registrationOpensAt) <= Date.now() &&
      Date.parse(candidate.startAt) - Date.now() >= 32 * 60_000,
  );
  test.skip(
    !found,
    "no upcoming drop 32 minutes or more out, never moved: run `make seed-drop MINUTES=45` in ../drop-backend too",
  );
  const dropId = found!.id;
  if (!found!.isRegistered) {
    const joined = await request.post(`${API}/drops/${dropId}/registrations`, {
      headers: { ...auth(), "Idempotency-Key": randomUUID() },
      data: { acknowledgeNonRefundable: true },
    });
    expect(joined.status(), await joined.text()).toBe(201);
  }
  const read = await request.get(`${API}/drops/${dropId}`);
  expect(read.status(), await read.text()).toBe(200);
  const drop = (await read.json()) as Schemas["DropDetail"];
  const before = await balanceOf(request);
  expect(Number.isInteger(before), "the wallet's balance wasn't read").toBe(true);
  const firstStart = drop.startAt;
  // Later than now, and 30 minutes or more away when the second admin approves (the contract's rule): five minutes on.
  const newStart = new Date(
    Math.max(Date.parse(firstStart), Date.now() + 30 * 60_000) + 5 * 60_000,
  ).toISOString();
  const seconds = (clock: string | null) =>
    (clock ?? "").split(":").reduce((total, part) => total * 60 + Number(part), 0);
  const toStart = (iso: string) => (Date.parse(iso) - Date.now()) / 1000;

  /** When the move was applied: the shared public answers may predate it for their `s-maxage` (B31, below). */
  let movedAt = Date.now();
  // The account's own socket on the drop (a room sub: it's registered): the gateway's `postponed`, as it sends it.
  const ticket = await request.post(`${API}/live/ticket`, { headers: auth() });
  expect(ticket.status(), await ticket.text()).toBe(200);
  const listen = new WebSocket(((await ticket.json()) as { url: string }).url);
  const heard: Record<string, unknown>[] = [];
  listen.addEventListener("open", () => listen.send(JSON.stringify({ type: "sub", dropId })));
  listen.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data)) as Record<string, unknown>;
    if (message.dropId === dropId) heard.push(message);
  });
  // Its waiting room, live on the gateway (the room's context): counting to the first start.
  const { page: wait } = await roomPage();
  try {
    let loads = 0;
    wait.on("load", () => (loads += 1));
    await wait.goto(`/drop/wait/?code=${drop.code}`);
    const boxes = wait.locator("[data-start-boxes]");
    await expect(boxes).not.toHaveAttribute("data-start-boxes", "placeholder", {
      timeout: 15_000,
    });
    await expect(wait.locator("[data-moved]")).toHaveCount(0);
    expect(
      Math.abs(seconds(await boxes.getAttribute("data-start-boxes")) - toStart(firstStart)),
    ).toBeLessThanOrEqual(3);
    await expect
      .poll(() => heard.some((message) => message.type === "snapshot"), { timeout: 10_000 })
      .toBe(true);
    const loaded = loads;

    // Two admins: one asks (202, nothing moves yet), another approves with the same start (200: moved).
    const reason = "F54 smoke: a postponed drop on every screen";
    const asked = await request.post(`${API}/admin/drops/${dropId}/postpone`, {
      headers: { ...admin(0), "Idempotency-Key": randomUUID() },
      data: { startAt: newStart, reason },
    });
    expect(asked.status(), await asked.text()).toBe(202);
    const { approvalId } = (await asked.json()) as Schemas["AdminApproval"];
    const applied = await request.post(`${API}/admin/drops/${dropId}/postpone`, {
      headers: { ...admin(1), "Idempotency-Key": randomUUID() },
      data: { startAt: newStart, reason, approvalId },
    });
    expect(applied.status(), await applied.text()).toBe(200);
    movedAt = Date.now();
    const row = (await applied.json()) as Schemas["AdminDropRow"];
    expect(row.status).toBe("SCHEDULED");
    expect(Date.parse(row.startAt)).toBe(Date.parse(newStart));
    expect(Date.parse(row.postponedFromStartAt!)).toBe(Date.parse(firstStart));

    // The gateway's move: `postponed` with the new start and the first one (never the funding gate's form, without).
    await expect
      .poll(() => heard.find((message) => message.type === "postponed"), {
        timeout: 15_000,
        message: "no postponed from the gateway",
      })
      .toBeTruthy();
    const move = heard.find((message) => message.type === "postponed")!;
    expect(Date.parse(String(move.startAt))).toBe(Date.parse(newStart));
    expect(Date.parse(String(move.postponedFromStartAt))).toBe(Date.parse(firstStart));

    // The waiting room, on the same page (no reload): the moved banner, the countdown to the new start.
    await expect(wait.locator("[data-moved]")).toContainText(
      copy.waitingRoom.moved.split("{when}")[1]!.trim().split(" ").slice(0, 4).join(" "),
      { timeout: 15_000 },
    );
    await expect
      .poll(
        async () =>
          Math.abs(seconds(await boxes.getAttribute("data-start-boxes")) - toStart(newStart)),
        { timeout: 10_000, message: "the waiting room doesn't count to the new start" },
      )
      .toBeLessThanOrEqual(3);
    await expect(wait).toHaveURL(new RegExp(`/drop/wait/\\?code=${drop.code}`));
    expect(loads, "the waiting room reloaded").toBe(loaded);
  } finally {
    listen.close();
    await wait.close();
  }
  // Nothing was charged or refunded by the move: the entry carries over.
  expect(await balanceOf(request)).toBe(before);

  // The server's notice, then each screen read fresh.
  const notice = await rowOf(request, auth(), "DROP_POSTPONED", dropId);
  expect(Date.parse(String(notice.params.startAt))).toBe(Date.parse(newStart));
  expect(Date.parse(String(notice.params.previousStartAt))).toBe(Date.parse(firstStart));
  await signedIn(page);
  const name = drop.product.name;
  const carries = /Moved to .+ · your entry carries over and isn't refunded/;
  // The public reads below (the lists, Detail by its code) go without the token since 0.13.35, and their shared answer
  // may be up to its `s-maxage` (5 s, B31) old: one cached before the move (the waiting room's own read) can still be
  // served just after it. The screens are read fresh past that age (F64; the PM's (a), 3 Dec 2026). Contract request
  // 025 asked drop-backend to drop the shared copy the moment an admin changes the drop: 0.13.38 (B31a) does, within
  // about a second. The wait stays until staging's API and worker run B31a (the owner's pending redeploy; F71).
  await page.waitForTimeout(Math.max(0, movedAt + 6_000 - Date.now()));
  // Its card on the Drops tab, where every upcoming drop of the week is listed (Today's big card or a Later tile, F92):
  // Home shows only the soonest few, and other runs' drops on a shared drop-backend can fill them (F57's full run, 3
  // Dec). By its own link, not the name every seed drop shares.
  await page.goto("/drops/");
  await expect(
    page
      .getByRole("article")
      .filter({ has: page.locator(`a[href*="code=${drop.code}"]`) })
      .filter({ hasText: carries }),
  ).toBeVisible({ timeout: 15_000 });
  await page.goto(`/drop/?code=${drop.code}`);
  await expect(page.getByText(carries).first()).toBeVisible({ timeout: 15_000 }); // the bar's note
  await page.goto("/me/drops/?tab=active");
  await expect(
    page
      .getByRole("link")
      .filter({ hasText: name })
      .filter({ hasText: /Moved to / })
      .first(),
  ).toBeVisible({ timeout: 15_000 });
  await page.goto("/me/notifications/");
  await expect(
    page.getByRole("link").filter({
      hasText: new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} moved to `),
    }),
  ).toHaveCount(1, { timeout: 15_000 });
  console.log(
    `F54 postpone: ${drop.code} moved by two admins from ${firstStart} to ${newStart} — the gateway's postponed with both starts, the waiting room's banner and countdown with no reload, the balance unchanged; the Drops tab, Detail, My drops and H3 say it moved`,
  );
});

// F52 (rule 11): Detail of a live drop the account isn't in, in the room's context (the lobby comes over wss): the players
// and the phase word are the gateway's lobby's, Join live at the server's entry, and no Bid bar or Latest bids. The
// same drop F12e's join picks next.
test("F52: Detail of a live drop not joined, on drop-backend — the gateway's lobby (players, the phase word), Join live at the entry, no Bid and no Latest bids", async ({
  request,
}) => {
  test.skip(!room, roomSkipped);
  const copy = MESSAGES.en;
  const listed = await request.get(`${API}/drops?status=live`, { headers: auth() });
  expect(listed.status()).toBe(200);
  const live = (
    (await listed.json()).items as (Listed & { joinOpen: boolean; deadlineAt: string | null })[]
  ).filter(
    (drop) =>
      drop.status === "LIVE" &&
      drop.joinOpen &&
      drop.isRegistered === false &&
      drop.deadlineAt !== null &&
      Date.parse(drop.deadlineAt) - Date.now() > 60_000,
  );
  const open = live.find((drop) => drop.entryFeeSantim > 0) ?? live[0];
  test.skip(!open, "no live drop open for joining: run `make seed-drop` in ../drop-backend");
  const { page } = await roomPage();
  try {
    await page.goto(`/drop/?code=${open!.code}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(open!.product.name, {
      timeout: 15_000,
    });
    // The lobby is on the page: the when card's clock runs, not stale (it needs the socket's lobby, never REST alone).
    // F90 moved the lobby's clock from the photo stage into the when card.
    const when = page.getByTestId("when");
    const digits = when.locator("[data-digits]").first();
    await expect(digits).toHaveText(/^\d+:\d\d$/, { timeout: 15_000 });
    const first = await digits.textContent();
    await expect.poll(() => digits.textContent(), { timeout: 5_000 }).not.toBe(first);
    await expect(when.locator("[data-stale]")).toHaveCount(0);
    // The lobby's numbers from the gateway: re-read when a phase boundary falls between the two reads (each read is a
    // ticket: 30 a minute per user, so at most three).
    const phase = when.locator("[data-phase]");
    let lobby!: Lobby;
    await expect
      .poll(
        async () => {
          lobby = await serverLobby(request, open!.id);
          const shown = await phase
            .getAttribute("data-phase", { timeout: 1_000 })
            .catch(() => null);
          return (shown ?? null) === (lobby.phase.kind ?? null);
        },
        {
          timeout: 12_000,
          intervals: [3_000],
          message: "Detail's phase isn't the gateway lobby's",
        },
      )
      .toBe(true);
    const kind = lobby.phase.kind ?? null;
    await expect(
      page.getByText(playersLine(lobby.registeredCount), {
        exact: true,
      }),
    ).toBeVisible({ timeout: 10_000 });
    // Not joined (rule 11): no Bid bar and no Latest bids. Guards against a change: Detail draws neither today. The join
    // at the server's entry.
    await expect(page.locator("button[data-state]")).toHaveCount(0);
    await expect(page.getByRole("region", { name: copy.live.feedTitle })).toHaveCount(0);
    const entry =
      open!.entryFeeSantim === 0 ? copy.dropDetail.free : formatEtb(open!.entryFeeSantim, "en");
    await expect(
      page.getByRole("button", {
        name: copy.dropDetail.joinLive.replace("{entry}", entry),
        exact: true,
      }),
    ).toBeVisible();
    console.log(
      `F52 detail: ${open!.code} live, not joined — the lobby's clock running, ${lobby.registeredCount} players and phase ${kind ?? "none"} as the gateway's lobby; Join live at ${entry}`,
    );
  } finally {
    await page.close();
  }
});

// 0.13.13 (B20a) and ADR-F10: joining stays open while a drop is LIVE, before 0:00. F12e: in the app's own screens —
// Detail's "Join live", the sheet with the entry and the most the drop can cost before the first bid (rule 7), then the
// first bid at the ladder's first fee (in the room's own context when it runs, F44; else by API), each answered by the
// server. The replays of both taps' keys are the stored answers. It needs a live drop: `make seed-drop` (B27b) adds one. The smoke never fakes a bid or a drop.
test("F12e: the new account joins the live drop in the app — the entry and the most it can cost in the sheet before the first bid; the room opens with no bar until its socket does; the first bid next, in the room (F44) or by API without it; each key's replay is the stored answer", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en;
  const listed = await request.get(`${API}/drops?status=live`, { headers: auth() });
  expect(listed.status()).toBe(200);
  // Open for joining with at least 60 s on its clock (a run in a drop's last seconds would meet the close), a paid
  // entry first: a free one can't show the entry charged (review Q4).
  const candidates = (
    (await listed.json()).items as (Listed & { joinOpen: boolean; deadlineAt: string | null })[]
  ).filter(
    (drop) =>
      drop.status === "LIVE" &&
      drop.joinOpen &&
      drop.isRegistered === false &&
      drop.deadlineAt !== null &&
      Date.parse(drop.deadlineAt) - Date.now() > 60_000,
  );
  const open = candidates.find((drop) => drop.entryFeeSantim > 0) ?? candidates[0];
  test.skip(
    !open,
    "no live drop open for joining with 60 s left: run `make seed-drop` in ../drop-backend (B27b), then `pnpm smoke` again",
  );
  if (open!.entryFeeSantim === 0)
    console.log("the live drop is free: the entry charge is checked at 0");
  const detail = (await (
    await request.get(`${API}/drops/${open!.id}`, { headers: auth() })
  ).json()) as { ladderSantim: number[]; maxSpendSantim: number; entryFeeSantim: number };
  const ladder = detail.ladderSantim;
  // The most it can cost is the server's (entry + the whole ladder, the contract's own rule), never the app's sum.
  expect(detail.maxSpendSantim).toBe(
    cumulativeSpend({
      bidsUsed: ladder.length,
      entryFeeSantim: detail.entryFeeSantim,
      ladderSantim: ladder,
    }),
  );
  const before = await balanceOf(request);

  await signedIn(page);
  await page.goto(`/drop/?code=${open!.code}`); // by its code (F41)
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(open!.product.name);
  const entry =
    open!.entryFeeSantim === 0 ? copy.dropDetail.free : formatEtb(open!.entryFeeSantim, "en");
  await page
    .getByRole("button", { name: copy.dropDetail.joinLive.replace("{entry}", entry), exact: true })
    .click();
  // The sheet, before anything is charged: the entry, the first bid's fee and the most this drop can cost.
  const sheet = page.getByRole("dialog", { name: copy.join.sheet.liveTitle });
  await expect(sheet).toBeVisible();
  const row = (label: string) => sheet.getByText(label, { exact: true }).locator("..");
  await expect(row(copy.join.sheet.entry)).toHaveText(
    open!.entryFeeSantim === 0
      ? new RegExp(`^${copy.join.sheet.entry}${copy.join.sheet.free}$`)
      : new RegExp(`^${copy.join.sheet.entry}${etbText(open!.entryFeeSantim).source}`),
  );
  await expect(row(copy.join.sheet.firstBid)).toHaveText(
    new RegExp(`^${copy.join.sheet.firstBid}${etbText(ladder[0]!).source}`),
  );
  await expect(row(copy.join.sheet.maxL)).toHaveText(
    new RegExp(`^${copy.join.sheet.maxL}${etbText(detail.maxSpendSantim).source}`),
  );
  expect(await balanceOf(request)).toBe(before);
  const tick = sheet.getByRole("checkbox");
  if ((await tick.count()) > 0) await tick.check();
  const joinSent = page.waitForRequest(
    (r) => r.method() === "POST" && r.url() === `${API}/drops/${open!.id}/registrations`,
  );
  await sheet
    .getByRole("button", {
      name:
        open!.entryFeeSantim === 0
          ? copy.join.sheet.payLiveFree
          : copy.join.sheet.payLive.replace("{entry}", entry),
    })
    .click();
  const joinedResponse = await (await joinSent).response();
  expect(joinedResponse?.status(), await joinedResponse?.text()).toBe(201);
  const join = (await joinedResponse!.json()) as {
    entryFeeSantim: number;
    balanceAfterSantim: number;
  };
  expect(join).toMatchObject({
    entryFeeSantim: open!.entryFeeSantim,
    balanceAfterSantim: before - open!.entryFeeSantim,
  });
  const joinKey = (await joinSent).headers()["idempotency-key"]!;
  expect(joinKey).toMatch(UUID_V4);
  // A late joiner starts at bid 1 and the ladder's first fee; `maxBids` is the ladder's length (0.13.13).
  const mine = await (await request.get(`${API}/drops/${open!.id}/me`, { headers: auth() })).json();
  expect(mine).toMatchObject({
    isRegistered: true,
    bidsUsed: 0,
    maxBids: ladder.length,
    nextBidNumber: 1,
    nextFeeSantim: ladder[0],
  });

  // Paid, the app opens the room by the drop's code. Its socket can't open on this page: drop-backend's dev gateway
  // hands out `ws:` tickets, which a live build refuses (F12d SEC2), or `wss:` ones with a dev certificate only the
  // room's own context takes (F44). Without a live socket there is no bar to bid with (rule 2).
  await expect(page).toHaveURL(new RegExp(`/drop/live/\\?code=${open!.code}`));
  // Counted from the room's page on (Detail followed the drop too: its tickets don't count). After two more tickets (the
  // first failed), no bar: never from first paint (F12f's race; review L4, Q10).
  let tickets = 0;
  page.on("response", (r) => {
    if (r.url() === `${API}/live/ticket` && r.request().method() === "POST" && r.ok()) tickets += 1;
  });
  await expect.poll(() => tickets, { timeout: 30_000 }).toBeGreaterThanOrEqual(2);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("button[data-state]")).toHaveCount(0);
  run.liveDropId = open!.id;
  run.liveDropCode = open!.code;
  // The join retried with its key: the stored 201, and nothing more is charged.
  const joinReplay = await request.post(`${API}/drops/${open!.id}/registrations`, {
    headers: { ...auth(), "Idempotency-Key": joinKey },
    ...((await joinSent).postData() === null ? {} : { data: (await joinSent).postDataJSON() }),
  });
  expect(joinReplay.status(), await joinReplay.text()).toBe(201);
  expect(await joinReplay.json()).toEqual(join);
  expect(await balanceOf(request)).toBe(join.balanceAfterSantim);
  if (room) {
    console.log(
      `joined live ${open!.product.name} in the app for ${join.entryFeeSantim} santim (max ${detail.maxSpendSantim} shown); the first bid in the room, next`,
    );
    return;
  }
  // Without the room (the gate says why), the first bid goes through the API, with the app's own body (use-bid.ts;
  // rule 11): the number the server says is next, and paid. One key per tap (rule 5).
  const bidKey = randomUUID();
  const bidBody = { expectedBidNumber: mine.nextBidNumber, useFreeToken: false };
  const placed = await request.post(`${API}/drops/${open!.id}/bids`, {
    headers: { ...auth(), "Idempotency-Key": bidKey },
    data: bidBody,
  });
  expect(placed.status(), await placed.text()).toBe(201);
  const accepted = await placed.json();
  expect(accepted).toMatchObject({
    bidNumber: 1,
    feeSantim: ladder[0],
    paidWith: "BALANCE",
    balanceAfterSantim: join.balanceAfterSantim - ladder[0]!,
  });

  // The bid retried with its key: the stored 201, and nothing more is charged.
  const bidReplay = await request.post(`${API}/drops/${open!.id}/bids`, {
    headers: { ...auth(), "Idempotency-Key": bidKey },
    data: bidBody,
  });
  expect(bidReplay.status()).toBe(201);
  expect(await bidReplay.json()).toEqual(accepted);
  expect(await balanceOf(request)).toBe(accepted.balanceAfterSantim);
  const after = await (
    await request.get(`${API}/drops/${open!.id}/me`, { headers: auth() })
  ).json();
  expect(after).toMatchObject({
    bidsUsed: 1,
    spentSantim: join.entryFeeSantim + ladder[0]!,
    nextBidNumber: 2,
    nextFeeSantim: ladder[1],
  });
  console.log(
    `joined live ${open!.product.name} in the app for ${join.entryFeeSantim} santim (max ${detail.maxSpendSantim} shown), then bid 1 for ${accepted.feeSantim} by API (no room: ${roomSkipped}); balance ${accepted.balanceAfterSantim} santim`,
  );
});

// F49 (F43's room 3 on drop-backend): the room opened as the network drops, before any snapshot (its ticket never
// answered). The room's offline screen, nothing to bid with; Try again while still offline is heard (busy); back online,
// the client's own retry, a real ticket and snapshot: the room, ready to bid.
test("F49: the room opened offline on drop-backend — before the first snapshot, the offline screen; Try again heard while offline; back online, the room opens by itself", async ({
  request,
}) => {
  test.skip(!room, roomSkipped);
  test.skip(!run.liveDropId, "the live join didn't run");
  test.setTimeout(ROOM_OPENS_MS + 60_000); // the room may wait out the account's ticket cap (ROOM_OPENS_MS)
  const { page, context } = room!;
  const copy = MESSAGES.en;
  const ticket = `${API}/live/ticket`;
  let held: import("@playwright/test").Route | undefined;
  // The first ticket request only: any later one (a retry right after the abort) goes to the network, offline or not.
  await page.route(ticket, (route) => {
    if (held) return route.continue();
    held = route;
  });
  await page.goto(`/drop/live/?code=${run.liveDropCode}`);
  await expect.poll(() => held !== undefined, { timeout: 15_000 }).toBe(true);
  await context.setOffline(true);
  await held!.abort("internetdisconnected");
  await page.unroute(ticket);
  await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible({
    timeout: 10_000,
  });
  const bar = page.locator("button[data-state]");
  await expect(bar).toHaveCount(0);
  // "By itself": the client's own retry on `online`, never a reload (that is the replaced screen's way).
  let loads = 0;
  const onLoad = () => (loads += 1);
  page.on("load", onLoad);
  await page.getByRole("button", { name: copy.common.tryAgain }).click();
  await expect(page.locator('main button[aria-busy="true"]')).toBeVisible();
  await context.setOffline(false);
  await expect(bar).toHaveAttribute("data-state", "ready", { timeout: ROOM_OPENS_MS });
  page.off("load", onLoad);
  expect(loads, "the room reloaded instead of reconnecting").toBe(0);
  await expect(page.getByRole("heading", { name: copy.states.offTitle })).toHaveCount(0);
  // Bid at the server's next fee: the drop's own ladder at the account's next bid (as the room's bid helper reads it).
  const mine = (await (
    await request.get(`${API}/drops/${run.liveDropId}/me`, { headers: auth() })
  ).json()) as Schemas["MyDropState"];
  const { ladderSantim } = (await (
    await request.get(`${API}/drops/${run.liveDropId}`)
  ).json()) as Schemas["DropDetail"];
  await expect(bar).toHaveText(
    copy.live.bid.replace("{fee}", formatEtb(ladderSantim[mine.nextBidNumber! - 1]!, "en")),
  );
  console.log(
    "F49 room: opened offline — the offline screen, Try again heard while offline; back online the room opened on its own",
  );
});

// F44: the room itself on drop-backend, in its own context (the gate): the server's snapshot — the clock, the phase word
// from its `kind` (0.13.28), the leader and the latest bids, compared with the snapshot the smoke reads over its own
// socket — then the first bid tapped in the room: its fee on the button, locked until the 201, leading from the server.
test("F44: the room on drop-backend — the server's snapshot with the phase word from its kind, Bid at the server's fee locked until the 201, You're leading from the server", async ({
  request,
}) => {
  test.skip(!room, roomSkipped);
  test.skip(!run.liveDropId, "the live join didn't run");
  test.setTimeout(ROOM_OPENS_MS + 60_000); // the room may wait out the account's ticket cap (ROOM_OPENS_MS)
  const { page } = room!;
  const dropId = run.liveDropId!;
  const copy = MESSAGES.en;
  await page.goto(`/drop/live/?code=${run.liveDropCode}`);
  // The server's snapshot on screen: a running clock and the product, then what the server's own snapshot says.
  const button = page.locator("button[data-state]");
  await expect(button).toHaveAttribute("data-state", "ready", { timeout: ROOM_OPENS_MS });
  await expect(page.getByRole("timer").first()).toHaveText(/^\d+:\d\d$/);
  const detail = (await (
    await request.get(`${API}/drops/${dropId}`)
  ).json()) as Schemas["DropDetail"];
  await expect(page.getByText(detail.product.name).first()).toBeVisible();
  // The phase word by the server's `kind` (never the index), each read together with the room's, so a phase change
  // between them can't fail it; a drop without kinds (6–8 phases) shows no word.
  const phaseLine = page
    .locator("p")
    .filter({ hasText: copy.liveRoom.resets.split("{")[0]!.trim() })
    .first();
  type Kind = Snapshot["phases"][number]["kind"];
  const kindOf = (snapshot: Snapshot): Kind =>
    snapshot.phaseIndex === null ? null : (snapshot.phases[snapshot.phaseIndex]?.kind ?? null);
  let server!: Awaited<ReturnType<typeof serverSnapshot>>;
  await expect
    .poll(
      async () => {
        server = await serverSnapshot(request, dropId);
        return (await phaseLine.getAttribute("data-phase")) === kindOf(server);
      },
      {
        timeout: 15_000,
        intervals: [1_000],
        message: "the room's phase isn't the server's snapshot's kind",
      },
    )
    .toBe(true);
  // The room's own snapshot: the drop running, the account in it (review C6).
  expect(server).toMatchObject({ status: "LIVE", isRegistered: true });
  const kind: Kind = kindOf(server);
  if (kind === null) {
    await expect(phaseLine).not.toHaveAttribute("data-phase", /.+/);
  } else {
    const WORDS = {
      WARMUP: copy.common.phaseWarmup,
      HEATING: copy.common.phaseHeating,
      HOT: copy.common.phaseHot,
      FINAL: copy.common.phaseFinal,
      LAST: copy.common.phaseLast,
    } as const;
    await expect(phaseLine).toContainText(WORDS[kind]);
  }
  // The clock is the server's: its deadline less the server's now (this machine's clock plus the offset the snapshot's
  // serverTime gives, as the app's pong does), within 2 s. A Docker VM's clock can lag this Mac's after a sleep; the room
  // rightly follows the server, so the check must too (F52 review L9).
  await expect
    .poll(
      async () => {
        const [minutes, seconds] = ((await page.getByRole("timer").first().textContent()) ?? "")
          .split(":")
          .map(Number);
        const offsetMs = Date.parse(server.serverTime) - server.arrivedAtMs;
        const left = Math.max(0, Date.parse(server.deadlineAt!) - (Date.now() + offsetMs)) / 1000;
        return Math.abs(minutes! * 60 + seconds! - left) <= 2;
      },
      { timeout: 5_000, message: "the room's clock isn't the server's deadline" },
    )
    .toBe(true);
  // The leader and the latest bids are the server's: its `leaderHandle`, and `recentBids` (oldest first in the snapshot,
  // newest first in the room), row by row; none when nobody has bid (review L5, Q7).
  const rows = feedRows(page);
  if (server.leaderHandle === null) {
    await expect(rows).toHaveCount(0);
  } else {
    await expect(page.getByRole("region", { name: copy.live.leaderLabel })).toContainText(
      server.leaderHandle,
    );
    const newest = [...server.recentBids].reverse();
    const shown = await rows.count();
    expect(shown).toBeGreaterThan(0);
    for (let at = 0; at < Math.min(shown, newest.length); at += 1) {
      await expect(rows.nth(at)).toContainText(newest[at]!.handle);
    }
  }
  const before = await balanceOf(request);
  const tapped = await bidInTheRoom(page, request, dropId, "ready");
  expect(tapped.body).toMatchObject({
    bidNumber: 1,
    balanceAfterSantim: before - tapped.fee,
  });
  expect(tapped.key).toMatch(UUID_V4);
  // The tap retried with its key and the app's own body: the stored 201, and nothing more is charged.
  const replay = await request.post(`${API}/drops/${dropId}/bids`, {
    headers: { ...auth(), "Idempotency-Key": tapped.key },
    data: tapped.sent,
  });
  expect(replay.status(), await replay.text()).toBe(201);
  expect(await replay.json()).toEqual(tapped.body);
  expect(await balanceOf(request)).toBe(before - tapped.fee);
  // What the drop's own numbers say after bid 1 (review M1): the entry and the first fee spent, the second fee next.
  expect(
    await (await request.get(`${API}/drops/${dropId}/me`, { headers: auth() })).json(),
  ).toMatchObject({
    isLeader: true,
    bidsUsed: 1,
    nextBidNumber: 2,
    spentSantim: detail.entryFeeSantim + detail.ladderSantim[0]!,
    nextFeeSantim: detail.ladderSantim[1],
  });
  console.log(
    `F44 room: ${run.liveDropCode} on the server's snapshot (phase ${kind ?? "no kind"}, leader ${server.leaderHandle ?? "none"}); bid 1 tapped in the room for ${tapped.body.feeSantim} santim, locked until the 201, then leading`,
  );
});

// F49 (F43's room 7 on drop-backend): the account opens more connections than the gateway allows (5 per user): the
// room's, the oldest, closes with 4409. The replaced screen, and no reconnect by itself (the contract); Try again while
// offline is heard; back online it reloads into the room, leading.
test("F49: 4409 on drop-backend — more of the account's connections than the gateway allows close the room's; the replaced screen, no reconnect by itself; Try again reloads into the room", async ({
  request,
}) => {
  test.skip(!room, roomSkipped);
  test.skip(!run.liveDropId, "the room didn't open");
  // Tickets are rate limited per user (30 a minute): a full run's earlier steps spend most of that, so this step waits
  // out a 429 on its own tickets, and the reloaded room (whose client honours Retry-After) gets up to 80 s to open.
  test.setTimeout(300_000);
  const { page, context } = room!;
  const copy = MESSAGES.en;
  const bar = page.locator("button[data-state]");
  await expect(bar).toHaveAttribute("data-state", "leading");
  await refreshTokens(request);
  const ticketUrl = async () => {
    for (let tries = 0; tries < 4; tries += 1) {
      const answer = await request.post(`${API}/live/ticket`, { headers: auth() });
      if (answer.status() === 429) {
        const waitS = Number(answer.headers()["retry-after"] ?? "15");
        console.log(`F49 room: the account's tickets are rate limited: waiting ${waitS} s`);
        await page.waitForTimeout(waitS * 1000 + 500);
        continue;
      }
      expect(answer.status(), await answer.text()).toBe(200);
      const { url } = (await answer.json()) as { url: string };
      // Only the gateway the room's gate checked takes these tickets (and the dev CA's trust).
      expect(new URL(url).origin, "a ticket for another gateway than the gated one").toBe(
        room!.gateway,
      );
      return url;
    }
    throw new Error("the account's tickets stayed rate limited");
  };
  let tickets = 0;
  const onTicket = (r: import("@playwright/test").Request) => {
    if (r.method() === "POST" && r.url() === `${API}/live/ticket`) tickets += 1;
  };
  page.on("request", onTicket);
  const retry = page.getByRole("button", { name: copy.common.tryAgain });
  const roomSocket = room!.sockets.at(-1)!; // the room's open socket (the cards' pages route their own)
  // The account's own connections, one ticket each (the contract's rule), each seen open, until the room's is closed:
  // five with the room's alone counted. The gateway (one process in dev, its per-user list in `hub.py`) may still count
  // earlier connections of the account's that the smoke has closed: the first full run needed eight. Up to 20.
  const extra: WebSocket[] = [];
  const extraCloses: number[] = [];
  try {
    while (extra.length < 20 && !(await retry.isVisible())) {
      const socket = await openSocket(await ticketUrl());
      expect(socket.readyState, "an extra socket of the account's didn't open").toBe(
        WebSocket.OPEN,
      );
      socket.addEventListener("close", (event) => extraCloses.push(event.code));
      extra.push(socket);
      await page.waitForTimeout(500);
    }
    await expect(
      retry,
      `the room still open after ${extra.length} more of the account's connections (the gateway closed ${extraCloses.length} of them: ${extraCloses.join(", ") || "none"})`,
    ).toBeVisible({ timeout: 10_000 });
    expect(room!.serverCloses.get(roomSocket), "the gateway's close code for the room").toBe(4409);
    await expect(bar).toHaveCount(0);
    // Longer than the backoff's longest step (8 s and its jitter): not one ticket since the step began.
    await page.waitForTimeout(10_000);
    expect(
      tickets,
      "the room asked for a ticket after 4409 (it must not reconnect by itself)",
    ).toBe(0);
    console.log(
      `F49 room: ${extra.length} more of the account's connections — the gateway closed the room's with 4409, the replaced screen, no ticket in 10 s`,
    );
  } finally {
    for (const socket of extra) socket.close();
    page.off("request", onTicket);
  }
  await context.setOffline(true);
  await retry.click();
  await expect(page.locator('main button[aria-busy="true"]')).toBeVisible();
  // The reloaded room's ticket answers, said if it doesn't open (its tickets are rate limited per user).
  const answers: string[] = [];
  const onAnswer = (r: import("@playwright/test").Response) => {
    if (r.request().method() === "POST" && r.url() === `${API}/live/ticket`) {
      answers.push(
        `${r.status()}${r.headers()["retry-after"] ? ` (Retry-After ${r.headers()["retry-after"]})` : ""}`,
      );
    }
  };
  page.on("response", onAnswer);
  const reloaded = page.waitForEvent("load", { timeout: 15_000 });
  await context.setOffline(false);
  await reloaded;
  try {
    await expect(bar).toHaveAttribute("data-state", "leading", { timeout: 80_000 });
  } catch (error) {
    throw new Error(
      `the room didn't reopen; its tickets answered: ${answers.join(", ") || "none"}`,
      {
        cause: error,
      },
    );
  } finally {
    page.off("response", onAnswer);
  }
  console.log(
    `F49 room: Try again heard while offline; back online it reloaded into the room, leading (its tickets: ${answers.join(", ")})`,
  );
});

// F31b (0.13.19, B22a): the inbox on drop-backend — a second new account outbids the first in the live drop it bid in,
// the server writes an OUTBID notice within ~5 s, and the app's H3 shows it, written from its params.
test("F31b: the inbox on drop-backend — outbid in the live drop, the OUTBID notice in GET /me/notifications and on H3", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en;
  test.skip(
    !run.liveDropId,
    "the 0.13.13 test didn't bid in a live drop: run `make seed-drop`, then `pnpm smoke`",
  );
  const dropId = run.liveDropId!;
  // H3 reads drop-backend's inbox (0.13.19 serves it; no "Coming soon" any more): the new account's, empty so far.
  await page.addInitScript(
    ({ key, value }) => {
      if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
    },
    {
      key: SESSION_STORAGE_KEY,
      value: JSON.stringify({
        accessToken: run.accessToken,
        refreshToken: run.refreshToken,
        consentRequired: false,
      }),
    },
  );
  const listed = page.waitForResponse(
    (r) => r.url().startsWith(`${API}/me/notifications`) && r.request().method() === "GET",
  );
  await page.goto("/me/notifications/");
  expect((await listed).status()).toBe(200);
  // The page's title (the BackBar's and the list's headings share the name).
  await expect(page.getByRole("heading", { name: copy.notifications.title }).first()).toBeVisible();
  // A second new account, the rival (a fresh number: no seed account's code limit to meet), with its demo money.
  const rivalPhone = `+2519${String(randomInt(0, 100_000_000)).padStart(8, "0")}`;
  const asked = await verifyByPhone(request, rivalPhone);
  expect(asked.result).toBe("PROFILE_REQUIRED");
  const rivalHandle = `Rival${String(randomInt(0, 100_000)).padStart(5, "0")}`;
  const signedUp = await request.post(`${API}/auth/signup`, {
    headers: { "Idempotency-Key": randomUUID() },
    data: {
      signupToken: asked.signupToken,
      handle: rivalHandle,
      locale: "en",
      smsReminders: false,
      isAdult: true,
      consentVersion: run.consentVersion,
    },
  });
  expect(signedUp.status(), await signedUp.text()).toBe(201);
  const rivalSession = (await signedUp.json()) as { accessToken: string; refreshToken: string };
  const headers = { Authorization: `Bearer ${rivalSession.accessToken}` };
  // It joins (the tick's body: the server records it once) and bids after the new account.
  const joined = await request.post(`${API}/drops/${dropId}/registrations`, {
    headers: { ...headers, "Idempotency-Key": randomUUID() },
    data: { acknowledgeNonRefundable: true },
  });
  const joinCode =
    joined.status() === 409 ? ((await joined.json()) as { code: string }).code : null;
  test.skip(
    joinCode === "JOIN_CLOSED",
    "the live drop closed before the rival could join: seed again",
  );
  expect([200, 201], await joined.text()).toContain(joined.status());
  // F44: in the open room, no row of the rival's before its bid (review S2).
  if (room) await expect(feedRows(room.page).filter({ hasText: rivalHandle })).toHaveCount(0);
  const state = await (await request.get(`${API}/drops/${dropId}/me`, { headers })).json();
  const bid = await request.post(`${API}/drops/${dropId}/bids`, {
    headers: { ...headers, "Idempotency-Key": randomUUID() },
    data: { expectedBidNumber: state.nextBidNumber, useFreeToken: false },
  });
  const bidCode = bid.status() === 409 ? ((await bid.json()) as { code: string }).code : null;
  test.skip(
    bidCode === "TOO_LATE" || bidCode === "NOT_LIVE",
    "the live drop ended before the rival's bid: seed again",
  );
  expect(bid.status(), await bid.text()).toBe(201);
  run.rivalBid = true;
  run.rival = {
    headers,
    handle: rivalHandle,
    session: { accessToken: rivalSession.accessToken, refreshToken: rivalSession.refreshToken },
  };
  // F44: the room, open in its own context since the account's bid, takes the rival's bid from the socket: the outbid
  // line, Bid back at the server's next fee, and the rival's row on top of the feed (absent before, asserted above).
  if (room) {
    const live = MESSAGES.en.live;
    const next = (await (
      await request.get(`${API}/drops/${dropId}/me`, { headers: auth() })
    ).json()) as { nextFeeSantim: number; isLeader: boolean };
    expect(next.isLeader).toBe(false);
    await expect(room.page.locator('[data-tone="outbid"]')).toHaveText(copy.liveRoom.lOut, {
      timeout: 10_000,
    });
    await expect(room.page.locator("button[data-state]")).toHaveText(
      live.bidBack.replace("{fee}", formatEtb(next.nextFeeSantim, "en")),
    );
    await expect(feedRows(room.page).first()).toContainText(rivalHandle);
    await expect(feedRows(room.page).first()).not.toHaveAttribute("data-you", "true");
    console.log(
      `F44 room: ${rivalHandle}'s bid by API reached the open room — outbid, Bid back, its row on top`,
    );
  }
  // The worker writes the notice after the commit, within ~5 s (0.13.19).
  type Notice = {
    type: string;
    dropId: string | null;
    productName: string | null;
    params: { handle?: string };
  };
  let outbid: Notice | undefined;
  await expect
    .poll(
      async () => {
        const inbox = (await (
          await request.get(`${API}/me/notifications`, { headers: auth() })
        ).json()) as { items: Notice[]; unreadCount: number };
        outbid = inbox.items.find((item) => item.type === "OUTBID" && item.dropId === dropId);
        return outbid !== undefined && inbox.unreadCount > 0;
      },
      {
        timeout: 15_000,
        message:
          "no OUTBID notice within 15 s: drop-backend's worker must run B22a (0.13.19; restart its `make dev` if its worker started before)",
      },
    )
    .toBe(true);
  expect(outbid!.params.handle).toBeTruthy();
  const unread = (await (await request.get(`${API}/me`, { headers: auth() })).json()) as {
    unreadNotifications: number;
  };
  expect(unread.unreadNotifications).toBeGreaterThan(0);
  // H3 again, as the new account: the row written from the notice's params.
  await page.reload();
  // The page's title (the BackBar's and the list's headings share the name).
  await expect(page.getByRole("heading", { name: copy.notifications.title }).first()).toBeVisible();
  await expect(
    page.getByText(
      copy.notifications.outbid
        .replace("{handle}", outbid!.params.handle!)
        .replace("{product}", outbid!.productName ?? ""),
    ),
  ).toBeVisible();
});

// F12e: outbid by the rival (F31b), the account bids back at the server's next fee and leads: in the room (F44) when its
// context runs, else through the API. Each bid resets the drop's deadline (the warm-up's 5:00), so from here it closes
// on the server's clock with the account leading: the win below waits for it.
test("F12e: the account bids back at the server's next fee and leads", async ({ request }) => {
  test.skip(!run.rivalBid, "the rival didn't outbid the account (F31b was skipped)");
  const dropId = run.liveDropId!;
  const mine = (await (
    await request.get(`${API}/drops/${dropId}/me`, { headers: auth() })
  ).json()) as {
    isLeader: boolean;
    nextBidNumber: number;
    nextFeeSantim: number;
    spentSantim: number;
  };
  expect(mine.isLeader).toBe(false);
  // What it costs is the drop's own ladder at that bid (review M2), never `/me`'s word alone.
  const { ladderSantim } = (await (
    await request.get(`${API}/drops/${dropId}`, { headers: auth() })
  ).json()) as { ladderSantim: number[] };
  const fee = ladderSantim[mine.nextBidNumber - 1]!;
  expect(mine.nextFeeSantim).toBe(fee);
  const before = await balanceOf(request);
  const spentBefore = mine.spentSantim;
  const placedBody = room
    ? (await bidInTheRoom(room.page, request, dropId, "back")).body
    : await (async () => {
        const placed = await request.post(`${API}/drops/${dropId}/bids`, {
          headers: { ...auth(), "Idempotency-Key": randomUUID() },
          data: { expectedBidNumber: mine.nextBidNumber, useFreeToken: false },
        });
        expect(placed.status(), await placed.text()).toBe(201);
        return placed.json();
      })();
  expect(placedBody).toMatchObject({
    bidNumber: mine.nextBidNumber,
    feeSantim: fee,
    paidWith: "BALANCE",
    balanceAfterSantim: before - fee,
  });
  expect(await balanceOf(request)).toBe(before - fee);
  expect(
    await (await request.get(`${API}/drops/${dropId}/me`, { headers: auth() })).json(),
  ).toMatchObject({ isLeader: true, bidsUsed: mine.nextBidNumber, spentSantim: spentBefore + fee });
  run.leads = true;
  if (room)
    console.log(
      `F44 room: bid ${mine.nextBidNumber} back in the room for ${fee} santim, then leading`,
    );
});

// F44: one connection loss on the real server (plan D5). Chromium's offline emulation leaves an open WebSocket be (the
// spike), so the room's context goes offline and its socket, routed straight through to the gateway, is closed as a
// network drop would. While cut off: "Reconnecting… your bids are safe", and the rival bids. Back online: the client's
// own retry, a new ticket and socket, and the server's fresh snapshot with the rival's bid; then the room bids back.
test("F44: the room reconnects on drop-backend — the socket lost while offline: Reconnecting… your bids are safe; back online, the server's fresh snapshot with the bid made meanwhile", async ({
  request,
}) => {
  test.skip(!room, roomSkipped);
  test.skip(
    !run.leads || !run.rival,
    "the account doesn't lead, or there is no rival (a step before was skipped)",
  );
  const { page, context, sockets } = room!;
  const dropId = run.liveDropId!;
  const live = MESSAGES.en.live;
  const banner = page.getByText(live.offBanner);
  const button = page.locator("button[data-state]");
  await expect(banner).toHaveCount(0);
  await expect(button).toHaveAttribute("data-state", "leading");
  // The room's ticket requests, from the cut on: none while offline, one before the new socket (review L2).
  let tickets = 0;
  const onTicket = (r: import("@playwright/test").Request) => {
    if (r.method() === "POST" && r.url() === `${API}/live/ticket`) tickets += 1;
  };
  page.on("request", onTicket);
  await context.setOffline(true);
  // 3000: an application close, standing in for the 1006 a network drop gives (a page can't send it); the contract's
  // "any other close" (review C4).
  await sockets.at(-1)!.close({ code: 3000, reason: "network lost" });
  await expect(banner).toBeVisible({ timeout: 10_000 });
  // Meanwhile the rival bids (the account led): the server takes it; the room can't know it yet.
  const rivalState = (await (
    await request.get(`${API}/drops/${dropId}/me`, { headers: run.rival!.headers })
  ).json()) as { nextBidNumber: number };
  const rivalBid = await request.post(`${API}/drops/${dropId}/bids`, {
    headers: { ...run.rival!.headers, "Idempotency-Key": randomUUID() },
    data: { expectedBidNumber: rivalState.nextBidNumber, useFreeToken: false },
  });
  expect(rivalBid.status(), await rivalBid.text()).toBe(201);
  await page.waitForTimeout(1_500);
  // Cut off: the banner, Bid locked as Reconnecting…, the room's last word held (the account's row on top), and no
  // attempt to reconnect while offline (review L1, L2).
  await expect(banner).toBeVisible();
  await expect(button).toHaveAttribute("data-state", "off");
  await expect(button).toHaveText(live.offBtn);
  await expect(feedRows(page).first()).toHaveAttribute("data-you", "true");
  expect(tickets).toBe(0);
  // Back online: the client's own retry (a new ticket), a new socket through the route, the server's fresh snapshot.
  const cut = sockets.length;
  await context.setOffline(false);
  await expect.poll(() => tickets, { timeout: 25_000 }).toBeGreaterThan(0);
  await expect.poll(() => sockets.length, { timeout: 25_000 }).toBeGreaterThan(cut);
  page.off("request", onTicket);
  await expect(banner).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('[data-tone="outbid"]')).toBeVisible();
  await expect(feedRows(page).first()).toContainText(run.rival!.handle);
  // And the account bids back in the room, to lead to the close.
  const back = await bidInTheRoom(page, request, dropId, "back");
  console.log(
    `F44 room: the socket cut while offline — Reconnecting… shown; ${run.rival!.handle} bid meanwhile; back online the fresh snapshot had it; bid ${back.body.bidNumber} back in the room, leading`,
  );
});

test("F30c: a rename while in a live drop is HANDLE_LOCKED_LIVE, ahead of too soon (the contract's order)", async ({
  request,
}) => {
  test.skip(!run.liveDropId, "no live drop was joined (the step before was skipped)");
  const locked = await request.patch(`${API}/me/handle`, {
    headers: { ...auth(), "Idempotency-Key": randomUUID() },
    data: { handle: `${RENAMED}y` },
  });
  expect(locked.status(), await locked.text()).toBe(409);
  expect(await locked.json()).toMatchObject({ code: "HANDLE_LOCKED_LIVE" });
  // The rule comes first even then: a bad name is HANDLE_INVALID with its reason.
  const invalid = await request.patch(`${API}/me/handle`, {
    headers: { ...auth(), "Idempotency-Key": randomUUID() },
    data: { handle: "ab" },
  });
  expect(invalid.status()).toBe(422);
  expect(await invalid.json()).toMatchObject({ code: "HANDLE_INVALID", reason: "TOO_SHORT" });
});

/** `make seed`'s award goes to its last bidder, Seed User 05 (drop-backend `tools/seed.py`: a KYC name, a test number). */
const WINNER = { phone: "+251900000005", handle: "Seed_05" };

test("F34a: H1 and H2 on drop-backend — the new account's balance from GET /wallet with Demo money, its history newest first; a search by its bid's reference and the Bids chip reach the request", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en;
  test.skip(
    !run.liveDropId,
    "the live join and bid didn't run: nothing in the history to search for",
  );
  const wallet = (await (await request.get(`${API}/wallet`, { headers: auth() })).json()) as {
    balanceSantim: number;
  };
  const me = (await (await request.get(`${API}/me`, { headers: auth() })).json()) as {
    phoneMasked?: string | null;
    phoneMaskedOwn: string; // required since 0.13.26 (B22d)
    verification: "SMS" | "TELEBIRR_KYC";
  };
  const ledger = (await (
    await request.get(`${API}/wallet/ledger`, { headers: auth() })
  ).json()) as { items: { type: string; reference: string; amountSantim: number }[] };
  const bid = ledger.items.find((item) => item.type === "BID_DEBIT");
  expect(bid, JSON.stringify(ledger.items)).toBeDefined();
  await page.addInitScript(
    ({ key, value }) => {
      if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
    },
    {
      key: SESSION_STORAGE_KEY,
      value: JSON.stringify({
        accessToken: run.accessToken,
        refreshToken: run.refreshToken,
        consentRequired: false,
      }),
    },
  );

  // H1: the server's balance, labelled demo money; the own mask, the SMS line only if /me says SMS (B22).
  await page.goto("/me/wallet/");
  await expect(page.getByText(etbText(wallet.balanceSantim)).first()).toBeVisible();
  // The balance's own label (a TEST_CREDIT row reads "Demo money" too since F34b): inside "Balance" since F105.
  await expect(
    page
      .locator("span")
      .filter({ hasText: copy.wallet.balance })
      .getByText(copy.wallet.demo, { exact: true })
      .first(),
  ).toBeVisible();
  // No own-number row since F105 (plan D2: the board shows it only in the top-up card, hidden in phase 1).
  expect(me.verification).toBe("SMS");
  await expect(page.getByText(me.phoneMaskedOwn)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: copy.wallet.recent })).toBeVisible();
  expect(await page.locator("body").innerText()).not.toContain(PHONE.slice(4));

  // H2: today's rows first; the sign-up's demo money reads "Demo money".
  await page.getByRole("link", { name: copy.wallet.history }).click();
  await expect(page).toHaveURL(/\/me\/transactions\/$/);
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(copy.common.dateToday);
  // Every demo credit reads "Demo money" (the owner, 29 Nov 2026; F34b).
  const demo = page.getByRole("listitem").filter({ hasText: copy.transactions.demo });
  await expect(demo).toContainText(/\+ETB\s1,000/);

  // The search: the bid's own reference, sent as typed (trimmed) after the debounce; the server finds that row.
  const searched = page.waitForResponse(
    (r) => r.url().startsWith(`${API}/wallet/ledger?`) && r.url().includes(`q=${bid!.reference}`),
  );
  await page.getByRole("searchbox", { name: copy.transactions.search }).fill(` ${bid!.reference} `);
  const found = await searched;
  expect(found.status(), await found.text()).toBe(200);
  const items = ((await found.json()) as { items: { reference: string }[] }).items;
  expect(items.map((item) => item.reference)).toEqual([bid!.reference]);
  // The page's own rows: the bottom bar's links are list items too since F105.
  const rows = page.getByRole("main").getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText(bid!.reference);

  // The Bids chip: the group reaches the request, with the search.
  const grouped = page.waitForResponse(
    (r) => r.url().startsWith(`${API}/wallet/ledger?`) && r.url().includes("group=BID"),
  );
  // Exact: a folded row ("Bids #2–3 · …") is a button too since F105.
  await page.getByRole("button", { name: copy.transactions.chipBid, exact: true }).click();
  expect((await grouped).status()).toBe(200);
  await expect(page).toHaveURL(/group=BID/);
  console.log(
    `H1 ${formatEtb(wallet.balanceSantim, "en")} (demo); H2 found ${bid!.reference} by search and by the Bids chip`,
  );
});

test("F34b, F101: I1 How it works and I2 Fairness on drop-backend — every figure from GET /config's defaultDrop; the latest results with their bid logs; the daily code for yesterday (Addis), or not out yet", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en;
  const config = (await (await request.get(`${API}/config`)).json()) as {
    defaultDrop: {
      entryFeeSantim: number;
      ladderSantim: number[];
      maxSpendSantim: number;
      phases: unknown[];
    };
  };
  const terms = config.defaultDrop;
  await page.goto("/how-it-works/");
  const box = page.locator("dl[data-numbers]");
  await expect(box).toContainText(copy.howItWorks.costMaxThis);
  await expect(box).toContainText(formatEtb(terms.entryFeeSantim, "en"));
  await expect(box).toContainText(
    formatEtb(
      terms.ladderSantim.reduce((sum, fee) => sum + fee, 0),
      "en",
    ),
  );
  await expect(box).toContainText(formatEtb(terms.maxSpendSantim, "en"));
  // F101: the entry, then the total after each bid; one clock-bar column per phase.
  await expect(page.locator("[data-chart] [data-bar]")).toHaveCount(terms.ladderSantim.length + 1);
  await expect(page.locator("[data-phases] li")).toHaveCount(terms.phases.length);

  // I2: the latest day that can be published, yesterday in Addis.
  const yesterday = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa" }).format(
    new Date(Date.now() - 86_400_000),
  );
  const served = await request.get(`${API}/public/hash/daily/${yesterday}`);
  // F101: the latest results, read without the token; at most 3 rows, each linking to a served drop's Winner page, or
  // See recent drops when none can be listed.
  const results = page.waitForResponse((r) => r.url() === `${API}/drops?status=results`);
  await page.goto("/fairness/");
  const read = await results;
  expect(read.status()).toBe(200);
  expect(read.request().headers()["authorization"]).toBeUndefined();
  const codes = ((await read.json()) as { items: { code: string }[] }).items.map((d) => d.code);
  const logs = page.locator("[data-recent-row]").getByRole("link", { name: copy.fairness.open });
  await expect(
    logs.first().or(page.getByRole("link", { name: new RegExp(copy.fairness.seeRecent) })),
  ).toBeVisible();
  const hrefs = await logs.evaluateAll((all) => all.map((a) => a.getAttribute("href")));
  expect(hrefs.length).toBeLessThanOrEqual(3);
  for (const href of hrefs) expect(codes).toContain(href!.replace("/winner/?code=", "")); // F103
  await page.getByRole("button", { name: copy.fairness.experts }).click();
  if (served.status() === 200) {
    const { rootHash } = (await served.json()) as { rootHash: string };
    await expect(page.getByText(rootHash.match(/.{1,8}/g)!.join(" "))).toBeVisible();
  } else {
    expect(served.status(), await served.text()).toBe(404);
    await expect(page.getByText(copy.fairness.dayPending)).toBeVisible();
  }
  console.log(
    `I1 from /config: entry ${terms.entryFeeSantim}, ${terms.ladderSantim.length} bids, max ${terms.maxSpendSantim} santim; I2 ${hrefs.length} results; ${yesterday}: ${served.status()}`,
  );
});

/** The account's receipts in a drop (0.13.31, B23b): `GET /drops/{id}/me`'s `bids`. */
async function receiptsOf(request: APIRequestContext, dropId: string) {
  const read = await request.get(`${API}/drops/${dropId}/me`, { headers: auth() });
  expect(read.status()).toBe(200);
  return (await read.json()) as Schemas["MyDropState"];
}

// F51 (0.13.31, B23b): the account's own receipts on drop-backend, after its bids in the live drop (F12e, F44).
test("F51: the account's receipts on drop-backend (0.13.31) — one per bid used, the ladder's fees, the spend; each its own row of the public log, and (you) on exactly those rows", async ({
  page,
  request,
}) => {
  expect(run.liveDropId, "the live join and bid didn't run").toBeTruthy();
  const dropId = run.liveDropId!;
  const mine = await receiptsOf(request, dropId);
  expect(mine.bids, "drop-backend must serve 0.13.31's MyDropState.bids (B23b)").toBeDefined();
  expect(mine.bidsUsed).toBeGreaterThan(0);
  expect(mine.bids).toHaveLength(mine.bidsUsed);
  expect(mine.bids.map((r) => r.bidNumber)).toEqual(
    Array.from({ length: mine.bidsUsed }, (_, i) => i + 1),
  );
  const drop = (await (await request.get(`${API}/drops/${dropId}`)).json()) as {
    code: string;
    ladderSantim: number[];
  };
  for (const receipt of mine.bids)
    expect(receipt.feeSantim).toBe(drop.ladderSantim[receipt.bidNumber - 1]);
  // The spend: the entry and the BALANCE receipts' fees (a FREE_TOKEN one moved no money).
  const fees = mine.bids
    .filter((r) => r.paidWith === "BALANCE")
    .reduce((sum, r) => sum + r.feeSantim, 0);
  expect(mine.spentSantim).toBe(mine.entryPaidSantim + fees);
  // Each receipt is the account's own row in the public log (its handle at the seq), and no other row is.
  const me = (await (await request.get(`${API}/me`, { headers: auth() })).json()) as Schemas["Me"];
  const from = Math.min(...mine.bids.map((r) => r.seq)) - 1;
  // A live drop's log is its players' (no watching without paying): read with the account's session.
  const logRead = await request.get(`${API}/drops/${dropId}/bids?afterSeq=${from}&limit=500`, {
    headers: auth(),
  });
  expect(logRead.status(), await logRead.text()).toBe(200);
  const log = (await logRead.json()) as { items: { seq: number; handle: string }[] };
  const ownSeqs = log.items.filter((row) => row.handle === me.handle).map((row) => row.seq);
  expect(ownSeqs.sort((a, b) => a - b)).toEqual(mine.bids.map((r) => r.seq));
  // The bid log: (you) on exactly the receipts' rows it shows.
  await signedIn(page);
  await page.goto(`/drop/bids/?code=${drop.code}`);
  await expect(page.locator("li[data-seq]").first()).toBeVisible({ timeout: 15_000 });
  const receiptSeqs = new Set(mine.bids.map((r) => String(r.seq)));
  await expect
    .poll(async () =>
      (
        await page
          .locator("li[data-seq]")
          .filter({ hasText: "(you)" })
          .evaluateAll((rows) => rows.map((row) => row.getAttribute("data-seq")))
      ).sort(),
    )
    .toEqual(
      (
        await page
          .locator("li[data-seq]")
          .evaluateAll((rows) => rows.map((r) => r.getAttribute("data-seq")))
      )
        .filter((seq) => receiptSeqs.has(seq ?? ""))
        .sort(),
    );
  console.log(
    `Receipts: ${mine.bids.length} for ${mine.bidsUsed} bids, spent ${mine.spentSantim} = entry + fees; (you) on their rows`,
  );
});

test("F34c: I5 Help on drop-backend — Report a problem from the live drop's code, the server's case on Sent, a replay with its key the stored case; 0.13.23's FLAG_OFF on the limits while safer play is off", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en;
  test.skip(!run.liveDropId, "the live join and bid didn't run: no drop to report about");
  const drop = (await (await request.get(`${API}/drops/${run.liveDropId}`)).json()) as {
    code: string;
    product: { name: string };
  };
  const config = (await (await request.get(`${API}/config`)).json()) as {
    flags: { saferPlay: boolean };
    support: { phone: string; chatUrl: string | null };
  };
  await page.addInitScript(
    ({ key, value }) => {
      if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
    },
    {
      key: SESSION_STORAGE_KEY,
      value: JSON.stringify({
        accessToken: run.accessToken,
        refreshToken: run.refreshToken,
        consentRequired: false,
      }),
    },
  );
  await page.goto(`/help/?code=${drop.code}`);
  const row = page.getByRole("button", { name: new RegExp(copy.help.report) });
  await expect(row).toContainText(drop.product.name);
  // Call us only for a real number from /config (a placeholder hides it); Chat only for an https: link.
  const call = page.getByRole("link", { name: copy.help.call });
  if (/^\+?[\d\s().-]+$/.test(config.support.phone.trim())) await expect(call).toBeVisible();
  else await expect(call).toHaveCount(0);
  await expect(page.getByRole("link", { name: copy.help.chat })).toHaveCount(
    config.support.chatUrl?.startsWith("https:") ? 1 : 0,
  );

  // 0.13.31: the account's receipts in the drop go with the report (the last 10), and the sheet counts them (F51).
  const receipts = (await receiptsOf(request, run.liveDropId!)).bids.slice(-10).map((r) => r.bidId);
  await row.click();
  const sheet = page.getByRole("dialog");
  if (receipts.length > 0) {
    const form = copy.help.formBids.match(/one \{([^}]*)\} other \{([^}]*)\}/)!;
    const counted = (receipts.length === 1 ? form[1]! : form[2]!).replace(
      "#",
      String(receipts.length),
    );
    await expect(sheet.getByText(counted)).toBeVisible();
  }
  await sheet.getByText(copy.help.cat.BID, { exact: true }).click();
  await sheet.getByRole("textbox", { name: copy.help.message }).fill("Smoke test: please ignore.");
  const sent = page.waitForResponse(
    (r) => r.url() === `${API}/support/cases` && r.request().method() === "POST",
  );
  await sheet.getByRole("button", { name: copy.help.send }).click();
  const answer = await sent;
  expect(answer.status(), await answer.text()).toBe(201);
  const { caseId } = (await answer.json()) as { caseId: string };
  await expect(sheet.getByRole("heading", { name: copy.help.sentTitle })).toBeVisible();
  await expect(sheet.getByText(caseId)).toBeVisible();

  // The app's key with the body it should have sent (the drop's id and, since 0.13.31, its receipts' ids; F51): the
  // stored 201, not a second case. The same key with any other body is 422, so this also shows the drop and the receipts
  // went with the report (the app's body is a stream Playwright can't read).
  const key = (await answer.request().allHeaders())["idempotency-key"]!;
  const replay = await request.post(`${API}/support/cases`, {
    headers: { ...auth(), "Idempotency-Key": key },
    data: {
      category: "BID",
      message: "Smoke test: please ignore.",
      dropId: run.liveDropId,
      ...(receipts.length > 0 ? { bidIds: receipts } : {}),
    },
  });
  expect(replay.status(), await replay.text()).toBe(201);
  expect(((await replay.json()) as { caseId: string }).caseId).toBe(caseId);

  // 0.13.23 (B20c): with safer play off the limits can't be changed, and nothing is stored.
  if (!config.flags.saferPlay) {
    const limits = await request.put(`${API}/me/limits`, {
      headers: { ...auth(), "Idempotency-Key": randomUUID() },
      data: { dailyLimitSantim: 20000 },
    });
    expect(limits.status(), await limits.text()).toBe(409);
    expect(((await limits.json()) as { code: string }).code).toBe("FLAG_OFF");
  }
  console.log(
    `I5 reported ${drop.code} as case ${caseId}, replayed with its key; limits with safer play ${config.flags.saferPlay ? "on" : "off"}`,
  );
});

/**
 * Two dev admins' tokens (drop-backend `make admin-token`, the second with `--sub`), space-separated: a cancel needs
 * one admin to ask and another to approve (contract: pause, resume and cancel). The smoke never prints them, but a
 * failed request's Playwright call log shows its headers (report.md, Gaps).
 */
const ADMIN_TOKENS = (process.env.SMOKE_ADMIN_TOKENS ?? "").split(/\s+/).filter(Boolean);

// F12e: a cancelled drop (PRD §8): every entry fee and bid fee paid in it comes back at once. A paid drop that starts
// within 10 minutes (`make seed-drop`'s, ETB 10): joined in F27c, or now; then, once LIVE on the server's clock, one
// paid bid and the two-admin cancel through the admin API. The app's result, H1 and H2 say what the server refunded.
test("F12e: a cancelled drop — the entry and the bid come back at once; the result, H1 and H2 say so", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en;
  test.skip(
    ADMIN_TOKENS.length < 2,
    "SMOKE_ADMIN_TOKENS needs two dev admins' tokens (README § Real-backend smoke)",
  );
  const admin = (i: 0 | 1) => ({ Authorization: `Bearer ${ADMIN_TOKENS[i]}` });
  // A fresh access token for what follows the wait (they last 15 minutes; review L1).
  await refreshTokens(request);
  for (const i of [0, 1] as const) {
    const probe = await request.get(`${API}/admin/drops`, { headers: admin(i) });
    test.skip(
      probe.status() === 401,
      "drop-backend refuses the dev admin tokens (401): its running `make dev` must load the dev admin key (ADMIN_JWT_PUBLIC_KEY_PATH, set only in the running stack until drop-backend's .env has it), or the tokens are past their 15 minutes",
    );
    expect(probe.status(), await probe.text()).toBe(200);
  }
  const upcoming = (
    (await (await request.get(`${API}/drops?status=upcoming`, { headers: auth() })).json())
      .items as (Listed & { startAt: string })[]
  )
    .filter(
      (drop) =>
        drop.status === "SCHEDULED" &&
        drop.entryFeeSantim > 0 &&
        Date.parse(drop.registrationOpensAt) <= Date.now() &&
        Date.parse(drop.startAt) - Date.now() < 10 * 60_000,
    )
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  const drop = upcoming[0];
  test.skip(
    !drop,
    "no paid drop starting within 10 minutes: run `make seed-drop`, then `pnpm smoke`",
  );
  const toStart = Math.max(0, Date.parse(drop!.startAt) - Date.now());
  test.setTimeout(toStart + 360_000); // F52: + the pause and resume, the notice's poll and H3
  if (!drop!.isRegistered) {
    const joined = await request.post(`${API}/drops/${drop!.id}/registrations`, {
      headers: { ...auth(), "Idempotency-Key": randomUUID() },
      data: { acknowledgeNonRefundable: true },
    });
    expect(joined.status(), await joined.text()).toBe(201);
  }
  // LIVE on the server's clock (the engine starts it), then one paid bid.
  await expect
    .poll(() => statusOf(request, drop!.id), { timeout: toStart + 90_000, intervals: [2_000] })
    .toBe("LIVE");
  await refreshTokens(request);
  const state = (await (
    await request.get(`${API}/drops/${drop!.id}/me`, { headers: auth() })
  ).json()) as { nextBidNumber: number };
  const bid = await request.post(`${API}/drops/${drop!.id}/bids`, {
    headers: { ...auth(), "Idempotency-Key": randomUUID() },
    data: { expectedBidNumber: state.nextBidNumber, useFreeToken: false },
  });
  expect(bid.status(), await bid.text()).toBe(201);
  const fee = ((await bid.json()) as { feeSantim: number }).feeSantim;
  const spent = (
    (await (await request.get(`${API}/drops/${drop!.id}/me`, { headers: auth() })).json()) as {
      spentSantim: number;
    }
  ).spentSantim;
  expect(spent).toBe(drop!.entryFeeSantim + fee);
  const before = await balanceOf(request);

  // F52: two admins pause the drop and resume it, its room open (in the room's context when the gate ran). The room
  // shows the paused line (no reason: the owner's call) with Bid off and the clock still, then runs again.
  const twoAdmins = async (action: "pause" | "resume", why: string) => {
    const first = await request.post(`${API}/admin/drops/${drop!.id}/${action}`, {
      headers: { ...admin(0), "Idempotency-Key": randomUUID() },
      data: { reason: why },
    });
    expect(first.status(), await first.text()).toBe(202);
    const { approvalId } = (await first.json()) as { approvalId: string };
    const second = await request.post(`${API}/admin/drops/${drop!.id}/${action}`, {
      headers: { ...admin(1), "Idempotency-Key": randomUUID() },
      data: { reason: why, approvalId },
    });
    expect(second.status(), await second.text()).toBe(200);
    return (await second.json()) as { status: string };
  };
  // Only with a minute left on the drop's clock: a close during the detour would make the account its winner.
  const { deadlineAt } = (await (await request.get(`${API}/drops/${drop!.id}`)).json()) as {
    deadlineAt: string | null;
  };
  const leftMs = deadlineAt === null ? 0 : Date.parse(deadlineAt) - Date.now();
  const seconds = (text: string | null) => {
    const [m, sec] = (text ?? "").split(":").map(Number);
    return m! * 60 + sec!;
  };
  const pausing = leftMs > 60_000;
  if (!pausing) {
    test.info().annotations.push({
      type: "F52: the pause and resume didn't run",
      description: `the drop had ${leftMs} ms left: too little for the detour before the cancel`,
    });
    console.log(`F52 room: the pause and resume didn't run — ${leftMs} ms left on ${drop!.code}`);
  }
  const watch = room && pausing ? await roomPage() : null;
  if (pausing)
    try {
      const bar = watch?.page.locator("button[data-state]");
      const timer = watch?.page.getByRole("timer").first();
      if (watch) {
        await watch.page.goto(`/drop/live/?code=${drop!.code}`);
        await expect(bar!).toHaveAttribute("data-state", "leading", { timeout: 15_000 });
      }
      expect(await twoAdmins("pause", "F52 smoke: a pause the room shows")).toMatchObject({
        status: "PAUSED",
      });
      let held: string | null = null;
      if (watch) {
        await expect(watch.page.getByText(copy.live.pausedStatus)).toBeVisible({ timeout: 10_000 });
        await expect(bar!).toHaveText(copy.live.pausedBtn);
        // No reason in the room: today's behaviour, with the owner (D4). This flips if the owner shows `paused.reason`.
        await expect(watch.page.getByText("F52 smoke: a pause the room shows")).toHaveCount(0);
        held = await timer!.textContent();
        expect(held, "the paused room's clock shows no time").toMatch(/^\d+:\d\d$/);
        await watch.page.waitForTimeout(2_000);
        await expect(timer!).toHaveText(held!);
      }
      expect(await twoAdmins("resume", "F52 smoke: the room runs again")).toMatchObject({
        status: "LIVE",
      });
      if (watch) {
        await expect(watch.page.getByText(copy.live.pausedStatus)).toHaveCount(0, {
          timeout: 10_000,
        });
        await expect(bar!).toHaveAttribute("data-state", "leading");
        const resumed = await timer!.textContent();
        await expect.poll(() => timer!.textContent(), { timeout: 5_000 }).not.toBe(resumed);
        // From the server's new deadline (now + the longer of the time left and the reset): never behind the held clock,
        // as a client keeping the old deadline would be, by the pause's length.
        expect(seconds(resumed)).toBeGreaterThanOrEqual(seconds(held) - 1);
      }
      console.log(
        `F52 room: ${drop!.code} paused by two admins${watch ? " (the room's paused line, Bid off, the clock still)" : " (no room: " + roomSkipped + ")"}, resumed${watch ? " (running)" : ""}`,
      );
    } finally {
      await watch?.page.close();
    }
  // The main room's socket wasn't closed meanwhile (the account's sockets are counted: 4409 past five).
  if (room) expect(room.serverCloses.get(room.sockets.at(-1)!)).toBeUndefined();

  // One admin asks (202, PENDING: nothing changes yet), another approves with its id (200: CANCELLED).
  const reason = "F12e smoke: a cancelled drop gives every fee back";
  const asked = await request.post(`${API}/admin/drops/${drop!.id}/cancel`, {
    headers: { ...admin(0), "Idempotency-Key": randomUUID() },
    data: { reason },
  });
  expect(asked.status(), await asked.text()).toBe(202);
  const approval = (await asked.json()) as { approvalId: string; status: string; action: string };
  expect(approval).toMatchObject({ action: "cancel", status: "PENDING" });
  expect(await statusOf(request, drop!.id)).toBe("LIVE");
  const applied = await request.post(`${API}/admin/drops/${drop!.id}/cancel`, {
    headers: { ...admin(1), "Idempotency-Key": randomUUID() },
    data: { reason: "F12e smoke: approved", approvalId: approval.approvalId },
  });
  expect(applied.status(), await applied.text()).toBe(200);
  expect(await applied.json()).toMatchObject({ status: "CANCELLED" });

  // At once: the balance is back by what was spent, and the ledger's refunds for this drop add up to it.
  expect(await balanceOf(request)).toBe(before + spent);
  const ledger = (await (
    await request.get(`${API}/wallet/ledger?group=REFUND`, { headers: auth() })
  ).json()) as { items: { type: string; dropId: string | null; amountSantim: number }[] };
  const refunds = ledger.items.filter((item) => item.dropId === drop!.id);
  // drop-backend's rows, as the contract implies them (one DROP_CANCEL_REFUND per bid; the entry's refund type is
  // only in the enum and the REFUND group, review C2): the entry back as ENTRY_FEE_REFUND.
  expect(
    refunds
      .map((item) => [item.type, item.amountSantim])
      .sort(([a], [b]) => String(a).localeCompare(String(b))),
  ).toEqual([
    ["DROP_CANCEL_REFUND", fee],
    ["ENTRY_FEE_REFUND", drop!.entryFeeSantim],
  ]);

  // F52: the account's DROP_CANCELLED for the drop carries what came back (its refund).
  run.cancelledDropId = drop!.id;
  run.cancelledRefundSantim = spent;
  const cancelled = await rowOf(request, auth(), "DROP_CANCELLED", drop!.id);
  expect(cancelled.params).toMatchObject({ amountSantim: spent });

  // The app: the result says cancelled, with the requester's reason and the refund; then H1 and H2.
  await signedIn(page);
  await page.goto(`/drop/result/?code=${drop!.code}`);
  await expect(page.getByRole("heading", { name: copy.resultStates.cancelTitle })).toBeVisible();
  await expect(page.getByText(reason)).toBeVisible();
  await expect(page.locator("[data-refund]")).toContainText(copy.resultStates.refund);
  await expect(page.locator("[data-refund]")).toContainText(
    new RegExp(`\\+${etbText(spent).source.replace(/\$$/, "")}(?![\\d.,])`),
  );
  await expect(page.locator("[data-balance-now]")).toHaveText(
    new RegExp(`^${copy.resultStates.balance}${etbText(before + spent).source}`),
  );
  await page.goto("/me/wallet/");
  await expect(page.getByText(etbText(before + spent)).first()).toBeVisible();
  await page.goto("/me/transactions/");
  const row = page
    .getByRole("listitem")
    .filter({ hasText: copy.transactions.rowRefund.replace("{product}", drop!.product.name) });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(oneOf(copy.transactions.refundSub, 1));
  await expect(row).toHaveText(new RegExp(`\\+${etbText(spent).source}`));
  // F52: H3's row for it, with the amount.
  await page.goto("/me/notifications/");
  await expect(
    page.getByRole("link").filter({
      hasText: copy.notifications.refund
        .replace("{product}", drop!.product.name)
        .replace("{refund}", formatEtb(spent, "en")),
    }),
  ).toHaveCount(1, { timeout: 15_000 });
  console.log(
    `cancelled ${drop!.code} after a bid: ${spent} santim back (entry ${drop!.entryFeeSantim} + bid ${fee}); the result, H1, H2 and H3 show it`,
  );
});

/**
 * F50 (0.13.30, B23c): H6's switch on drop-backend, for a consented winner on `/claim/status`. On and off both go
 * through: one PUT per tap, each with its own key, the server's Claim on the switch, GET /awards agreeing; the last
 * key's replay is the stored 200. An API not restarted onto drop-backend fce2cd9 sends no value: "Coming soon".
 */
async function photoSwitchOnServer(
  page: Page,
  request: APIRequestContext,
  dropId: string,
  headers: { Authorization: string },
) {
  const copy = MESSAGES.en;
  const served = (await (await request.get(`${API}/awards/${dropId}`, { headers })).json()) as {
    showDeliveryPhoto?: boolean;
  };
  if (served.showDeliveryPhoto === undefined) {
    await expect(page.getByText(copy.claimStatus.soon)).toBeVisible();
    console.log("F50: drop-backend before 0.13.30 (no showDeliveryPhoto): H6 says Coming soon");
    return;
  }
  const photo = page.getByRole("switch", { name: copy.claimStatus.share });
  await expect(photo).toHaveAttribute("aria-checked", String(served.showDeliveryPhoto));
  const keys: string[] = [];
  for (const show of [!served.showDeliveryPhoto, served.showDeliveryPhoto]) {
    const put = page.waitForRequest(
      (r) => r.method() === "PUT" && r.url() === `${API}/awards/${dropId}/photo-consent`,
    );
    await photo.click();
    const answer = await (await put).response();
    expect(answer?.status(), await answer?.text()).toBe(200);
    expect(await answer!.json()).toMatchObject({ showDeliveryPhoto: show });
    const key = (await put).headers()["idempotency-key"]!;
    expect(key).toMatch(UUID_V4);
    keys.push(key);
    await expect(photo).toHaveAttribute("aria-checked", String(show));
    await expect(photo).not.toHaveAttribute("aria-busy", "true");
    const read = (await (await request.get(`${API}/awards/${dropId}`, { headers })).json()) as {
      showDeliveryPhoto: boolean;
    };
    expect(read.showDeliveryPhoto).toBe(show);
  }
  expect(new Set(keys).size).toBe(2);
  const replay = await request.put(`${API}/awards/${dropId}/photo-consent`, {
    headers: { ...headers, "Idempotency-Key": keys[1]! },
    data: { show: served.showDeliveryPhoto },
  });
  expect(replay.status(), await replay.text()).toBe(200);
  expect(await replay.json()).toMatchObject({ showDeliveryPhoto: served.showDeliveryPhoto });
  console.log(
    `F50: H6's switch on drop-backend — on and off, two keys, the server's Claim and GET /awards agreeing, the replay stored`,
  );
}

test("F32b: the seed's winner claims the prize in the app — H4 with the KYC name read-only, the claim's 200, H5 with the own number, H6 with the mask; a sent name is NAME_LOCKED", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en;
  // F52: the seed's award by paging GET /winners (smoke wins push it off page 1), then by its code (`q`): alone.
  type WinnerRow = { dropId: string; code: string; winnerHandle: string };
  let win: WinnerRow | undefined;
  let pages = 0;
  for (let cursor: string | null = null; !win && pages < 100; pages += 1) {
    const answer = await request.get(`${API}/winners`, { params: cursor ? { cursor } : {} });
    expect(answer.status(), await answer.text()).toBe(200);
    const listed = (await answer.json()) as { items: WinnerRow[]; nextCursor: string | null };
    win = listed.items.find((item) => item.winnerHandle === WINNER.handle);
    cursor = listed.nextCursor;
    if (cursor === null) break;
  }
  test.skip(
    !win,
    `no seeded award in GET /winners's ${pages} page(s): \`make seed\` in ../drop-backend has one`,
  );
  const searched = await request.get(`${API}/winners`, { params: { q: win!.code } });
  expect(searched.status(), await searched.text()).toBe(200);
  const byCode = (await searched.json()) as { items: WinnerRow[] };
  expect(byCode.items.map((item) => item.dropId)).toEqual([win!.dropId]);
  const verified = await verifyByPhone(request, WINNER.phone, { skipWhenCapped: true });
  expect(verified.result).toBe("SIGNED_IN");
  const headers = { Authorization: `Bearer ${verified.session.accessToken}` };
  const me = (await (await request.get(`${API}/me`, { headers })).json()) as {
    consentRequired: boolean;
    currentConsentVersion: string;
  };
  if (me.consentRequired) {
    const consent = await request.post(`${API}/me/consent`, {
      headers: { ...headers, "Idempotency-Key": randomUUID() },
      data: { version: me.currentConsentVersion, isAdult: true },
    });
    expect(consent.status(), await consent.text()).toBe(204);
  }
  const before = (await (
    await request.get(`${API}/awards/${win!.dropId}`, { headers })
  ).json()) as {
    status: string;
    nameEditable: boolean;
    detailsEditable: boolean;
    recipientName: string | null;
  };
  test.skip(!before.detailsEditable, `the seeded claim can't change any more (${before.status})`);
  // 0.13.16: a KYC name is read-only; sending one is NAME_LOCKED, and nothing changes.
  expect(before.nameEditable).toBe(false);
  const locked = await request.post(`${API}/awards/${win!.dropId}/claim`, {
    headers: { ...headers, "Idempotency-Key": randomUUID() },
    data: { contactPhone: WINNER.phone, recipientName: "Someone Else" },
  });
  expect(locked.status(), await locked.text()).toBe(422);
  expect(await locked.json()).toMatchObject({ code: "NAME_LOCKED" });

  await page.addInitScript(
    ({ key, value }) => {
      if (!window.sessionStorage.getItem(key)) window.sessionStorage.setItem(key, value);
    },
    {
      key: SESSION_STORAGE_KEY,
      value: JSON.stringify({
        accessToken: verified.session.accessToken,
        refreshToken: verified.session.refreshToken,
        consentRequired: false,
      }),
    },
  );
  // H4, by the drop's code: the KYC name read-only, the own number prefilled.
  await page.goto(`/claim/?code=${win!.code}`);
  const name = page.getByRole("textbox", { name: copy.claimConfirm.nameLabel });
  await expect(name).toHaveValue(before.recipientName!);
  await expect(name).toHaveAttribute("readonly");
  await expect(page.getByRole("textbox", { name: copy.claimConfirm.phoneLabel })).toHaveValue(
    grouped(WINNER.phone),
  );
  const sent = page.waitForRequest(
    (r) => r.method() === "POST" && r.url() === `${API}/awards/${win!.dropId}/claim`,
  );
  await page.getByRole("button", { name: copy.claimConfirm.cta }).click();
  const claimed = await (await sent).response();
  expect(claimed?.status(), await claimed?.text()).toBe(200);
  const key = (await sent).headers()["idempotency-key"]!;
  expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(await claimed!.json()).toMatchObject({ status: "DETAILS_CONFIRMED" });
  // The app sent no name for a KYC account (it would be NAME_LOCKED): its key replays with the number alone (the
  // same key with another body is 422). The request's body isn't readable here (as F30c's rename).
  const replay = await request.post(`${API}/awards/${win!.dropId}/claim`, {
    headers: { ...headers, "Idempotency-Key": key },
    data: { contactPhone: WINNER.phone },
  });
  expect(replay.status(), await replay.text()).toBe(200);
  // H5: the own number in full (H4 and H5 only), then H6 with the own mask (F66a D3).
  await expect(page).toHaveURL(new RegExp(`/claim/called/\\?code=${win!.code}`));
  await expect(
    page.getByRole("heading", { level: 1, name: copy.claimCallBack.title }),
  ).toBeVisible();
  await expect(page.getByText("+251 900 000 005")).toBeVisible();
  await page.getByRole("link", { name: copy.claimCallBack.status }).click();
  await expect(page).toHaveURL(new RegExp(`/claim/status/\\?code=${win!.code}`));
  await expect(page.getByText(ownMask(WINNER.phone)).first()).toBeVisible();
  await expect(page.locator("main")).not.toContainText("900 000 005");
  // F50 (0.13.30, B23c): H6's switch on drop-backend (the seed's winner has consented, above).
  await photoSwitchOnServer(page, request, win!.dropId, headers);
  console.log(
    `claimed the seeded award ${win!.code} as ${WINNER.handle}: DETAILS_CONFIRMED, H5 and H6 shown`,
  );
});

// F12e: the claim on a real award (F32b's step skips: no seeded award). The live drop the account leads closes on the
// server's clock — its deadline, then the engine's close — and the award is the account's: the result says so, and the
// claim runs in the app as a phone account makes it (a typed name, NAME_REQUIRED otherwise; the own number prefilled).
test("F12e: the live drop closes on the server's clock and the account won — the result, H4 with a typed name, the claim's 200, H5 with the own number, H6 with the mask", async ({
  page,
  request,
}) => {
  const copy = MESSAGES.en;
  test.skip(!run.leads, "the account didn't bid back to lead (the step before was skipped)");
  const dropId = run.liveDropId!;
  await refreshTokens(request); // before the wait too: the run can be past a token's 15 minutes (review L1)
  const read = await request.get(`${API}/drops/${dropId}`);
  expect(read.status(), await read.text()).toBe(200);
  const drop = (await read.json()) as {
    status: string;
    deadlineAt: string | null;
    product: { name: string };
  };
  // The server's deadline, never a fixed sleep: the close comes within a few seconds after it (none: closing now).
  const wait =
    (drop.deadlineAt === null ? 0 : Math.max(0, Date.parse(drop.deadlineAt) - Date.now())) + 90_000;
  test.setTimeout(wait + 210_000); // F52: + the two notices' polls and the rival's H3
  // F49 (F43's room 4a on drop-backend): the room cut off before the server's close (15 s ahead, or at once when it is
  // nearer), the drop ending meanwhile. While cut off: still the room, Bid off (Reconnecting…), never "Drop ended" nor
  // the result; back online, the result. A close too near to cut before it is said, and the room goes on as F44's.
  let cutBeforeClose = false;
  if (room) {
    let notRun: string | null = null;
    if (drop.deadlineAt === null) {
      notRun = "the drop had no deadline (closing already)";
    } else {
      const left = Date.parse(drop.deadlineAt) - Date.now();
      if (left <= 8_000) {
        notRun = `the server's close was ${left} ms away: too near to cut off before it`;
      } else {
        await room.page.waitForTimeout(Math.max(0, left - 15_000));
        await cutOff(room.context, room.sockets.slice(-1));
        await expect(room.page.getByText(copy.live.offBanner)).toBeVisible({ timeout: 5_000 });
        const status = await statusOf(request, dropId);
        cutBeforeClose = status === "LIVE";
        if (!cutBeforeClose)
          notRun = `the drop read ${status} once cut off: the cut came after the close`;
      }
    }
    if (notRun !== null) {
      await room.context.setOffline(false);
      // Shown by the reporter as well as the log: a run without it hasn't proven F49's fourth scenario.
      test
        .info()
        .annotations.push({ type: "F49: the outage case didn't run", description: notRun });
      console.log(`F49 room: the outage case didn't run — ${notRun}`);
    }
  }
  await expect
    .poll(() => statusOf(request, dropId), { timeout: wait, intervals: [5_000] })
    .toBe("AWARDED");
  // F44: the room, open since the account's bids, leaves for the result on the server's close.
  if (room) {
    if (cutBeforeClose) {
      // Time for a client that wrongly ended the drop by its own clock (past 0:00 by now) to leave for the result.
      await room.page.waitForTimeout(3_000);
      await expect(room.page).toHaveURL(new RegExp(`/drop/live/\\?code=${run.liveDropCode}`));
      await expect(room.page.locator("button[data-state]")).toHaveAttribute("data-state", "off");
      await expect(room.page.getByText(copy.live.endedStatus)).toHaveCount(0);
      await room.context.setOffline(false);
      console.log(
        `F49 room: cut off before the server's close — still the room while it ended (Bid off, no Drop ended); back online, the result`,
      );
    }
    await expect(room.page).toHaveURL(new RegExp(`/drop/result/\\?code=${run.liveDropCode}`), {
      timeout: 30_000,
    });
    console.log(
      `F44 room: ${run.liveDropCode} closed on the server's clock; the room went to its result`,
    );
    await room.context.close();
    room = undefined;
  }
  await refreshTokens(request); // and after it: the claim's screens and calls follow
  // F52: the server's notices of the win: PRIZE_WAITING to the account, WINNER_ANNOUNCED with the winner's handle to the
  // drop's other players (the rival from F31b), written a few seconds after the close; the rival's H3 shows it.
  const resultRead = await request.get(`${API}/drops/${dropId}/result`);
  expect(resultRead.status(), await resultRead.text()).toBe(200);
  const { winnerHandle } = (await resultRead.json()) as { winnerHandle: string };
  await rowOf(request, auth(), "PRIZE_WAITING", dropId);
  // The rival bid in this drop (F31b sets it with `rivalBid`, which `leads` needs). Its tokens are F31b's: refreshed
  // first, as the run can be past an access token's 15 minutes by now.
  expect(run.rival, "F31b's rival (it outbid the account in this drop)").toBeDefined();
  {
    const refreshed = await request.post(`${API}/auth/refresh`, {
      data: { refreshToken: run.rival!.session.refreshToken },
    });
    expect(refreshed.status(), await refreshed.text()).toBe(200);
    const session = (await refreshed.json()) as { accessToken: string; refreshToken: string };
    run.rival = {
      ...run.rival!,
      headers: { Authorization: `Bearer ${session.accessToken}` },
      session: { accessToken: session.accessToken, refreshToken: session.refreshToken },
    };
  }
  if (run.rival) {
    const announced = await rowOf(request, run.rival.headers, "WINNER_ANNOUNCED", dropId);
    expect(announced.params).toMatchObject({ handle: winnerHandle });
    const rivalPage = await page.context().newPage();
    try {
      await signedIn(rivalPage, run.rival.session);
      await rivalPage.goto("/me/notifications/");
      await expect(
        rivalPage.getByRole("link").filter({
          hasText: copy.notifications.winner
            .replace("{handle}", winnerHandle)
            .replace("{product}", drop.product.name),
        }),
      ).toHaveCount(1, { timeout: 15_000 });
    } finally {
      await rivalPage.close();
    }
    console.log(
      `F52 win: PRIZE_WAITING to ${winnerHandle}, WINNER_ANNOUNCED to ${run.rival.handle} (on its H3)`,
    );
  }
  const award = await request.get(`${API}/awards/${dropId}`, { headers: auth() });
  expect(award.status(), await award.text()).toBe(200);
  const awardBefore = await award.json();
  expect(awardBefore).toMatchObject({
    nameEditable: true,
    detailsEditable: true,
    recipientName: null,
  });
  // A phone account must type its name: without one the claim is NAME_REQUIRED, and nothing changes (review C5).
  const unnamed = await request.post(`${API}/awards/${dropId}/claim`, {
    headers: { ...auth(), "Idempotency-Key": randomUUID() },
    data: { contactPhone: PHONE },
  });
  expect(unnamed.status(), await unnamed.text()).toBe(422);
  expect(await unnamed.json()).toMatchObject({ code: "NAME_REQUIRED" });
  // The award read again is the same, field for field (F12f money N1).
  expect(await (await request.get(`${API}/awards/${dropId}`, { headers: auth() })).json()).toEqual(
    awardBefore,
  );
  // F45 (0.13.27, B22f): no CLAIM_UPDATE row for this prize before the claim (the refused one changed nothing).
  const claimUpdates = (inbox: { items: InboxRow[] }) =>
    inbox.items.filter((item) => item.type === "CLAIM_UPDATE" && item.dropId === dropId);
  const beforeClaim = await inboxOf(request, auth());
  expect(claimUpdates(beforeClaim)).toEqual([]);

  await signedIn(page);
  await page.goto(`/drop/result/?code=${run.liveDropCode}`);
  await expect(
    page.getByRole("heading", {
      name: copy.resultStates.wonTitle.replace("{product}", drop.product.name),
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: copy.resultStates.claim }).click();
  // H4: the name to type (an SMS account has no KYC name), the own number prefilled.
  await expect(page).toHaveURL(new RegExp(`/claim/\\?code=${run.liveDropCode}`));
  const name = page.getByRole("textbox", { name: copy.claimConfirm.nameLabel });
  await expect(name).toHaveValue("");
  await expect(name).toBeEditable();
  await expect(page.getByRole("textbox", { name: copy.claimConfirm.phoneLabel })).toHaveValue(
    grouped(PHONE),
  );
  await name.fill("Smoke Winner");
  const sent = page.waitForRequest(
    (r) => r.method() === "POST" && r.url() === `${API}/awards/${dropId}/claim`,
  );
  await page.getByRole("button", { name: copy.claimConfirm.cta }).click();
  const claimed = await (await sent).response();
  expect(claimed?.status(), await claimed?.text()).toBe(200);
  const result = await claimed!.json();
  expect(result).toMatchObject({ status: "DETAILS_CONFIRMED", recipientName: "Smoke Winner" });
  const key = (await sent).headers()["idempotency-key"]!;
  expect(key).toMatch(UUID_V4);
  // The same tap retried with its key and the body the app sends (the own number, the typed name): the stored 200. The
  // request's body isn't readable here (as F32b's), and the same key with another body would be a 422.
  const body = { contactPhone: PHONE, recipientName: "Smoke Winner" };
  const replay = await request.post(`${API}/awards/${dropId}/claim`, {
    headers: { ...auth(), "Idempotency-Key": key },
    data: body,
  });
  expect(replay.status(), await replay.text()).toBe(200);
  expect(await replay.json()).toEqual(result);
  // F45: the claim wrote one CLAIM_UPDATE row with its new status, in the inbox as soon as the 200 answered, unread;
  // the replay wrote none. The bell is up by it: the unread count rose by exactly the rows that are newly unread (the
  // worker's result notices can land meanwhile), this one among them.
  const afterClaim = await inboxOf(request, auth());
  const updates = claimUpdates(afterClaim);
  expect(updates, JSON.stringify(afterClaim.items.map((item) => item.type))).toHaveLength(1);
  expect(updates[0]).toMatchObject({
    params: { status: result.status },
    dropCode: run.liveDropCode,
    productName: drop.product.name,
    readAt: null,
  });
  const unreadBefore = new Set(
    beforeClaim.items.filter((item) => item.readAt === null).map((item) => item.id),
  );
  const newlyUnread = afterClaim.items.filter(
    (item) => item.readAt === null && !unreadBefore.has(item.id),
  );
  expect(newlyUnread.map((item) => item.id)).toContain(updates[0]!.id);
  expect(afterClaim.unreadCount - beforeClaim.unreadCount).toBe(newlyUnread.length);
  // H5: the own number in full (H4 and H5 only), then H6 with the mask.
  const digits = PHONE.slice(4);
  await expect(page).toHaveURL(new RegExp(`/claim/called/\\?code=${run.liveDropCode}`));
  await expect(
    page.getByRole("heading", { level: 1, name: copy.claimCallBack.title }),
  ).toBeVisible();
  await expect(
    page.getByText(`+251 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`),
  ).toBeVisible();
  await page.getByRole("link", { name: copy.claimCallBack.status }).click();
  await expect(page).toHaveURL(new RegExp(`/claim/status/\\?code=${run.liveDropCode}`));
  await expect(page.getByText(ownMask(PHONE)).first()).toBeVisible();
  await expect(page.locator("main")).not.toContainText(digits.slice(3));
  // F45 in the app: Home read afresh, its bell says the server's unread count; on H3 the claim's row, written from its
  // status, unread, opens H6, which reads the claim from GET /awards/{dropId}.
  // The count from Home's own read of GET /me: a worker notice landing between two reads can't make it disagree.
  const meRead = page.waitForResponse(
    (answer) => answer.url() === `${API}/me` && answer.request().method() === "GET",
  );
  await page.goto("/");
  const unread = ((await (await meRead).json()) as Schemas["Me"]).unreadNotifications;
  expect(unread).toBeGreaterThanOrEqual(afterClaim.unreadCount);
  await expect(page.getByRole("link", { name: bellName(unread) })).toBeVisible();
  await page.goto("/me/notifications/");
  // F52: the prize row (PRIZE_WAITING), next to the claim's.
  await expect(
    page.getByRole("link").filter({
      hasText: copy.notifications.prize.replace("{product}", drop.product.name),
    }),
  ).toHaveCount(1);
  const claimRow = page.getByRole("link").filter({
    hasText: copy.notifications.claim.DETAILS_CONFIRMED.replace("{product}", drop.product.name),
  });
  await expect(claimRow).toHaveCount(1);
  await expect(claimRow).toContainText(copy.notifications.claimSub);
  await expect(claimRow).toContainText(copy.notifications.unread);
  const awardRead = page.waitForResponse(
    (answer) => answer.url() === `${API}/awards/${dropId}` && answer.request().method() === "GET",
  );
  await claimRow.click();
  await expect(page).toHaveURL(new RegExp(`/claim/status/\\?code=${run.liveDropCode}`));
  expect((await awardRead).status()).toBe(200);
  // F50: H6's switch on the account's own award (it ticked the rules at sign-up), fresh each run: F32b's seeded award
  // falls off GET /winners' first page as smoke wins pile up.
  await photoSwitchOnServer(page, request, dropId, auth());
  run.claimed = true;
  console.log(
    `won ${run.liveDropCode} and claimed it in the app: DETAILS_CONFIRMED, H5 and H6 shown, one CLAIM_UPDATE row`,
  );
});

// F50 (0.13.30, request 022's B: "DELIVERED only"): the account's own award (fresh each run; the seed's stays
// editable) taken to DELIVERED by a dev OPS admin — a REACHED call, an agreed slot, out for delivery, delivered with the
// ID check — is DELIVERED on GET /winners, with no photo until B23f, and Winners shows the pill on its card. Near the
// end: a failure here skips only F52's Finished tab and F47b's Don't show.
test("F50: the account's win delivered on drop-backend — the dev admin's claim steps, GET /winners' deliveryStatus DELIVERED, the Delivered pill on Winners", async ({
  page,
  request,
}) => {
  test.skip(!run.claimed, "the account's win wasn't claimed (F12e's step was skipped)");
  test.skip(
    ADMIN_TOKENS.length < 1,
    "SMOKE_ADMIN_TOKENS needs a dev OPS admin's token (README § Real-backend smoke)",
  );
  const dropId = run.liveDropId!;
  const ops = { Authorization: `Bearer ${ADMIN_TOKENS[0]}` };
  const send = (method: "post" | "patch", path: string, data: object) =>
    request[method](`${API}/admin/claims/${dropId}${path}`, {
      headers: { ...ops, "Idempotency-Key": randomUUID() },
      data,
    });
  const reached = await send("post", "/attempts", { outcome: "REACHED" });
  test.skip(
    reached.status() === 401,
    "drop-backend refuses the dev admin token (401): its running `make dev` must load the dev admin key (ADMIN_JWT_PUBLIC_KEY_PATH), or the token is past its 15 minutes",
  );
  expect(reached.status(), await reached.text()).toBe(200);
  expect(await reached.json()).toMatchObject({ status: "CALLING" });
  const agreed = await send("patch", "", {
    status: "DELIVERY_AGREED",
    agreedSlot: { at: new Date(Date.now() + 86_400_000).toISOString(), place: "Bole, Addis Ababa" },
  });
  expect(agreed.status(), await agreed.text()).toBe(200);
  const out = await send("patch", "", { status: "OUT_FOR_DELIVERY" });
  test.skip(
    out.status() === 409,
    `PRIZE_FULFILLMENT_ENABLED is off on drop-backend (\`make flags-on\` in dev): ${await out.text()}`,
  );
  expect(out.status(), await out.text()).toBe(200);
  const delivered = await send("patch", "", {
    status: "DELIVERED",
    proof: { photoUrl: "https://media.drop.test/proof/smoke.jpg", idChecked: true },
  });
  expect(delivered.status(), await delivered.text()).toBe(200);
  expect(await delivered.json()).toMatchObject({ status: "DELIVERED" });
  const listed = (await (
    await request.get(`${API}/winners`, { params: { q: run.liveDropCode! } })
  ).json()) as {
    items: { dropId: string; deliveryStatus: string | null; deliveryPhotoUrl: string | null }[];
  };
  // DELIVERED, and no photo: the public one waits on B23f (and none was sent).
  expect(listed.items.find((item) => item.dropId === dropId)).toMatchObject({
    deliveryStatus: "DELIVERED",
    deliveryPhotoUrl: null,
  });
  const copy = MESSAGES.en;
  await page.goto("/winners/");
  await page.getByRole("searchbox", { name: copy.winners.search }).fill(run.liveDropCode!);
  const hero = page.locator("[data-hero]");
  await expect(hero).toContainText(run.liveDropCode!, { timeout: 15_000 });
  await expect(hero.locator("[data-delivered]")).toHaveText(copy.winners.delivered);
  await expect(page.getByText(/Delivery booked/)).toHaveCount(0);
  console.log(
    `F50: ${run.liveDropCode} delivered on drop-backend — GET /winners DELIVERED (no photo), the pill on Winners' hero`,
  );
});

// F52: My drops' Finished tab after the win and the cancel — the rows GET /me/drops?tab=finished gives, the won drop and
// the cancelled one among them. Then only F47b's Don't show (its own account).
test("F52: My drops' Finished tab on drop-backend — the won drop and the cancelled one, as GET /me/drops?tab=finished gives them", async ({
  page,
  request,
}) => {
  const ended = [run.claimed ? run.liveDropId : undefined, run.cancelledDropId].filter(
    (id): id is string => id !== undefined,
  );
  test.skip(ended.length === 0, "neither the win nor the cancel ran");
  await refreshTokens(request);
  const answer = await request.get(`${API}/me/drops?tab=finished`, { headers: auth() });
  expect(answer.status(), await answer.text()).toBe(200);
  const rows = (await answer.json()).items as { dropId: string; code: string }[];
  for (const dropId of ended) {
    expect(
      rows.map((row) => row.dropId),
      `${dropId} isn't in the Finished tab`,
    ).toContain(dropId);
  }
  await signedIn(page);
  await page.goto("/me/drops/?tab=finished");
  // One scroll since F104 (no tabs): the Finished section, which `?tab=finished` scrolls to.
  const panel = page.getByRole("region", { name: MESSAGES.en.myDrops.doneH });
  await expect(panel).toBeVisible({ timeout: 15_000 });
  // Each card by what only it has (every seeded drop is a "Seed phone", so never by name): the won drop's claim link
  // carries its code; the cancelled one (a fresh account has no other) shows its chip and the refund the server gave.
  const copy = MESSAGES.en;
  if (run.claimed) {
    const won = rows.find((row) => row.dropId === run.liveDropId)!;
    await expect(panel.locator(`a[href*="code=${won.code}"]`).first()).toBeVisible({
      timeout: 15_000,
    });
  }
  if (run.cancelledDropId) {
    const refund = formatEtb(run.cancelledRefundSantim!, "en");
    await expect(
      panel
        .getByRole("article")
        .filter({ hasText: copy.myDrops.cancelledChip })
        .filter({ hasText: `came back: ${refund}` }),
    ).toHaveCount(1, { timeout: 15_000 });
  }
  console.log(
    `F52 my drops: the Finished tab shows the won drop (its claim by code) and the cancelled one (its refund) among the server's ${rows.length} finished row(s)`,
  );
});

// F47b: "Don't show on Home" on a second fresh account, whose card is up (the new account's goes at its join). Last,
// after F50's and F52's steps on the live win, so a failure here skips nothing (review Q6; F12g QB1, pinned by
// e2e/smoke-order.test.ts).
test("F47b: Don't show on Home on drop-backend (0.13.29) — the patch with its key and the consent the account gave; the card goes on the server's 200; GET /me agrees", async ({
  page,
  request,
}) => {
  expect(run.consentVersion, "the /config step didn't run").toBeTruthy();
  const copy = MESSAGES.en.home;
  // A fresh number: no seed account's code limit to meet (drop-backend caps codes per number per day).
  const phone = `+2519${String(randomInt(0, 100_000_000)).padStart(8, "0")}`;
  const asked = await verifyByPhone(request, phone);
  expect(asked.result).toBe("PROFILE_REQUIRED");
  const signedUp = await request.post(`${API}/auth/signup`, {
    headers: { "Idempotency-Key": randomUUID() },
    data: {
      signupToken: asked.signupToken,
      handle: `Hide${String(randomInt(0, 100_000)).padStart(5, "0")}`,
      locale: "en",
      smsReminders: false,
      isAdult: true,
      consentVersion: run.consentVersion,
    },
  });
  expect(signedUp.status(), await signedUp.text()).toBe(201);
  const tokens = (await signedUp.json()) as Schemas["Session"];
  // It signed up with the current rules (review SEC1): the session the page gets says no consent is owed.
  expect(tokens.consentRequired).toBe(false);
  await signedIn(page, tokens);
  await page.goto("/");
  const card = page.getByRole("heading", { name: copy.gsTitle });
  await expect(card).toBeVisible({ timeout: 15_000 });
  // The request as the app sent it (as the join and bid steps read theirs), then the server's answer to it.
  const sent = page.waitForRequest(
    (r) => r.url() === `${API}/me/preferences` && r.method() === "PATCH",
  );
  await page.getByRole("button", { name: copy.gsHide }).click();
  const patch = await sent;
  // Chromium doesn't report this request's body (as the join step finds for its own): the server's answer below, the
  // preference true and GET /me agreeing, is what the patch carried.
  expect(patch.headers()["idempotency-key"]).toMatch(UUID_V4);
  const answer = (await patch.response())!;
  expect(answer.status(), await answer.text()).toBe(200);
  expect(((await answer.json()) as Schemas["Preferences"]).homeChecklistHidden).toBe(true);
  await expect(card).toHaveCount(0);
  const read = await request.get(`${API}/me`, {
    headers: { Authorization: `Bearer ${tokens.accessToken}` },
  });
  expect(read.status()).toBe(200);
  const me = (await read.json()) as Schemas["Me"];
  expect(me.onboarding).toEqual({ dropJoined: false, checklistHidden: true });
  expect(me.preferences.homeChecklistHidden).toBe(true);
  // The patch went with the current consent (review SEC1): the account's own, as the server keeps it.
  expect(me.consentVersion).toBe(run.consentVersion);
  expect(me.consentRequired).toBe(false);
  console.log(
    "Don't show on Home: the server's 200, the card gone, GET /me's onboarding and preference agree",
  );
});

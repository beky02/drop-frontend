// F26a AC2: "Don't show on Home" — one PATCH /me/preferences {homeChecklistHidden: true} with one Idempotency-Key,
// reused on its retries; the card goes only on the server's answer; a failed write (network, 403 CONSENT_REQUIRED)
// keeps it with an error line whose Try again sends the same key.
import { setupMockServer } from "@drop/api/mocks/node";
import { act, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { TAP_LATCH_MS } from "@drop/ui";
import { holdRequests, openScreen } from "../../test/screen";
import { GetStarted } from "./get-started";
import { useShowsGetStarted } from "./shows-get-started";
import type { HomeDeps } from "./home-data";
import { useHomeUi } from "./home-ui";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  useHomeUi.setState(useHomeUi.getInitialState(), true);
});
afterAll(() => mock.close());

function Slot(deps: HomeDeps) {
  return useShowsGetStarted(deps) ? <GetStarted {...deps} /> : <p>no card</p>;
}
const card = () => screen.queryByRole("heading", { name: "Get started" });
const patches = () => mock.log.filter((entry) => entry.op === "PATCH /me/preferences");
/** The Idempotency-Key of every PATCH that left the app (logged or refused by a scenario). */
const keysSent = (sent: { path: string; headers: string }[]) =>
  sent
    .filter((request) => request.path === "/me/preferences")
    .map((request) => /idempotency-key: (\S+)/i.exec(request.headers)?.[1]);

async function open(options: Parameters<typeof openScreen>[1] = {}) {
  mock.db.me.onboarding = { dropJoined: false, checklistHidden: false };
  mock.db.me.stats = { ...mock.db.me.stats, dropsJoined: 0 }; // a first visit (GET /me derives dropJoined, F47b)
  // As the live build runs it (no mock-build gate): since 0.13.29 nothing marks the patch's field (F47, review Q2).
  const screenOpen = await openScreen((deps) => <Slot {...deps} />, options);
  expect(await screen.findByRole("heading", { name: "Get started" })).toBeInTheDocument();
  return screenOpen;
}
const hide = () => act(() => screen.getByRole("button", { name: "Don't show on Home" }).click());

describe("Don't show on Home (F26a AC2)", () => {
  it("one PATCH with homeChecklistHidden and one key; the card stays until the answer, then goes", async () => {
    const gate = holdRequests("/me/preferences");
    await open({ delay: gate.delay });
    hide();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Don't show on Home/ })).toHaveAttribute(
        "aria-busy",
        "true",
      ),
    );
    expect(card()).toBeInTheDocument();
    gate.release();
    await waitFor(() => expect(card()).toBeNull());
    expect(patches()).toHaveLength(1);
    expect(patches()[0]).toMatchObject({ body: { homeChecklistHidden: true }, status: 200 });
    expect(patches()[0]!.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(mock.db.me.onboarding).toMatchObject({ checklistHidden: true });
  });

  it("a 429 is resent with the same key, and the card goes on its answer", async () => {
    mock.use("preferences:RATE_LIMITED", { once: true, retryAfterS: 1 });
    const { sent } = await open();
    hide();
    await waitFor(() => expect(card()).toBeNull(), { timeout: 3000 });
    const keys = keysSent(sent);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
  });

  // F42 (F41 Q9): a preference is a keyed write; the busy answer (503 INTERNAL + Retry-After) goes again once with its key.
  it("a busy 503 goes again once after its Retry-After, with the same key, and the card goes on its answer", async () => {
    // 3 s: longer than TanStack's own first retry delay (1 s), so only the Retry-After explains the wait (review Q5).
    mock.use("preferences:INTERNAL", { once: true, retryAfterS: 3 });
    const { sent } = await open();
    hide();
    await waitFor(() => expect(patches()).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 2000));
    expect(patches()).toHaveLength(1);
    await waitFor(() => expect(card()).toBeNull(), { timeout: 6000 });
    const keys = keysSent(sent);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
  }, 15_000);

  it("a busy 503 too long to wait through: the error line; Try again keeps the key (rule 5)", async () => {
    mock.use("preferences:INTERNAL", { once: true, retryAfterS: 30 });
    const { sent } = await open();
    hide();
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
    expect(keysSent(sent)).toHaveLength(1);
    await new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50));
    act(() => screen.getByRole("button", { name: "Try again" }).click());
    await waitFor(() => expect(card()).toBeNull());
    const keys = keysSent(sent);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
  });

  it("the network fails: the card stays with the error line; Try again sends the same key", async () => {
    mock.use("preferences:NETWORK", { once: true });
    const { sent } = await open();
    hide();
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
    expect(card()).toBeInTheDocument();
    // A real second tap (the button latches a double tap into one, TAP_LATCH_MS).
    await new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50));
    act(() => screen.getByRole("button", { name: "Try again" }).click());
    await waitFor(() => expect(card()).toBeNull());
    const keys = keysSent(sent);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
  });

  it("a definite refusal (422): the error line; the next tap is a new action with a new key (review Q6)", async () => {
    mock.use("preferences:VALIDATION", { once: true });
    const { sent } = await open();
    hide();
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
    await new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50));
    act(() => screen.getByRole("button", { name: "Try again" }).click());
    await waitFor(() => expect(card()).toBeNull());
    const keys = keysSent(sent);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
  });

  it("the card goes on the 200, without waiting for /me's refetch (review Q5)", async () => {
    const gate = holdRequests();
    const { session } = await open({ delay: gate.delay });
    gate.hold("/me");
    hide();
    await waitFor(() => expect(card()).toBeNull());
    expect(session.getSnapshot().status).toBe("signed-in");
    gate.release();
  });

  it("403 CONSENT_REQUIRED: the app asks for consent again (A1); nothing is saved, the card isn't hidden", async () => {
    mock.use("preferences:CONSENT_REQUIRED", { once: true });
    const { session } = await open();
    hide();
    await waitFor(() => expect(session.getSnapshot().consentRequired).toBe(true));
    expect(mock.db.me.onboarding).toMatchObject({ checklistHidden: false });
    expect(mock.db.me.preferences.homeChecklistHidden).not.toBe(true);
    // A1 answers it, as join and bid: on the way back the card is as it was, no error line, no Try again (F47).
    act(() => session.markConsented());
    expect(await screen.findByRole("heading", { name: "Get started" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Don't show on Home" })).toBeInTheDocument();
  });

  it("a replay's 200 without homeChecklistHidden (a patch first sent before 0.13.29) is not hidden: the card stays, and the next tap is a new action (F47)", async () => {
    let replays = 1;
    const { sent } = await open({
      answer: (path) => {
        if (path !== "/me/preferences" || replays-- <= 0) return undefined;
        // The stored answer of a patch the server took before the field existed: the preferences without it.
        const { homeChecklistHidden: _omitted, ...before } = mock.db.me.preferences;
        return Response.json(before);
      },
    });
    hide();
    await waitFor(() => expect(keysSent(sent)).toHaveLength(1));
    // The replayed 200 has landed: the button is no longer busy (review Q1).
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Don't show on Home" })).not.toHaveAttribute(
        "aria-busy",
        "true",
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50)); // the tap latch only
    expect(card()).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    act(() => screen.getByRole("button", { name: "Don't show on Home" }).click());
    await waitFor(() => expect(card()).toBeNull());
    const keys = keysSent(sent);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
    expect(mock.db.me.onboarding).toMatchObject({ checklistHidden: true });
  });
});

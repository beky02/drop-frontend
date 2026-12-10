// F32b AC 1 (F32's AC 5): the claim on the app's wiring and the mock. H4 takes a phone account's typed name, checked
// against `config.claimName` before it is sent; NAME_REQUIRED and NAME_LOCKED show under the name; one key per tap,
// kept after no answer for the same details. "Change name or phone" shows only while `detailsEditable`. H6's photo switch
// shows the server's value after the PUT. Each page sends a claim in another status to its own page (plan D1). The full
// own number shows on H4 and H5 only (rule 9).
import { AWARD_STALE_MS, queryKeys, type ApiClient, type Schemas } from "@drop/api";
import { focusManager } from "@tanstack/react-query";
import { createMockApi, FIXTURE_IDS, OWN_PHONE } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { act, fireEvent, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom } from "../../test/live-room";
import { CalledScreen } from "./called-screen";
import { ClaimPage } from "./claim-route";
import type { ClaimPath } from "./claim-view";
import { ConfirmScreen } from "./confirm-screen";
import { StatusScreen } from "./status-screen";

let search = new URLSearchParams();
const replace = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/claim/",
  useRouter: () => ({ push, replace, back: vi.fn() }),
  useSearchParams: () => search,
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

type Mock = ReturnType<typeof createMockApi>;
type Claim = Mock["db"]["claims"][string];
const { won } = FIXTURE_IDS;
let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
  replace.mockReset();
  push.mockReset();
});
afterEach(() => {
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

const SCREENS = {
  "/claim": ConfirmScreen,
  "/claim/called": CalledScreen,
  "/claim/status": StatusScreen,
};

async function open(
  path: ClaimPath,
  prepare: (mock: Mock) => void = () => {},
  {
    query = "",
    delay,
    api,
  }: {
    query?: string;
    delay?: (path: string) => Promise<void> | undefined;
    api?: (real: ApiClient) => ApiClient;
  } = {},
) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const code = mock.db.drops[won]!.code!;
  search = new URLSearchParams(`code=${code}${query}`);
  const Screen = SCREENS[path];
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.claim,
    ...(delay ? { delay } : {}),
    route: (deps) => (
      <ClaimPage
        path={path}
        screen={(props) => <Screen {...props} />}
        api={api ? api(deps.api) : deps.api}
        session={deps.session}
      />
    ),
  });
  await run(300);
  return { ...room, mock, code, claim: () => mock.db.claims[won]! };
}

// The sample's user is a phone account (phase 1, since F30e): no KYC name, so the winner types the recipient's
// (0.13.16). Only phase 2's telebirr login brings a KYC name, read-only.
const telebirrAccount = (mock: Mock) => {
  mock.db.me.displayName = "Selam Tesfaye";
  mock.db.me.verification = "TELEBIRR_KYC";
  mock.db.claims[won]!.recipientName = "Selam Tesfaye";
};
const setClaim = (change: Partial<Claim>) => (mock: Mock) =>
  Object.assign(mock.db.claims[won]!, change);
/** A claim past H4: confirmed under the name she typed. */
const confirmed = (status: Claim["status"], extra: Partial<Claim> = {}) =>
  setClaim({
    status,
    confirmedAt: "2026-11-27T17:15:00.000Z",
    recipientName: "Selam Tesfaye",
    ...extra,
  });

const nameField = () => screen.getByRole("textbox", { name: "Full name" });
const confirm = () => screen.getByRole("button", { name: /^Confirm & request a call/ });
const claimWrites = (sent: { path: string; idempotencyKey: string | null }[]) =>
  sent.filter((request) => request.path === `/awards/${won}/claim`);

/** `Element.prototype.scrollIntoView` (jsdom has none) as a spy, with `restore()` to put the original back. */
function withScroll() {
  const original = Element.prototype.scrollIntoView;
  const spy = Object.assign(vi.fn(), {
    restore: () => {
      Element.prototype.scrollIntoView = original;
    },
  });
  Element.prototype.scrollIntoView = spy;
  return spy;
}

describe("H4: a phone account types the recipient's name (F32b AC 1)", () => {
  it("opens empty, says what's missing without sending, then sends the name trimmed and goes to H5", async () => {
    const page = await open("/claim");
    expect(nameField()).toHaveValue("");
    expect(nameField()).not.toHaveAttribute("readonly");
    expect(nameField()).toHaveAccessibleDescription(
      "Must match your ID and your telebirr account. We check it when you get the prize.",
    );
    fireEvent.click(confirm());
    await run(300);
    expect(nameField()).toHaveAccessibleDescription("Enter your full name as it is on your ID.");
    expect(claimWrites(page.sent)).toHaveLength(0);

    fireEvent.change(nameField(), { target: { value: "  Selam Bekele  " } });
    await run(600);
    fireEvent.click(confirm());
    await run(600);
    expect(claimWrites(page.sent)).toHaveLength(1);
    expect(page.claim()).toMatchObject({
      status: "DETAILS_CONFIRMED",
      recipientName: "Selam Bekele",
    });
    expect(replace).toHaveBeenCalledWith(`/claim/called/?code=${page.code}`);
  });

  it("a claim marks /me stale (Me's prize button follows its pendingClaim) without reading it here (F57)", async () => {
    const page = await open("/claim");
    page.client.setQueryData(queryKeys.me, { cached: "before the claim" });
    fireEvent.change(nameField(), { target: { value: "Selam Bekele" } });
    await run(600);
    const from = page.mock.log.length;
    fireEvent.click(confirm());
    await run(600);
    expect(claimWrites(page.sent)).toHaveLength(1);
    expect(page.client.getQueryState(queryKeys.me)?.isInvalidated).toBe(true);
    expect(page.mock.log.slice(from).map((entry) => entry.op)).not.toContain("GET /me");
  });

  it("the name follows config.claimName: a digit first, too short, too long or another sign is refused before sending", async () => {
    const page = await open("/claim");
    for (const typed of ["1Selam", "Se", "S".repeat(61), "Selam_42"]) {
      fireEvent.change(nameField(), { target: { value: typed } });
      await run(600);
      fireEvent.click(confirm());
      await run(300);
      expect(nameField(), typed).toHaveAccessibleDescription(
        "Use 3–60 letters, spaces and . ' - only, starting with a letter.",
      );
    }
    expect(claimWrites(page.sent)).toHaveLength(0);
    // Ethiopic letters are a name too.
    fireEvent.change(nameField(), { target: { value: "ሰላም በቀለ" } });
    await run(600);
    fireEvent.click(confirm());
    await run(600);
    expect(page.claim().recipientName).toBe("ሰላም በቀለ");
  });

  it("NAME_REQUIRED from the server shows under the name", async () => {
    await open("/claim", (mock) => {
      mock.handlers.unshift(mock.scenario("claim:NAME_REQUIRED", { once: true }));
    });
    fireEvent.change(nameField(), { target: { value: "Selam Bekele" } });
    await run(600);
    fireEvent.click(confirm());
    await run(600);
    expect(nameField()).toHaveAccessibleDescription("Enter your full name as it is on your ID.");
    expect(replace).not.toHaveBeenCalled();
  });

  it("NAME_LOCKED shows under the name", async () => {
    await open("/claim", (mock) => {
      mock.handlers.unshift(mock.scenario("claim:NAME_LOCKED", { once: true }));
    });
    fireEvent.change(nameField(), { target: { value: "Selam Bekele" } });
    await run(600);
    fireEvent.click(confirm());
    await run(600);
    expect(nameField()).toHaveAccessibleDescription(
      "This name comes from your telebirr account and can't be changed.",
    );
  });
});

describe("H4: a KYC name and the number (F32b AC 1, rule 9)", () => {
  it("a telebirr KYC name is read-only and never sent; the number is the user's own, in full", async () => {
    const page = await open("/claim", telebirrAccount);
    expect(nameField()).toHaveValue("Selam Tesfaye");
    expect(nameField()).toHaveAttribute("readonly");
    // Grouped as E2 writes it (F66a, QA3; 02-rules §12), sent as the plain number.
    const national = OWN_PHONE.slice(4);
    expect(screen.getByRole("textbox", { name: "Phone number" })).toHaveValue(
      `${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`,
    );
    fireEvent.click(confirm());
    await run(600);
    // Sent without a name: a KYC account sending one would be NAME_LOCKED.
    expect(page.claim()).toMatchObject({
      status: "DETAILS_CONFIRMED",
      recipientName: "Selam Tesfaye",
      contactPhone: OWN_PHONE,
    });
    expect(page.mock.log.find((entry) => entry.op === "POST /awards/{dropId}/claim")!.status).toBe(
      200,
    );
  });

  it("with the keyboard up, focusing the number scrolls Confirm into view once it has risen (F66a, QA3)", async () => {
    await open("/claim", telebirrAccount);
    const scrolled = withScroll();
    try {
      fireEvent.focus(screen.getByRole("textbox", { name: "Phone number" }));
      expect(scrolled).not.toHaveBeenCalled(); // not before the keyboard has risen
      await run(400);
      expect(scrolled).toHaveBeenCalledTimes(1);
      expect(scrolled.mock.contexts[0]).toBe(confirm().parentElement);
    } finally {
      scrolled.restore();
    }
  });

  it("focus that moves on before the keyboard has risen scrolls nothing (review Q5)", async () => {
    await open("/claim", telebirrAccount);
    const scrolled = withScroll();
    try {
      const field = screen.getByRole("textbox", { name: "Phone number" });
      fireEvent.focus(field);
      await run(100);
      fireEvent.blur(field);
      await run(400);
      expect(scrolled).not.toHaveBeenCalled();
    } finally {
      scrolled.restore();
    }
  });

  it("a number that isn't an Ethiopian mobile one is refused before sending", async () => {
    const page = await open("/claim");
    fireEvent.change(screen.getByRole("textbox", { name: "Phone number" }), {
      target: { value: "812345678" },
    });
    await run(600);
    fireEvent.click(confirm());
    await run(300);
    // The country code is read with the field, then its line (the kit's PhoneField).
    expect(screen.getByRole("textbox", { name: "Phone number" })).toHaveAccessibleDescription(
      "+251 Enter an Ethiopian mobile number, like 0912 345 678.",
    );
    expect(claimWrites(page.sent)).toHaveLength(0);
  });
});

describe("H4: one key per tap (rule 5; F32b AC 1)", () => {
  it("no answer: the resend keeps the key, and so does the next tap of the same details; another name is a new key", async () => {
    const page = await open("/claim", (mock) => {
      mock.handlers.unshift(mock.scenario("claim:NETWORK"));
    });
    fireEvent.change(nameField(), { target: { value: "Selam Bekele" } });
    await run(600);
    fireEvent.click(confirm());
    await run(3000);
    expect(screen.getByRole("alert")).toHaveTextContent("You're offline");
    fireEvent.click(confirm());
    await run(3000);
    const keys = claimWrites(page.sent).map((request) => request.idempotencyKey);
    // Two taps, each sent and resent once by TanStack: four requests, one key.
    expect(keys).toHaveLength(4);
    expect(new Set(keys).size).toBe(1);

    fireEvent.change(nameField(), { target: { value: "Selam Tesfaye" } });
    await run(600);
    fireEvent.click(confirm());
    await run(3000);
    const after = claimWrites(page.sent).map((request) => request.idempotencyKey);
    expect(new Set(after).size).toBe(2);
  });

  // F41: the claim's keyed write resends the busy answer (503 INTERNAL + Retry-After, 0.13.22's KeyBusy) like the others.
  it("a busy 503 goes again once after its Retry-After, with the same key, and lands (F41)", async () => {
    const page = await open("/claim", (mock) => {
      mock.handlers.unshift(mock.scenario("claim:INTERNAL", { once: true, retryAfterS: 2 }));
    });
    fireEvent.change(nameField(), { target: { value: "Selam Bekele" } });
    await run(600);
    fireEvent.click(confirm());
    await run(1_000);
    expect(claimWrites(page.sent)).toHaveLength(1); // not before its Retry-After
    await run(1_500);
    const keys = claimWrites(page.sent).map((request) => request.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
    expect(page.claim().status).not.toBe("UNCLAIMED"); // the resend landed
  });

  it("an answer ends the action: after NAME_LOCKED the next tap is a new key", async () => {
    const page = await open("/claim", (mock) => {
      mock.handlers.unshift(mock.scenario("claim:NAME_LOCKED", { once: true }));
    });
    fireEvent.change(nameField(), { target: { value: "Selam Bekele" } });
    await run(600);
    fireEvent.click(confirm());
    await run(600);
    fireEvent.click(confirm());
    await run(600);
    const keys = claimWrites(page.sent).map((request) => request.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
  });

  it("a 409 sends the winner to H6 with the notice", async () => {
    const page = await open("/claim", (mock) => {
      mock.handlers.unshift(mock.scenario("claim:INVALID_STATE", { once: true }));
    });
    fireEvent.change(nameField(), { target: { value: "Selam Bekele" } });
    await run(600);
    fireEvent.click(confirm());
    await run(600);
    expect(replace).toHaveBeenCalledWith(`/claim/status/?code=${page.code}&refused=1`);
  });
});

describe("each page shows its own claim (plan D1)", () => {
  it("H4 sends a claim past its details to H6", async () => {
    const page = await open("/claim", confirmed("DELIVERY_AGREED"));
    expect(replace).toHaveBeenCalledWith(`/claim/status/?code=${page.code}`);
    expect(screen.queryByRole("textbox", { name: "Full name" })).toBeNull();
  });

  it("H5 sends an unclaimed claim to H4", async () => {
    const page = await open("/claim/called");
    expect(replace).toHaveBeenCalledWith(`/claim/?code=${page.code}`);
  });

  it("H4 takes a confirmed claim to change its details (Change name or phone)", async () => {
    await open("/claim", confirmed("DETAILS_CONFIRMED"));
    expect(replace).not.toHaveBeenCalled();
    expect(nameField()).toHaveValue("Selam Tesfaye");
  });
});

describe("H5 and H6: Change name or phone only while the details can change (F32b AC 1)", () => {
  it("H5: the number in full, the steps, calls come from the call desk's number, and the link while editable", async () => {
    const page = await open("/claim/called", confirmed("DETAILS_CONFIRMED"));
    expect(screen.getByRole("heading", { level: 1, name: "We'll call you" })).toBeInTheDocument();
    expect(screen.getByText("+251 912 345 142")).toBeInTheDocument();
    expect(screen.getByText(/Calls come from/)).toHaveTextContent(
      "Calls come from +251 11 000 0001",
    );
    expect(screen.getByRole("link", { name: "See prize status" })).toHaveAttribute(
      "href",
      `/claim/status/?code=${page.code}`,
    );
    expect(screen.getByRole("link", { name: "Change name or phone" })).toHaveAttribute(
      "href",
      `/claim/?code=${page.code}`,
    );
  });

  it("H5: the board's back arrow to the finished drops, in place of the Close (F109 plan D6)", async () => {
    await open("/claim/called", confirmed("DETAILS_CONFIRMED"));
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute(
      "href",
      "/me/drops/?tab=finished",
    );
    expect(screen.queryByRole("link", { name: "Close" })).toBeNull();
  });

  it("H6 while a call is due: the link; once delivery is agreed: none", async () => {
    await open("/claim/status", confirmed("CALLING"));
    expect(screen.getByRole("link", { name: "Change name or phone" })).toBeInTheDocument();
  });

  it("H6 once delivery is agreed: no Change name or phone, only Help", async () => {
    await open("/claim/status", confirmed("DELIVERY_AGREED"));
    expect(screen.queryByRole("link", { name: "Change name or phone" })).toBeNull();
    expect(screen.getByRole("link", { name: "Help" })).toHaveAttribute("href", "/help/");
  });
});

describe("H6: the timeline and the number (rule 9; plan D8)", () => {
  it("Claim received at confirmedAt, the current step marked, and the called number masked, never in full", async () => {
    await open("/claim/status", confirmed("DELIVERY_AGREED"));
    const steps = screen.getAllByRole("listitem");
    expect(steps.map((step) => step.querySelector("b")!.textContent)).toEqual([
      "Claim received",
      "Our team will call you",
      "Delivery arranged",
      "Delivered",
    ]);
    expect(steps[0]).toHaveTextContent("Yesterday, 8:15 PM");
    expect(steps[2]).toHaveAttribute("aria-current", "step");
    // The call is behind: the board's "within 24 hours" line is gone (F109 plan D8).
    expect(steps[1]).toHaveTextContent(/^Our team will call you$/);
    // The user's own screen: their number the own way (F66a, QA3; rule 9, 02-rules §13), on the prize card only.
    expect(document.body.textContent).not.toMatch(/912\s?345\s?142/);
    expect(screen.getByText("Selam Tesfaye · +251 9•• ••• 142")).toBeInTheDocument();
  });

  it("H6 polls nothing; the timeline shows the team's change the next time the page opens (the owner, 3 Dec 2026: 'On open only'; 06-acceptance §5, F36, F57b)", async () => {
    const page = await open("/claim/status", confirmed("CALLING"));
    const current = () =>
      screen
        .getAllByRole("listitem")
        .findIndex((step) => step.getAttribute("aria-current") === "step");
    const awardReads = () =>
      page.mock.log.filter((entry) => entry.op === "GET /awards/{dropId}").length;
    expect(current()).toBe(1); // Our team will call you
    const reads = awardReads();
    page.claim().status = "DELIVERY_AGREED"; // the team, in admin
    await run(5 * 60_000); // open for five minutes: no interval
    expect(awardReads()).toBe(reads);
    expect(current()).toBe(1);
    page.remount(); // opened again, past the claim's 2-minute lifetime
    await run(300);
    expect(awardReads()).toBe(reads + 1);
    expect(current()).toBe(2); // Delivery arranged
  });

  it("the 409's notice when sent here by H4", async () => {
    await open("/claim/status", confirmed("DELIVERY_AGREED"), { query: "&refused=1" });
    expect(screen.getByRole("status")).toHaveTextContent(
      "This can't be changed in the app any more.",
    );
  });
});

describe("H6: the delivery photo (F32b AC 1; plan D7)", () => {
  it("shows the server's value: busy while the PUT and the re-read are out, then on", async () => {
    let hold = true;
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const page = await open("/claim/status", confirmed("CALLING"), {
      delay: (path) => (hold && path === `/awards/${won}/photo-consent` ? held : undefined),
    });
    const toggle = () => screen.getByRole("switch", { name: /Show my delivery photo/ });
    expect(toggle()).toHaveAttribute("aria-checked", "false");
    fireEvent.click(toggle());
    await run(300);
    expect(toggle()).toHaveAttribute("aria-busy", "true");
    expect(toggle()).toHaveAttribute("aria-checked", "false");
    hold = false;
    release();
    await run(600);
    expect(toggle()).toHaveAttribute("aria-checked", "true");
    expect(toggle()).not.toHaveAttribute("aria-busy");
    const put = page.mock.log.filter((entry) => entry.op === "PUT /awards/{dropId}/photo-consent");
    expect(put).toHaveLength(1);
    expect(put[0]!.body).toEqual({ show: true });
    expect(put[0]!.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("an API before 0.13.30 (no showDeliveryPhoto): Coming soon instead of the switch (the fallback stays, F50)", async () => {
    await open("/claim/status", (mock) => {
      confirmed("CALLING")(mock);
      // Required since 0.13.30; an older API still answers without it (the deploy order).
      delete (mock.db.claims[won] as Partial<Schemas["Claim"]>).showDeliveryPhoto;
    });
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.getByText("Coming soon")).toBeInTheDocument();
  });
});

describe("review fixes (F32b)", () => {
  it("Q2: an answer that comes after the user left H4 moves nobody anywhere", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const page = await open("/claim", () => {}, {
      delay: (path) => (path === `/awards/${won}/claim` ? held : undefined),
    });
    fireEvent.change(nameField(), { target: { value: "Selam Bekele" } });
    await run(600);
    fireEvent.click(confirm());
    await run(300);
    page.view.unmount();
    release();
    await run(600);
    expect(page.claim().status).toBe("DETAILS_CONFIRMED");
    expect(replace).not.toHaveBeenCalled();
  });

  it("Q3: an UNCLAIMED claim past its deadline opens on H6 with the notice, never H4's form", async () => {
    const past = (mock: Mock) => {
      mock.db.claims[won]!.claimDeadline = "2026-11-27T00:00:00.000Z";
    };
    const page = await open("/claim", past);
    expect(replace).toHaveBeenCalledWith(`/claim/status/?code=${page.code}`);
    expect(screen.queryByRole("textbox", { name: "Full name" })).toBeNull();
    page.view.unmount();
    await open("/claim/status", past);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent(
      "This can't be changed in the app any more.",
    );
    expect(screen.queryByRole("link", { name: "Change name or phone" })).toBeNull();
  });

  it("SEC2: a link carrying refused=1 can't make an editable claim say it can't be changed", async () => {
    await open("/claim/status", confirmed("CALLING"), { query: "&refused=1" });
    expect(screen.queryByText(/This can't be changed in the app any more/)).toBeNull();
    expect(screen.getByRole("link", { name: "Change name or phone" })).toBeInTheDocument();
  });

  it("Q4: a new status settles an action whose answer never came: the next tap is a new key", async () => {
    const page = await open("/claim", (mock) => {
      confirmed("UNREACHABLE")(mock);
      mock.handlers.unshift(mock.scenario("claim:NETWORK"));
    });
    fireEvent.click(confirm());
    await run(3000);
    // The call desk moves the claim on and back while H4 stays open, each read on a return to the app past the claim's
    // 2-minute lifetime (no poll since F57b): the status it was sent from is the status again, but the action is settled.
    const backPastLifetime = async () => {
      await run(AWARD_STALE_MS + 1_000);
      act(() => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
      });
      await run(300);
    };
    page.claim().status = "CALLING";
    await backPastLifetime();
    page.claim().status = "UNREACHABLE";
    await backPastLifetime();
    focusManager.setFocused(undefined);
    page.mock.handlers.shift();
    fireEvent.click(confirm());
    await run(600);
    const keys = claimWrites(page.sent).map((request) => request.idempotencyKey);
    expect(new Set(keys).size).toBe(2);
  });

  it("C1/Q1: G7's Call me again with no answer says so, and the next tap resends the same key", async () => {
    const page = await open("/claim/status", (mock) => {
      confirmed("UNREACHABLE")(mock);
      mock.handlers.unshift(mock.scenario("callback:NETWORK"));
    });
    fireEvent.click(screen.getByRole("button", { name: "Call me again" }));
    await run(3000);
    expect(screen.getByRole("alert")).toHaveTextContent("You're offline");
    page.mock.handlers.shift();
    fireEvent.click(screen.getByRole("button", { name: "Call me again" }));
    await run(600);
    const keys = page.sent
      .filter((request) => request.path === `/awards/${won}/callback`)
      .map((request) => request.idempotencyKey);
    expect(new Set(keys).size).toBe(1);
    expect(page.claim().status).toBe("CALLBACK_REQUESTED");
  });

  // F41 review M4/C2: Call me again is a keyed write of the same rule: the busy answer goes again once with its key.
  it("G7's Call me again answered busy (503 + Retry-After): sent again once after it, with the same key (F41)", async () => {
    const page = await open("/claim/status", (mock) => {
      confirmed("UNREACHABLE")(mock);
      mock.handlers.unshift(mock.scenario("callback:INTERNAL", { once: true, retryAfterS: 2 }));
    });
    fireEvent.click(screen.getByRole("button", { name: "Call me again" }));
    const callbacks = () =>
      page.sent
        .filter((request) => request.path === `/awards/${won}/callback`)
        .map((request) => request.idempotencyKey);
    await run(1_000);
    expect(callbacks()).toHaveLength(1); // not before its Retry-After
    await run(1_500);
    expect(callbacks()).toHaveLength(2);
    expect(new Set(callbacks()).size).toBe(1);
    expect(page.claim().status).toBe("CALLBACK_REQUESTED"); // the resend landed
  });

  it("C1/Q1: G7's Call me again refused for the claim's state shows the notice", async () => {
    await open("/claim/status", (mock) => {
      confirmed("UNREACHABLE")(mock);
      mock.handlers.unshift(mock.scenario("callback:INVALID_STATE", { once: true }));
    });
    fireEvent.click(screen.getByRole("button", { name: "Call me again" }));
    await run(600);
    expect(screen.getByRole("status")).toHaveTextContent(
      "This can't be changed in the app any more.",
    );
  });

  it("M3/S5: a failed photo switch keeps the server's value, says so, and the next tap is a new key", async () => {
    const page = await open("/claim/status", (mock) => {
      confirmed("CALLING")(mock);
      mock.handlers.unshift(mock.scenario("photoConsent:NETWORK"));
    });
    const toggle = () => screen.getByRole("switch", { name: /Show my delivery photo/ });
    fireEvent.click(toggle());
    await run(3000);
    expect(toggle()).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't save this.");
    page.mock.handlers.shift();
    await run(600);
    fireEvent.click(toggle());
    await run(600);
    expect(toggle()).toHaveAttribute("aria-checked", "true");
    const keys = page.sent
      .filter((request) => request.path === `/awards/${won}/photo-consent`)
      .map((request) => request.idempotencyKey);
    // The failed tap (sent and resent once) and the next one: two keys.
    expect(new Set(keys).size).toBe(2);
  });
});

describe("H6's switch on the server (0.13.30, B23c; F50)", () => {
  const toggle = () => screen.getByRole("switch", { name: /Show my delivery photo/ });
  const keysSent = (page: Awaited<ReturnType<typeof open>>) =>
    page.sent
      .filter((request) => request.path === `/awards/${won}/photo-consent`)
      .map((request) => request.idempotencyKey);

  it("on while the rules wait: 403 CONSENT_REQUIRED asks for the consent (A1 takes the page, so nothing under the switch), sent once", async () => {
    const page = await open("/claim/status", confirmed("CALLING"));
    page.mock.db.me.consentVersion = null; // new rules came out meanwhile
    fireEvent.click(toggle());
    await run(1500);
    expect(page.session.getSnapshot().consentRequired).toBe(true);
    // The session gate hands the page to A1 (with the way back) and draws nothing meanwhile: no switch, no error line.
    expect(replace).toHaveBeenCalledWith(expect.stringMatching(/^\/welcome\/?\?next=/));
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(keysSent(page)).toHaveLength(1); // a refusal, never resent
  });

  it("off while the rules wait: the withdrawal is never gated behind the consent screen", async () => {
    const page = await open("/claim/status", confirmed("CALLING", { showDeliveryPhoto: true }));
    page.mock.db.me.consentVersion = null;
    expect(toggle()).toHaveAttribute("aria-checked", "true");
    fireEvent.click(toggle());
    await run(1500);
    expect(page.claim().showDeliveryPhoto).toBe(false);
    expect(toggle()).toHaveAttribute("aria-checked", "false");
    expect(page.session.getSnapshot().consentRequired).toBe(false);
  });

  it("a KeyBusy 503 (the same key's first request still running): resent once with the same key, then on", async () => {
    const page = await open("/claim/status", confirmed("CALLING"));
    page.use("photoConsent:INTERNAL", { status: 503, retryAfterS: 1, once: true });
    fireEvent.click(toggle());
    await run(3000);
    expect(toggle()).toHaveAttribute("aria-checked", "true");
    const keys = keysSent(page);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("the photo switch after a lost answer (review M3)", () => {
  it("the server kept the choice though no answer came: the re-read shows it", async () => {
    await open("/claim/status", (mock) => {
      confirmed("CALLING")(mock);
      mock.handlers.unshift(mock.scenario("photoConsent:LOST"));
    });
    const toggle = () => screen.getByRole("switch", { name: /Show my delivery photo/ });
    fireEvent.click(toggle());
    await run(3000);
    expect(toggle()).toHaveAttribute("aria-checked", "true");
  });
});

describe("G7, forfeited and not yours", () => {
  it("G7: the called number masked; Call me again sends one callback", async () => {
    const page = await open("/claim/status", confirmed("UNREACHABLE"));
    // G7 is the user's own screen too: the contract's own form, never the others' mask (F66a D3, the PM).
    expect(screen.getByText(/We tried calling/)).toHaveTextContent("+251 9•• ••• 142");
    // On one line: no-break spaces inside the number (F66a; core-ts masks, the screen applies noBreak; F70 review Q5).
    expect(screen.getByText(/We tried calling/).textContent).toContain(
      "+251\u00a09••\u00a0•••\u00a0142",
    );
    fireEvent.click(screen.getByRole("button", { name: "Call me again" }));
    await run(600);
    expect(
      page.mock.log.filter((entry) => entry.op === "POST /awards/{dropId}/callback"),
    ).toHaveLength(1);
    expect(page.claim().status).toBe("CALLBACK_REQUESTED");
  });

  it("forfeited: the claim has ended", async () => {
    await open("/claim/status", setClaim({ status: "FORFEITED" }));
    expect(
      screen.getByRole("heading", { name: "This prize can't be claimed any more" }),
    ).toBeInTheDocument();
  });

  it("a 403 reads as not the winner, never as not found", async () => {
    await open("/claim", (mock) => {
      mock.handlers.unshift(mock.scenario("award:FORBIDDEN"));
    });
    expect(
      screen.getByRole("heading", { name: "Only the winner can see this prize" }),
    ).toBeInTheDocument();
  });

  it("the read offline shows the offline state, and Try again reads it", async () => {
    const page = await open("/claim", (mock) => {
      mock.handlers.unshift(mock.scenario("award:NETWORK"));
    });
    await run(5000);
    expect(screen.getByText(/You're offline/)).toBeInTheDocument();
    page.mock.handlers.shift(); // the network is back
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await run(600);
    expect(screen.getByRole("textbox", { name: "Full name" })).toBeInTheDocument();
  });
});

describe("F109: the owner's final boards (row 12)", () => {
  const addisDay = (iso: string) =>
    new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "Africa/Addis_Ababa",
    }).format(new Date(iso));

  it("H4's prize card: YOU WON and the won line from the drop's result (its close, the bids and the server's spend)", async () => {
    // The user's own spend and bids, set apart from the winner's line (ETB 15): the line reads `mine`, nothing else.
    const page = await open("/claim", (mock) => {
      Object.assign(mock.db.results[won]!.mine!, { bidsUsed: 4, spentSantim: 2_800 });
    });
    const result = page.mock.db.results[won]!;
    expect(result.winnerSpentSantim).not.toBe(2_800);
    expect(screen.getByText("YOU WON")).toBeInTheDocument();
    expect(
      screen.getByText(`Won on ${addisDay(result.closedAt!)} · 4 bids · spent ETB 28`),
    ).toBeInTheDocument();
    // The amount on one line: a no-break space inside it (design review D2).
    expect(screen.getByText(/^Won on /).textContent).toContain("ETB\u00a028");
    // One read of the result, never polled with the claim.
    const reads = () => page.mock.log.filter((entry) => entry.op === "GET /drops/{dropId}/result");
    expect(reads()).toHaveLength(1);
    await run(5 * 60_000);
    expect(reads()).toHaveLength(1);
  });

  it("H4 without the result (offline): the card without the line, the form as ever", async () => {
    await open("/claim", (mock) => mock.handlers.unshift(mock.scenario("result:NETWORK")));
    await run(10_000);
    expect(screen.getByText("YOU WON")).toBeInTheDocument();
    expect(screen.queryByText(/^Won on /)).toBeNull();
    expect(nameField()).toBeInTheDocument();
    expect(confirm()).toBeEnabled();
  });

  it("H4: Not now to the finished drops; What happens next's three steps with their lines", async () => {
    await open("/claim");
    expect(screen.getByRole("link", { name: "Not now" })).toHaveAttribute(
      "href",
      "/me/drops/?tab=finished",
    );
    expect(screen.getByRole("heading", { name: "What happens next" })).toBeInTheDocument();
    expect(screen.getByText("We call you within 24 hours")).toBeInTheDocument();
    expect(screen.getByText("Delivery is free.")).toBeInTheDocument();
    expect(screen.getByText("The name must match your telebirr account.")).toBeInTheDocument();
  });

  it("H5: within 24 hours, the user's own number in full, the steps and the board's note", async () => {
    const page = await open("/claim/called", confirmed("DETAILS_CONFIRMED"));
    const product = page.mock.db.drops[won]!.product.name;
    expect(
      screen.getByText(
        `Our team will call Selam Tesfaye on this number within 24 hours to arrange delivery of your ${product}.`,
      ),
    ).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/\+251\s912\s345\s142/);
    expect(
      screen.getByText(
        "Keep your phone close. We call from DROP support and never ask for your telebirr PIN.",
      ),
    ).toBeInTheDocument();
  });

  it("H6 while the call is due: the board's 'within 24 hours' line on its step; Back to Your account", async () => {
    await open("/claim/status", confirmed("CALLING"));
    const steps = screen.getAllByRole("listitem");
    expect(steps[1]).toHaveAttribute("aria-current", "step");
    expect(steps[1]).toHaveTextContent("Within 24 hours. Keep your phone close.");
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/me/");
    expect(screen.getByRole("switch", { name: /Recent winners/ })).toHaveAccessibleDescription(
      "Only your nickname and the photo. You can change this later.",
    );
  });

  it("H6 past the call: its step loses the 'within 24 hours' line (plan D8)", async () => {
    await open("/claim/status", confirmed("DELIVERY_AGREED"));
    const steps = screen.getAllByRole("listitem");
    expect(steps[2]).toHaveAttribute("aria-current", "step");
    expect(steps[1]).not.toHaveTextContent("Within 24 hours");
  });
});

// F30c AC1: the rename sheet on the mock — one key per tap, kept for a resend of the same nickname after no answer, a
// 429 or a 503, and new after any answer or another nickname; each refusal's own line; nothing says the nickname
// changed before the 200, and `/me` is read again after it (never patched). The check's 400 ms and its pre-check.
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { isIdempotencyKey } from "@drop/api";
import { TAP_LATCH_MS } from "@drop/ui";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { useToasts } from "../../../state/toasts";
import { holdRequests } from "../../../test/screen";
import { renderLiveRoom } from "../../../test/live-room";
import { MeScreen } from "../me-screen";
import { meQuery } from "@drop/api";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { RouteDeps } from "../../../test/live-room";
import { LiveSlotsProvider } from "../../drops/live-slots";
import { HandleSheet } from "./handle-sheet";

let search = new URLSearchParams("sheet=handle");
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/me/",
  useRouter: () => ({ push: vi.fn(), replace, back: vi.fn() }),
  useSearchParams: () => search,
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    delete attributes.replace;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

type Mock = ReturnType<typeof createMockApi>;
let fake: FakeLive;
beforeEach(() => {
  fake = createFakeLive();
  search = new URLSearchParams("sheet=handle");
  replace.mockReset();
});
afterEach(() => {
  useToasts.setState(useToasts.getInitialState(), true);
});

/** Me with the rename sheet open. The sample's user is in a live drop, which locks a rename: out, unless `locked`. */
async function openSheet({
  prepare = () => {},
  delay,
  locale,
  locked = false,
  serverAheadMs = 0,
}: {
  prepare?: (mock: Mock) => void;
  delay?: (path: string) => Promise<void> | undefined;
  locale?: "en" | "am";
  locked?: boolean;
  /** How far the server's clock runs ahead of this phone's (its `X-Server-Time`, its "now"). */
  serverAheadMs?: number;
} = {}) {
  const mock = createMockApi({
    liveUrl: FAKE_LIVE_URL,
    now: () => new Date(Date.now() + serverAheadMs),
  });
  if (!locked) delete mock.db.myDrops[FIXTURE_IDS.galaxy];
  prepare(mock);
  await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.me,
    route: (deps) => <MeScreen {...deps} />,
    ...(delay ? { delay } : {}),
    ...(locale ? { locale } : {}),
  });
  const dialog = await screen.findByRole("dialog", {
    name: locale === "am" ? /ቅጽል/ : "Change your nickname",
  });
  const field = within(dialog).getByRole("textbox");
  await waitFor(() => expect(field).toHaveValue(mock.db.me.handle));
  const type = (value: string) => fireEvent.change(field, { target: { value } });
  const button = (name: string | RegExp) => within(dialog).getByRole("button", { name });
  return { mock, dialog, field, type, button };
}

type ScenarioArgs = Parameters<Mock["scenario"]>;
/** A mock scenario ahead of the handlers (`{ once: true }` answers one request). */
const use = (mock: Mock, ...[name, options]: ScenarioArgs) =>
  mock.handlers.unshift(mock.scenario(name, options));
/** The kit Button is never `disabled`: it is `aria-disabled` while off or loading. */
const isOff = (button: HTMLElement) => button.getAttribute("aria-disabled") === "true";
/** The field's line: what the input is described by (the rule's error, checking, free, or your own). */
const lineOf = (field: HTMLElement) =>
  document.getElementById(field.getAttribute("aria-describedby") ?? "")?.textContent ?? null;

const renames = (mock: Mock) => mock.log.filter((entry) => entry.op === "PATCH /me/handle");
const keysOf = (mock: Mock) => renames(mock).map((entry) => entry.idempotencyKey);
const checks = (mock: Mock) => mock.log.filter((entry) => entry.op === "GET /handles/check");
const meReads = (mock: Mock) => mock.log.filter((entry) => entry.op === "GET /me").length;
/** A real second tap: the kit Button latches a double tap into one (TAP_LATCH_MS). */
const nextTap = () => new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50));
const toastTitles = () => useToasts.getState().toasts.map((toast) => toast.title);

/** A free nickname typed and checked: Save is on. */
async function typeFree(sheet: Awaited<ReturnType<typeof openSheet>>, value = "Lidya_7") {
  sheet.type(value);
  await waitFor(() => expect(lineOf(sheet.field)).toBe("This nickname is free"));
  await waitFor(() => expect(isOff(sheet.button("Save"))).toBe(false));
}

describe("the rename sheet (F30c)", () => {
  it("the ✎ on the card opens it in place of /me (one /me in history)", async () => {
    search = new URLSearchParams();
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    await renderLiveRoom(fake, {
      mock,
      mocked: true,
      copy: PAGE_MESSAGES.me,
      route: (deps) => <MeScreen {...deps} />,
    });
    const edit = await screen.findByRole("button", { name: "Edit nickname" });
    expect(edit).toHaveAttribute("aria-haspopup", "dialog");
    act(() => edit.click());
    expect(replace).toHaveBeenCalledWith("/me/?sheet=handle");
  });

  it("opens on your nickname: it says so, sends no check, and Save is off", async () => {
    const sheet = await openSheet();
    expect(lineOf(sheet.field)).toBe("This is your nickname now.");
    expect(
      within(sheet.dialog).getByText(
        "You can change it once every 30 days. Changing only capital letters counts too.",
      ),
    ).toBeVisible();
    expect(isOff(sheet.button("Save"))).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(checks(sheet.mock)).toHaveLength(0);
  });

  it("asks the server 400 ms after the last key, once, then says free; a taken one is the field's error", async () => {
    const sheet = await openSheet();
    sheet.type("Lid");
    sheet.type("Lidya");
    sheet.type("Lidya_7");
    expect(isOff(sheet.button("Save"))).toBe(true);
    await waitFor(() => expect(lineOf(sheet.field)).toBe("This nickname is free"));
    // Said once to a screen reader too, politely.
    expect(within(sheet.dialog).getByRole("status")).toHaveTextContent("This nickname is free");
    expect(checks(sheet.mock).map((entry) => entry.query)).toEqual([{ handle: "Lidya_7" }]);
    expect(isOff(sheet.button("Save"))).toBe(false);
    sheet.type("Meron_19");
    await waitFor(() => expect(lineOf(sheet.field)).toBe("This nickname is taken. Try another."));
    expect(sheet.field).toHaveAttribute("aria-invalid", "true");
    expect(isOff(sheet.button("Save"))).toBe(true);
  });

  it("says what the rule rules out without a request: too short, too long, 6+ digits (a phone number never leaves)", async () => {
    const sheet = await openSheet();
    for (const [value, line] of [
      ["Li", "Use at least 3 characters."],
      ["L".repeat(17), "Use at most 16 characters."],
      ["Selam0911223344", "This nickname isn't allowed. Try another."],
      // A phone number being typed: digit-led, or in another digit set, is the rule's BAD_CHARACTERS at once.
      ["0911", "Use letters, numbers and _ only, starting with a letter."],
      ["+25191", "Use letters, numbers and _ only, starting with a letter."],
      ["Selam\u0660\u0669\u0661\u0661", "Use letters, numbers and _ only, starting with a letter."],
      ["Selam-42", "Use letters, numbers and _ only, starting with a letter."],
    ] as const) {
      sheet.type(value);
      await waitFor(() => expect(lineOf(sheet.field)).toBe(line));
      expect(isOff(sheet.button("Save"))).toBe(true);
    }
    expect(checks(sheet.mock)).toHaveLength(0);
  });

  it.each([
    // Letters the client can't tell from the rule's (é isn't one): the server's BAD_CHARACTERS.
    ["Séla_42", "Use letters, numbers and _ only, starting with a letter."],
    ["Selamሰላም", "Use Amharic or English letters, not both."],
  ])("the server's reason for %s has its own line", async (value, line) => {
    const sheet = await openSheet();
    sheet.type(value);
    await waitFor(() => expect(lineOf(sheet.field)).toBe(line));
    expect(isOff(sheet.button("Save"))).toBe(true);
  });

  it.each([
    ["TOO_SHORT", "Use at least 3 characters."],
    ["TOO_LONG", "Use at most 16 characters."],
    ["BAD_CHARACTERS", "Use letters, numbers and _ only, starting with a letter."],
    ["MIXED_SCRIPTS", "Use Amharic or English letters, not both."],
    ["NOT_ALLOWED", "This nickname isn't allowed. Try another."],
  ] as const)(
    "the rename's HANDLE_INVALID %s has its own line under the field",
    async (reason, line) => {
      const sheet = await openSheet();
      await typeFree(sheet);
      use(sheet.mock, "handle:HANDLE_INVALID", { once: true, reason });
      act(() => sheet.button("Save").click());
      await waitFor(() => expect(lineOf(sheet.field)).toBe(line));
      expect(sheet.field).toHaveAttribute("aria-invalid", "true");
      expect(isOff(sheet.button("Save"))).toBe(true);
    },
  );

  it("LOCKED_LIVE has its own line, which never says live alone", async () => {
    const sheet = await openSheet({ locked: true });
    await typeFree(sheet);
    act(() => sheet.button("Save").click());
    const alert = await within(sheet.dialog).findByRole("alert");
    expect(alert).toHaveTextContent(
      "You can't change your nickname while a drop you joined is live, paused or about to start. Try again after it ends.",
    );
    expect(sheet.mock.db.me.handle).toBe("Selam_42");
  });

  it.each([
    ["en", "You can change your nickname again from Dec 20, 2:45 PM."],
    ["am", "ቅጽል ስምዎን እንደገና መቀየር የሚችሉት ከዲሴም 20 2:45 ከሰዓት ጀምሮ ነው።"],
  ] as const)(
    "TOO_SOON (%s) says when, from nextChangeAt in the locale and Addis time; Save stays off",
    async (locale, line) => {
      const sheet = await openSheet({ locale });
      const save = () => sheet.button(locale === "am" ? "አስቀምጥ" : "Save");
      sheet.type("Lidya_7");
      await waitFor(() => expect(isOff(save())).toBe(false));
      use(sheet.mock, "handle:HANDLE_CHANGE_TOO_SOON", {
        once: true,
        nextChangeAt: "2026-12-20T11:45:00.000Z",
      });
      act(() => save().click());
      const alert = await within(sheet.dialog).findByRole("alert");
      expect(alert.textContent).toBe(line);
      // Wait for the check's answer first (Save is off while a check runs, review Q7): free, yet Save stays off.
      sheet.type("Lidya_8");
      await waitFor(() =>
        expect(lineOf(sheet.field)).toBe(
          locale === "am" ? "ይህ ቅጽል ስም ነፃ ነው" : "This nickname is free",
        ),
      );
      expect(isOff(save())).toBe(true);
    },
  );

  it("a TOO_SOON without its date still keeps Save off and says the rule (review Q6)", async () => {
    const sheet = await openSheet();
    await typeFree(sheet);
    // A 409 the contract says can't happen (`nextChangeAt` is "always present with it"): answered once, by hand.
    const real = sheet.mock.fetch;
    Object.assign(sheet.mock, {
      fetch: (request: Request) => {
        if (request.method !== "PATCH" || !request.url.endsWith("/me/handle")) return real(request);
        Object.assign(sheet.mock, { fetch: real });
        return Promise.resolve(
          new Response(
            JSON.stringify({
              type: "about:blank",
              title: "Too soon",
              status: 409,
              code: "HANDLE_CHANGE_TOO_SOON",
            }),
            { status: 409, headers: { "Content-Type": "application/problem+json" } },
          ),
        );
      },
    });
    act(() => sheet.button("Save").click());
    expect(await within(sheet.dialog).findByRole("alert")).toHaveTextContent(
      "You can change it once every 30 days. Changing only capital letters counts too.",
    );
    expect(isOff(sheet.button("Save"))).toBe(true);
  });

  it("TOO_SOON up front from Me.handleChangeableAt (B22), before any tap", async () => {
    const sheet = await openSheet({
      prepare: (mock) => {
        mock.db.me.handleChangeableAt = "2099-01-01T09:00:00.000Z";
      },
    });
    expect(await within(sheet.dialog).findByRole("alert")).toHaveTextContent(
      "You can change your nickname again from Jan 1, 12:00 PM.",
    );
    sheet.type("Lidya_7");
    await waitFor(() => expect(lineOf(sheet.field)).toBe("This nickname is free"));
    expect(isOff(sheet.button("Save"))).toBe(true);
  });

  it("allowed now is the time of the answer, judged on the server's clock: a phone 3 hours behind sees no block; a real one still shows (0.13.26; review Q1)", async () => {
    const HOURS_3 = 3 * 3600_000;
    const allowed = await openSheet({ serverAheadMs: HOURS_3 });
    // The server's "allowed now" is 3 hours ahead of this phone's clock: no block, Save on.
    allowed.type("Lidya_7");
    await waitFor(() => expect(lineOf(allowed.field)).toBe("This nickname is free"));
    expect(within(allowed.dialog).queryByRole("alert")).toBeNull();
    expect(isOff(allowed.button("Save"))).toBe(false);
    cleanup();
    // A block 2 hours ahead on the server's clock (5 hours on this phone's): shown.
    const blocked = await openSheet({
      serverAheadMs: HOURS_3,
      prepare: (mock) =>
        void (mock.db.me.handleChangeableAt = new Date(
          Date.now() + HOURS_3 + 2 * 3600_000,
        ).toISOString()),
    });
    expect(await within(blocked.dialog).findByRole("alert")).toHaveTextContent(
      "You can change your nickname again from",
    );
  });

  it("nothing says changed before the 200 and /me's re-read; the card shows what /me says, never the 200's (not patched)", async () => {
    const gate = holdRequests("/me/handle");
    const sheet = await openSheet({ delay: gate.delay });
    await typeFree(sheet);
    const card = () =>
      screen
        .getAllByText(/^(Selam_42|Lidya_7|Lidya_9)$/, { selector: "span" })
        .map((node) => node.textContent);
    act(() => sheet.button("Save").click());
    await waitFor(() => expect(sheet.button(/^Save/)).toHaveAttribute("aria-busy", "true"));
    expect(card()).toEqual(["Selam_42"]);
    // The 200 arrives; `/me`'s re-read is held: still busy, nothing said, the card unchanged (no patch from the 200).
    const readsBefore = meReads(sheet.mock);
    gate.unhold("/me/handle");
    gate.hold("/me");
    act(() => gate.release());
    await waitFor(() => expect(renames(sheet.mock)).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(sheet.button(/^Save/)).toHaveAttribute("aria-busy", "true");
    expect(toastTitles()).toEqual([]);
    expect(card()).toEqual(["Selam_42"]);
    // The server says another nickname by the time `/me` answers: the card shows the server's, never the 200's.
    sheet.mock.db.me.handle = "Lidya_9";
    act(() => gate.release());
    await waitFor(() => expect(toastTitles()).toEqual(["Nickname changed"]));
    expect(replace).toHaveBeenCalledWith("/me/");
    await waitFor(() => expect(card()).toEqual(["Lidya_9"]));
    // `/me` read again: Me's own read, and the open sheet's rename window under the same key (F30e, review Q1).
    expect(meReads(sheet.mock)).toBe(readsBefore + 2);
  });

  it("the rename landed but both answers were lost: /me's re-read says so, and the sheet finishes as saved, no failure line", async () => {
    const gate = holdRequests();
    const sheet = await openSheet({ delay: gate.delay });
    await typeFree(sheet);
    use(sheet.mock, "handle:LOST");
    gate.hold("/me");
    act(() => sheet.button("Save").click());
    // The send and its resend with the key: both renamed (once) and lost. `/me`'s re-read is held.
    await waitFor(() => expect(renames(sheet.mock)).toHaveLength(2));
    expect(new Set(keysOf(sheet.mock)).size).toBe(1);
    act(() => gate.release());
    await waitFor(() => expect(toastTitles()).toEqual(["Nickname changed"]));
    expect(replace).toHaveBeenCalledWith("/me/");
    expect(sheet.mock.db.formerHandles).toEqual(["Selam_42"]);
    // The URL keeps the sheet open in this test (replace is a mock): it says no failure. The re-read `/me` says the
    // next rename is 30 days away (0.13.26), so the sheet's line is that, never a failure.
    expect(await within(sheet.dialog).findByRole("alert")).toHaveTextContent(
      "You can change your nickname again from",
    );
  });

  it("can't be closed while the rename is on its way: the answer is never hidden (review Q5)", async () => {
    const gate = holdRequests("/me/handle");
    const sheet = await openSheet({ delay: gate.delay });
    await typeFree(sheet);
    act(() => sheet.button("Save").click());
    await waitFor(() => expect(sheet.button(/^Save/)).toHaveAttribute("aria-busy", "true"));
    act(() => within(sheet.dialog).getByRole("button", { name: "Close" }).click());
    expect(replace).not.toHaveBeenCalled();
    act(() => gate.release());
    await waitFor(() => expect(toastTitles()).toEqual(["Nickname changed"]));
  });

  /** The sheet alone, opened and closed by a button (Me opens it from the URL). */
  function Toggled({ api, session }: RouteDeps) {
    const me = useQuery(meQuery(api));
    const [open, setOpen] = useState(true);
    return (
      <LiveSlotsProvider>
        <button type="button" onClick={() => setOpen((now) => !now)}>
          toggle
        </button>
        {me.data ? (
          <HandleSheet
            open={open}
            onClose={() => setOpen(false)}
            me={me.data}
            api={api}
            session={session}
          />
        ) : null}
      </LiveSlotsProvider>
    );
  }

  it("each opening starts afresh: no earlier answer, nickname or key; closed, it checks nothing (review Q3, Q4)", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    delete mock.db.myDrops[FIXTURE_IDS.galaxy];
    await renderLiveRoom(fake, {
      mock,
      mocked: true,
      copy: PAGE_MESSAGES.me,
      route: (deps) => <Toggled {...deps} />,
    });
    let dialog = await screen.findByRole("dialog", { name: "Change your nickname" });
    let field = within(dialog).getByRole("textbox");
    fireEvent.change(field, { target: { value: "Lidya_7" } });
    await waitFor(() => expect(lineOf(field)).toBe("This nickname is free"));
    use(mock, "handle:HANDLE_LOCKED_LIVE", { once: true });
    act(() => within(dialog).getByRole("button", { name: "Save" }).click());
    await within(dialog).findByRole("alert");
    // A new nickname typed, then shut before its 400 ms: no check goes out while it's closed.
    fireEvent.change(field, { target: { value: "Lidya_8" } });
    const toggle = screen.getByRole("button", { name: "toggle", hidden: true });
    act(() => toggle.click());
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(checks(mock).map((entry) => entry.query.handle)).not.toContain("Lidya_8");
    const checksBefore = checks(mock).length;
    act(() => toggle.click());
    dialog = await screen.findByRole("dialog", { name: "Change your nickname" });
    field = within(dialog).getByRole("textbox");
    expect(field).toHaveValue("Selam_42");
    expect(within(dialog).queryByRole("alert")).toBeNull();
    expect(checks(mock).length).toBe(checksBefore);
    fireEvent.change(field, { target: { value: "Lidya_7" } });
    await waitFor(() => expect(lineOf(field)).toBe("This nickname is free"));
    await nextTap();
    act(() => within(dialog).getByRole("button", { name: "Save" }).click());
    await waitFor(() => expect(toastTitles()).toEqual(["Nickname changed"]));
    const keys = keysOf(mock);
    expect(keys).toHaveLength(2);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it("no answer: the same key on its own resend and on Try again, and /me is read again", async () => {
    const sheet = await openSheet();
    await typeFree(sheet);
    use(sheet.mock, "handle:NETWORK", { once: true });
    use(sheet.mock, "handle:NETWORK", { once: true });
    const readsBefore = meReads(sheet.mock);
    act(() => sheet.button("Save").click());
    await within(sheet.dialog).findByText(
      "We couldn't save this. Check your connection and try again.",
    );
    expect(meReads(sheet.mock)).toBeGreaterThan(readsBefore);
    await nextTap();
    act(() => sheet.button("Try again").click());
    await waitFor(() => expect(toastTitles()).toEqual(["Nickname changed"]));
    const keys = keysOf(sheet.mock);
    expect(keys).toHaveLength(3);
    expect(isIdempotencyKey(keys[0]!)).toBe(true);
    expect(new Set(keys).size).toBe(1);
  });

  it.each([
    ["the busy 503", "handle:INTERNAL"],
    ["a 429", "handle:RATE_LIMITED"],
  ] as const)(
    "%s: waited through once with the same key, then Try again with it",
    async (_name, busy) => {
      const sheet = await openSheet();
      await typeFree(sheet);
      use(sheet.mock, busy, { once: true, retryAfterS: 1 });
      use(sheet.mock, busy, { once: true, retryAfterS: 1 });
      act(() => sheet.button("Save").click());
      await within(sheet.dialog).findByText(
        "We're busy right now. Try again in a moment.",
        {},
        { timeout: 3000 },
      );
      await nextTap();
      act(() => sheet.button("Try again").click());
      await waitFor(() => expect(toastTitles()).toEqual(["Nickname changed"]));
      const keys = keysOf(sheet.mock);
      expect(keys).toHaveLength(3);
      expect(new Set(keys).size).toBe(1);
    },
  );

  it("the rename landed but its answer was lost: the resend with its key gets the stored 200, renamed once", async () => {
    const sheet = await openSheet();
    await typeFree(sheet);
    use(sheet.mock, "handle:LOST", { once: true });
    act(() => sheet.button("Save").click());
    await waitFor(() => expect(toastTitles()).toEqual(["Nickname changed"]));
    const keys = keysOf(sheet.mock);
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
    expect(sheet.mock.db.formerHandles).toEqual(["Selam_42"]);
  });

  it("another nickname after a failed send is a new action: a new key (the same key with another body is 422)", async () => {
    const sheet = await openSheet();
    await typeFree(sheet);
    use(sheet.mock, "handle:NETWORK", { once: true });
    use(sheet.mock, "handle:NETWORK", { once: true });
    act(() => sheet.button("Save").click());
    await within(sheet.dialog).findByText(
      "We couldn't save this. Check your connection and try again.",
    );
    await typeFree(sheet, "Lidya_8");
    await nextTap();
    act(() => sheet.button("Save").click());
    await waitFor(() => expect(toastTitles()).toEqual(["Nickname changed"]));
    const keys = keysOf(sheet.mock);
    expect(keys).toHaveLength(3);
    expect(keys[2]).not.toBe(keys[0]);
    expect(sheet.mock.db.me.handle).toBe("Lidya_8");
  });

  it("an answer ends the action: the next tap is a new one with a new key", async () => {
    const sheet = await openSheet();
    await typeFree(sheet);
    use(sheet.mock, "handle:HANDLE_LOCKED_LIVE", { once: true });
    act(() => sheet.button("Save").click());
    await within(sheet.dialog).findByRole("alert");
    await nextTap();
    act(() => sheet.button("Save").click());
    await waitFor(() => expect(toastTitles()).toEqual(["Nickname changed"]));
    const keys = keysOf(sheet.mock);
    expect(keys).toHaveLength(2);
    expect(keys[1]).not.toBe(keys[0]);
  });
});

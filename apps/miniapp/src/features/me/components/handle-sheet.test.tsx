// F30c AC1: the rename sheet on the mock — one key per tap, kept for a resend of the same nickname after no answer, a
// 429 or a 503, and new after any answer or another nickname; each refusal's own line; nothing says the nickname
// changed before the 200, and `/me` is read again after it (never patched). The check's 400 ms and its pre-check.
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { isIdempotencyKey } from "@drop/api";
import { TAP_LATCH_MS } from "@drop/ui";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { useToasts } from "../../../state/toasts";
import { holdRequests } from "../../../test/screen";
import { renderLiveRoom } from "../../../test/live-room";
import { MeScreen } from "../me-screen";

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
}: {
  prepare?: (mock: Mock) => void;
  delay?: (path: string) => Promise<void> | undefined;
  locale?: "en" | "am";
  locked?: boolean;
} = {}) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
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
    const edit = await screen.findByRole("button", { name: "Edit name" });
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
    ] as const) {
      sheet.type(value);
      await waitFor(() => expect(lineOf(sheet.field)).toBe(line));
      expect(isOff(sheet.button("Save"))).toBe(true);
    }
    expect(checks(sheet.mock)).toHaveLength(0);
  });

  it.each([
    ["Selam-42", "Use letters, numbers and _ only, starting with a letter."],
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
    ["am", "ቅጽል ስምዎን እንደገና መቀየር የሚችሉት ከ"],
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
      expect(alert.textContent).toContain(line);
      if (locale === "am") expect(alert.textContent).not.toContain("Dec");
      sheet.type("Lidya_8");
      await new Promise((resolve) => setTimeout(resolve, 500));
      expect(isOff(save())).toBe(true);
    },
  );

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

  it("nothing says changed before the 200; then /me is read again and the card shows the server's nickname (never patched)", async () => {
    const gate = holdRequests("/me/handle");
    const sheet = await openSheet({ delay: gate.delay });
    await typeFree(sheet);
    const readsBefore = meReads(sheet.mock);
    act(() => sheet.button("Save").click());
    await waitFor(() => expect(renames(sheet.mock)).toHaveLength(0));
    await waitFor(() => expect(sheet.button(/^Save/)).toHaveAttribute("aria-busy", "true"));
    expect(screen.queryByText("Lidya_7", { selector: "span" })).toBeNull();
    expect(toastTitles()).toEqual([]);
    act(() => gate.release());
    await waitFor(() => expect(toastTitles()).toEqual(["Nickname changed"]));
    expect(meReads(sheet.mock)).toBeGreaterThan(readsBefore);
    expect(replace).toHaveBeenCalledWith("/me/");
    expect(await screen.findByText("Lidya_7", { selector: "span" })).toBeVisible();
  });

  const keysOf = (mock: Mock) => renames(mock).map((entry) => entry.idempotencyKey);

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

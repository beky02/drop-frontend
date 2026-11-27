// F2 Settings (F10a) on the app's real wiring against the shared mock API: Selam_42 signed in through the mock telebirr
// bridge (show my number OFF, drop reminders ON, ETB 300 / ETB 2,000 limits), or a browser outside telebirr.
import { isIdempotencyKey, queryKeys } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { createTelebirrBridge } from "@drop/telebirr";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { holdRequests, openScreen } from "../../test/screen";
import { SettingsScreen } from "./settings-screen";

vi.mock("next/navigation", () => ({
  usePathname: () => "/settings/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
// next/link needs Next's router; a plain anchor keeps the href the app built.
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
afterEach(() => mock.reset());
afterAll(() => mock.close());

const open = (options: Parameters<typeof openScreen>[1] = {}) =>
  openScreen((deps) => <SettingsScreen {...deps} />, { copy: PAGE_MESSAGES.settings, ...options });
const phoneSwitch = () => screen.getByRole("switch", { name: "Show my number to bidders" });
const remindersSwitch = () => screen.getByRole("switch", { name: "Drop reminders" });
const saves = () => mock.log.filter((entry) => entry.op === "PATCH /me/preferences");
const MASK = /They see \+251\s9••\s•••\s•42/;

describe("F2 — show my number (F10a AC 2)", () => {
  it("OFF for a new user: the server's value, and what bidders see then", async () => {
    await open();
    const shown = await screen.findByRole("switch", { name: "Show my number to bidders" });
    expect(shown).toHaveAttribute("aria-checked", "false");
    expect(shown).toHaveAccessibleDescription("They see “number hidden”");
  });

  it("ON when the server says so, with the mask bidders see", async () => {
    mock.db.me.preferences.showMaskedPhone = true;
    await open();
    const shown = await screen.findByRole("switch", { name: "Show my number to bidders" });
    expect(shown).toHaveAttribute("aria-checked", "true");
    expect(shown).toHaveAccessibleDescription(MASK);
  });

  it("no switch before /me has answered: none starts from a value the app made up", async () => {
    const gate = holdRequests("/me");
    await open({ delay: gate.delay });
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Settings"),
    );
    expect(screen.queryByRole("switch")).toBeNull();
    gate.release();
    expect(
      await screen.findByRole("switch", { name: "Show my number to bidders" }),
    ).toHaveAttribute("aria-checked", "false");
  });

  it("a tap saves with a new key and the switch moves only once the server answered and /me was read again", async () => {
    const gate = holdRequests();
    await open({ delay: gate.delay });
    await screen.findByRole("switch", { name: "Show my number to bidders" });
    gate.hold("/me/preferences");
    fireEvent.click(phoneSwitch());
    await waitFor(() => expect(phoneSwitch()).toHaveAttribute("aria-busy", "true"));
    expect(phoneSwitch()).toHaveAttribute("aria-checked", "false");
    // A second tap while it saves sends nothing.
    fireEvent.click(phoneSwitch());

    gate.hold("/me");
    gate.release();
    await waitFor(() => expect(saves().map((entry) => entry.status)).toEqual([200]));
    // The server said yes, but the switch shows /me: still OFF and busy until it is read again.
    expect(phoneSwitch()).toHaveAttribute("aria-checked", "false");
    expect(phoneSwitch()).toHaveAttribute("aria-busy", "true");
    gate.release();
    await waitFor(() => expect(phoneSwitch()).toHaveAttribute("aria-checked", "true"));
    expect(phoneSwitch()).not.toHaveAttribute("aria-busy");
    expect(phoneSwitch()).toHaveAccessibleDescription(MASK);
    expect(saves()[0]!.body).toEqual({ showMaskedPhone: true });
    expect(isIdempotencyKey(saves()[0]!.idempotencyKey)).toBe(true);

    // Off again: a new action, with a new key.
    gate.unhold("/me/preferences");
    gate.unhold("/me");
    fireEvent.click(phoneSwitch());
    await waitFor(() => expect(phoneSwitch()).toHaveAttribute("aria-checked", "false"));
    expect(saves().map((entry) => entry.body)).toEqual([
      { showMaskedPhone: true },
      { showMaskedPhone: false },
    ]);
    expect(saves()[1]!.idempotencyKey).not.toBe(saves()[0]!.idempotencyKey);
  });

  it("a save that fails leaves the server's value and says so", async () => {
    await open();
    await screen.findByRole("switch", { name: "Show my number to bidders" });
    mock.use("preferences:NETWORK", { once: true });
    fireEvent.click(phoneSwitch());
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "We couldn't save this. Check your connection and try again.",
      ),
    );
    expect(phoneSwitch()).toHaveAttribute("aria-checked", "false");
    expect(phoneSwitch()).not.toHaveAttribute("aria-busy");
    expect(mock.db.me.preferences.showMaskedPhone).toBe(false);
  });
});

describe("F2 — a failed re-read (F10a review Q1)", () => {
  it("a save and the re-read of /me both fail: the page stays, with the server's value and the alert", async () => {
    await open({ prepare: (client) => client.setQueryDefaults(queryKeys.me, { retryDelay: 0 }) });
    await screen.findByRole("switch", { name: "Show my number to bidders" });
    mock.use("preferences:NETWORK", { once: true });
    for (let attempt = 0; attempt < 3; attempt++) mock.use("me:NETWORK", { once: true });
    fireEvent.click(phoneSwitch());
    // The alert is always in the tree: wait for its text, not for it.
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/We couldn't save this/),
    );
    expect(screen.queryByRole("heading", { name: "You're offline" })).toBeNull();
    expect(phoneSwitch()).toHaveAttribute("aria-checked", "false");
  });
});

describe("F2 — the page (F10a AC 5)", () => {
  it("the profile from /me, the Play rows with the limits, the App rows", async () => {
    await open();
    expect(await screen.findByText("Selam_42")).toBeInTheDocument();
    expect(screen.getByText(/^\+251\s9••\s•••\s•42$/)).toBeInTheDocument();
    expect(screen.getByText("signed in with telebirr")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^How it works/ })).toHaveAttribute(
      "href",
      "/settings/how/",
    );
    expect(screen.getByRole("link", { name: /^Fairness/ })).toHaveAttribute(
      "href",
      "/settings/fairness/",
    );
    const limits = screen.getByRole("link", { name: /^My limits/ });
    expect(limits).toHaveAttribute("href", "/settings/limits/");
    expect(limits).toHaveAccessibleName(/^My limits\s?Daily ETB\s300 · monthly ETB\s2,000$/);
    expect(screen.getByRole("link", { name: /^Help & support/ })).toHaveAttribute(
      "href",
      "/settings/help/",
    );
    expect(screen.getByRole("group", { name: "Language" })).toBeInTheDocument();
    expect(remindersSwitch()).toHaveAttribute("aria-checked", "true");
    // No nav of its own: /settings isn't a tab route, and the shell draws none there (F24b).
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("drop reminders saves its own field only", async () => {
    await open();
    await screen.findByRole("switch", { name: "Drop reminders" });
    fireEvent.click(remindersSwitch());
    await waitFor(() => expect(remindersSwitch()).toHaveAttribute("aria-checked", "false"));
    expect(saves().map((entry) => entry.body)).toEqual([{ remindersEnabled: false }]);
  });

  it("the language is saved on the server with its own key", async () => {
    await open();
    await screen.findByRole("switch", { name: "Drop reminders" });
    fireEvent.click(screen.getByRole("button", { name: "አማርኛ" }));
    await waitFor(() => expect(saves().map((entry) => entry.body)).toEqual([{ locale: "am" }]));
    expect(isIdempotencyKey(saves()[0]!.idempotencyKey)).toBe(true);
  });

  it("outside telebirr: no profile or switches, nothing read for a user; the rows and the language", async () => {
    await open({ bridge: createTelebirrBridge(undefined) });
    expect(
      await screen.findByText(
        "Open DROP in telebirr to see your profile and change your settings.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("switch")).toBeNull();
    // No limits to show: the row is its label alone.
    expect(screen.getByRole("link", { name: "My limits" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Language" })).toBeInTheDocument();
    expect(mock.log.filter((entry) => entry.op === "GET /me")).toHaveLength(0);
  });

  it("/me offline: G3, and Try again reads it again", async () => {
    mock.use("me:NETWORK");
    await open({ prepare: (client) => client.setQueryDefaults(queryKeys.me, { retryDelay: 0 }) });
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    mock.reset();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Selam_42")).toBeInTheDocument();
  });
});

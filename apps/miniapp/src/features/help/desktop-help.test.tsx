// F99: Help & support on desktop (AC3, AC4), through HelpRoute at a desktop width: the board's title and intro, the
// phone's report row and questions (one open at a time, the first open), the board's break question only with
// `flags.saferPlay`, and the Telegram card only for a t.me link; the report sheet as the centred pop-up. No search and no
// Call us. Narrower, the phone page as it was (help.test.tsx).
import { setupMockServer } from "@drop/api/mocks/node";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { resetDesktopFailure } from "../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../shell/use-desktop";
import { openScreen } from "../../test/screen";
import { HelpRoute } from "./help-screen";

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  usePathname: () => "/help/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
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

const mock = setupMockServer();
const native = window.matchMedia;
let wide = true;
beforeAll(async () => {
  mock.listen();
  // The desktop chunk, loaded up front (its first import is real time).
  await import("./desktop-help");
});
beforeEach(() => {
  wide = true;
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  mock.reset();
  search = new URLSearchParams();
  window.matchMedia = native;
  resetDesktopFailure();
});
afterAll(() => mock.close());

async function open() {
  const app = await openScreen((deps) => <HelpRoute {...deps} />, {
    copy: PAGE_MESSAGES.help,
    mocked: true,
  });
  await screen.findByRole("heading", { level: 1, name: "Help & support" });
  // `/config` answered: the questions it decides are in.
  await screen.findByRole("button", { name: /How do I get more demo money/ });
  return app;
}

const questions = () =>
  within(document.querySelector<HTMLElement>("[data-faq]")!)
    .getAllByRole("button")
    .filter((button) => button.hasAttribute("aria-expanded"));
const names = () => questions().map((button) => button.textContent!.replace(/[+−]$/, ""));

describe("Help & support on desktop (F99)", () => {
  it("the board's page: the intro with its Telegram line, the report row, the phone's questions, the Telegram card", async () => {
    await open();
    expect(document.querySelector("[data-desktop-info=help]")).not.toBeNull();
    expect(
      screen.getByText(
        "Quick answers first. Still stuck? We answer on Telegram, every day 8 AM – 10 PM.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Report a problem with a drop")).toBeInTheDocument();
    expect(names()).toEqual([
      "Why is there an entry fee?",
      "Am I charged if my bid arrives late?",
      "What if a drop is cancelled?",
      "Can I tap Bid twice by mistake?",
      "How do I get my prize?",
      "Lost your phone?",
      "How do I get more demo money?",
    ]);
    // The first open, with the default drop's amounts.
    expect(questions()[0]).toHaveAttribute("aria-expanded", "true");
    await waitFor(() =>
      expect(
        document.getElementById(questions()[0]!.getAttribute("aria-controls")!),
      ).toHaveTextContent(
        /The ETB 10 entry fee and bid fees .* The most one drop can cost you is ETB 168\./,
      ),
    );
    const card = screen.getByRole("link", { name: "Open Telegram" });
    expect(card).toHaveAttribute("href", mock.db.config.support.chatUrl!);
    expect(card).toHaveAttribute("target", "_blank");
    expect(card).toHaveAttribute("rel", "noopener noreferrer");
    // Not on the board: the search and Call us.
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByRole("link", { name: "Call us" })).toBeNull();
  });

  it("one answer open at a time; a second tap closes it (AC4)", async () => {
    await open();
    fireEvent.click(questions()[2]!);
    expect(questions()[2]).toHaveAttribute("aria-expanded", "true");
    expect(questions()[0]).toHaveAttribute("aria-expanded", "false");
    const answer = document.getElementById(questions()[2]!.getAttribute("aria-controls")!)!;
    expect(answer).toBeVisible();
    expect(answer).toHaveTextContent(
      "Your entry fee and every bid go straight back to your balance.",
    );
    fireEvent.click(questions()[2]!);
    expect(questions()[2]).toHaveAttribute("aria-expanded", "false");
    expect(answer).not.toBeVisible();
  });

  it("phase 1: no break question while safer play is off; the board's last once it's on (AC3)", async () => {
    mock.db.config.flags = { ...mock.db.config.flags, saferPlay: false };
    const off = await open();
    expect(names()).not.toContain("How do I take a break?");
    off.view.unmount();

    mock.db.config.flags = { ...mock.db.config.flags, saferPlay: true };
    await open();
    await waitFor(() => expect(names().at(-1)).toBe("How do I take a break?"));
    fireEvent.click(questions().at(-1)!);
    expect(screen.getByText("Go to your account › My limits and choose how long.")).toBeVisible();
  });

  it("a support link that isn't Telegram: no card, and the intro without its Telegram line", async () => {
    mock.db.config.support = { ...mock.db.config.support, chatUrl: "https://chat.drop.et/help" };
    await open();
    expect(screen.getByText("Quick answers first.")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/We answer on Telegram/);
    expect(screen.queryByRole("link", { name: "Open Telegram" })).toBeNull();
  });

  it("the report opens as the centred pop-up from 1024 px (the kit Sheet's modal)", async () => {
    await open();
    const row = screen.getByText("Report a problem with a drop").closest("button, a")!;
    await waitFor(() => expect(row.tagName).toBe("BUTTON"));
    fireEvent.click(row);
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveClass("lg:max-w-[480px]");
  });

  it("the side menu marks Help & support (AC4)", async () => {
    await open();
    const menu = screen.getByRole("navigation", { name: "Help pages" });
    expect(within(menu).getByRole("link", { name: "Help & support" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("narrower than 1024 px: the phone page, its search and its own questions", async () => {
    wide = false;
    await openScreen((deps) => <HelpRoute {...deps} />, { copy: PAGE_MESSAGES.help, mocked: true });
    await screen.findByRole("heading", { level: 1, name: "Help & support" });
    expect(document.querySelector("[data-desktop-info]")).toBeNull();
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
    // The phone page keeps its paper and hides from 1024 px (CSS, before the width is known): two classes.
    expect(screen.getByRole("heading", { level: 1 }).closest(".min-h-dvh")).toHaveClass(
      "bg-paper",
      "lg:hidden",
    );
  });
});

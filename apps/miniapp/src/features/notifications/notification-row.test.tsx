// F32a AC 1: H3's rows. Each of the contract's 8 types is written by the app from its `params` in en and am (a missing
// message throws: no raw key), opens its screen (03-flows §11), and shows the API's amounts through `formatEtb()`. A
// type this build doesn't know, or a notice missing what its line needs, is the generic row: no link, no button role.
import { createMockApi, FIXTURE_IDS, otherTypeNotices } from "@drop/api/mocks";
import { I18nProvider } from "@drop/i18n";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { PageCopy, rootCopy } from "../../test/copy";
import { NotificationRow, type Notice } from "./components/notification-row";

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

const copy = PAGE_MESSAGES.notifications;
/** The sample's notices (the mock's fixtures) and the other four types, by type. */
const NOW = Date.parse("2026-11-28T09:00:00.000Z");
const sample = [
  ...createMockApi({ now: () => new Date(NOW) }).db.notifications,
  ...otherTypeNotices((ms) => new Date(NOW + ms).toISOString()),
];
const of = (type: Notice["type"]) =>
  structuredClone(sample.find((notice) => notice.type === type)!);

function show(notice: Notice, locale: "en" | "am" = "en", onOpen = vi.fn()) {
  const view = render(
    <I18nProvider {...rootCopy(copy)} locale={locale}>
      <PageCopy copy={copy}>
        <ul>
          <li>
            <NotificationRow notice={notice} nowMs={NOW} onOpen={onOpen} />
          </li>
        </ul>
      </PageCopy>
    </I18nProvider>,
  );
  return { ...view, onOpen };
}
const text = () => document.querySelector("li")!.textContent!.replaceAll("\u00a0", " ");

describe("NotificationRow (F32a AC 1)", () => {
  const EN: Record<Notice["type"], [title: string, sub: string | null]> = {
    OUTBID: ["Meron_19 outbid you on Galaxy A17", "Bid back · ETB 10"],
    PRIZE_WAITING: [
      "Your Galaxy A17 is waiting for you",
      "Confirm your name and phone so we can call you",
    ],
    DROP_STARTING: ["Galaxy A17 starts at 11:20 AM", "You're in"],
    WINNER_ANNOUNCED: ['Abel_77 won the LG 55" TV', "See how it was won"],
    // Request 023 (0.13.19): the refund in the notice; money-copy's approved line.
    DROP_CANCELLED: ["Galaxy A17 drop was cancelled · ETB 15 is back in your balance", null],
    DROP_POSTPONED: [
      'LG 55" TV moved to Today, 5:14 PM',
      "Your entry carries over and isn't refunded",
    ],
    CLAIM_UPDATE: ["Delivery of your Galaxy A17 is arranged", "See prize status"],
    DEMO_CREDIT: ["ETB 1,000 added to your balance", "Demo money"],
  };

  it("writes each type's line from its params in en: the title, the sub, then the time", () => {
    for (const [type, [title, sub]] of Object.entries(EN) as [
      Notice["type"],
      [string, string | null],
    ][]) {
      const { unmount } = show(of(type));
      expect(screen.getByText(title)).toBeInTheDocument();
      const lines = text();
      if (sub) expect(lines).toContain(`${sub} · `);
      // No sub: nothing but the time after the title (the refund's title has its own " · ").
      else expect(lines.replace(title, "")).not.toContain(" · ");
      unmount();
    }
  });

  it.each(["en", "am"] as const)(
    "the time never splits from its day part (%s; a no-break space, F12c D1)",
    (locale) => {
      show(of("OUTBID"), locale);
      const raw = document.querySelector("li")!.textContent!;
      expect(raw).toMatch(/\d{1,2}:\d{2}\u00a0\S/);
      expect(raw).not.toMatch(/\d{1,2}:\d{2} \S/);
    },
  );

  it("the refund's amount never splits from its ETB (a no-break space, design D1)", () => {
    show(of("DROP_CANCELLED"));
    expect(document.querySelector("li")!.textContent).toContain("ETB\u00a015");
  });

  it("a cancelled drop with nothing to refund (amountSantim 0, a free entry with no bids) names no amount (request 023)", () => {
    const free = { ...of("DROP_CANCELLED"), params: { amountSantim: 0 } };
    const { unmount } = show(free);
    expect(screen.getByText("Galaxy A17 drop was cancelled")).toBeInTheDocument();
    expect(text()).not.toMatch(/ETB|back in your balance/);
    unmount();
    // Amharic: money-copy's line, the amount formatted at render.
    show(of("DROP_CANCELLED"), "am");
    expect(text()).toContain("የGalaxy A17 ጨረታ ተሰርዟል · ETB 15 ወደ ቀሪ ሂሳብዎ ተመልሷል");
  });

  it("writes each type in am too: its own line with the API's names, never the English or a key", () => {
    for (const type of Object.keys(EN) as Notice["type"][]) {
      const { unmount } = show(of(type), "am");
      const lines = text();
      expect(lines).not.toContain(EN[type][0]);
      expect(lines).not.toMatch(/notifications\.|\{|\}/);
      expect(lines).toMatch(/[ሀ-፿]/u);
      if (of(type).productName) expect(lines).toContain(of(type).productName!);
      unmount();
    }
  });

  it("links each type to its screen, by the drop's code; a tap calls onOpen and the link goes on", () => {
    const code = (id: string) => sample.find((notice) => notice.dropId === id)!.dropCode!;
    const HREF: Record<Notice["type"], string> = {
      OUTBID: `/drop/live/?code=${code(FIXTURE_IDS.galaxy)}`,
      PRIZE_WAITING: `/claim/?code=${code(FIXTURE_IDS.won)}`,
      DROP_STARTING: `/drop/wait/?code=${code(FIXTURE_IDS.galaxy)}`,
      WINNER_ANNOUNCED: `/drop/result/?code=${code(FIXTURE_IDS.lost)}`,
      DROP_CANCELLED: "/me/transactions/?group=REFUND",
      DROP_POSTPONED: `/drop/wait/?code=${code(FIXTURE_IDS.lgTv)}`,
      CLAIM_UPDATE: `/claim/status/?code=${code(FIXTURE_IDS.won)}`,
      DEMO_CREDIT: "/me/transactions/?group=TOPUP",
    };
    for (const [type, href] of Object.entries(HREF) as [Notice["type"], string][]) {
      const notice = { ...of(type), readAt: null };
      const { unmount, onOpen } = show(notice);
      const link = screen.getByRole("link");
      expect(link).toHaveAttribute("href", href);
      // Named by all its text (WCAG 2.5.3): the title is in the link's name.
      // A space in the title may be the amount's no-break one (the refund's "ETB 15").
      const title = EN[type][0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replaceAll(" ", "[ \u00a0]");
      expect(link).toHaveAccessibleName(new RegExp(title));
      const click = new MouseEvent("click", { bubbles: true, cancelable: true });
      fireEvent(link, click);
      expect(onOpen).toHaveBeenCalledWith(notice);
      expect(click.defaultPrevented).toBe(false);
      unmount();
    }
  });

  it("a read row's tap opens it and doesn't call onOpen (no read call for a row already read)", () => {
    const { onOpen } = show(of("WINNER_ANNOUNCED"));
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    fireEvent(screen.getByRole("link"), click);
    expect(onOpen).not.toHaveBeenCalled();
    expect(click.defaultPrevented).toBe(false);
  });

  it("the Amharic money lines are the approved ones, with the API's amounts (money review M4)", () => {
    const { unmount } = show(of("OUTBID"), "am");
    expect(text()).toContain("መልሰው ይጫረቱ · ETB 10 · ");
    unmount();
    show(of("DEMO_CREDIT"), "am");
    expect(screen.getByText("ETB 1,000 ወደ ቀሪ ሂሳብዎ ገብቷል")).toBeInTheDocument();
  });

  it("an unread row says so to screen readers (the dot is decorative); a read one doesn't", () => {
    const { unmount } = show(of("OUTBID"));
    expect(screen.getByRole("link")).toHaveAccessibleName(expect.stringContaining("Unread"));
    unmount();
    show(of("WINNER_ANNOUNCED"));
    expect(screen.getByRole("link")).not.toHaveAccessibleName(expect.stringContaining("Unread"));
  });

  it("the fee and the amount are the API's own: a dearer next bid, another credit", () => {
    const outbid = of("OUTBID");
    outbid.params.nextFeeSantim = 1500;
    const { unmount } = show(outbid);
    expect(text()).toContain("Bid back · ETB 15 · ");
    unmount();
    const credit = of("DEMO_CREDIT");
    credit.params.amountSantim = 250_000;
    show(credit);
    expect(screen.getByText("ETB 2,500 added to your balance")).toBeInTheDocument();
  });

  it("an outbid with no next fee drops the Bid back line, never an empty ETB", () => {
    const outbid = of("OUTBID");
    outbid.params.nextFeeSantim = null;
    show(outbid);
    expect(text()).not.toContain("Bid back");
    expect(text()).not.toContain("ETB");
  });

  it("a claim update reads the claim's status; a callback asked reads as confirmed; another status the general line", () => {
    const lines: [string, string][] = [
      ["CALLING", "We're calling you about your Galaxy A17"],
      ["CALLBACK_REQUESTED", "We'll call you about your Galaxy A17"],
      ["UNREACHABLE", "We couldn't reach you about your Galaxy A17"],
      ["DELIVERED", "Your Galaxy A17 was delivered"],
      ["FORFEITED", "Your Galaxy A17 can't be claimed any more"],
      ["SOMETHING_NEW", "Your Galaxy A17 prize was updated"],
    ];
    for (const [status, line] of lines) {
      const notice = of("CLAIM_UPDATE");
      notice.params.status = status;
      const { unmount } = show(notice);
      expect(screen.getByText(line)).toBeInTheDocument();
      unmount();
    }
  });

  it("an unknown type, or one missing what its line needs, is the generic row: no link, no button role", () => {
    const broken: Notice[] = [
      { ...of("OUTBID"), type: "TOPUP_RECEIVED" as Notice["type"] },
      { ...of("OUTBID"), params: {} },
      { ...of("WINNER_ANNOUNCED"), params: {} },
      { ...of("DROP_STARTING"), params: {} },
      { ...of("DROP_POSTPONED"), params: {} },
      { ...of("DEMO_CREDIT"), params: {} },
      { ...of("PRIZE_WAITING"), dropId: null, dropCode: null },
      { ...of("CLAIM_UPDATE"), productName: null },
    ];
    for (const notice of broken) {
      const { unmount } = show(notice);
      expect(screen.queryByRole("link")).toBeNull();
      expect(screen.queryByRole("button")).toBeNull();
      expect(text()).toContain(notice.productName ?? "Notifications");
      unmount();
    }
  });
});

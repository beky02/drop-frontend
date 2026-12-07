// G6 the share sheet (F31b; F31 AC 4) over Detail (`/drop?id=&sheet=share`), on the app's wiring and the fake live
// server: the preview from the API (worth, when · entry, the sharer signed in only), the approved message prefilled, the
// four targets each carrying the encoded share page, Copy link said inside the sheet, signed out without the sharer
// line, and no request to the deprecated `GET /drops/{id}/share`. The sample's LG 55" TV: SCHEDULED, ETB 10 to join,
// worth ETB 150,000; the share host is the mock config's `drop.test`.
import { TIME_ZONE } from "@drop/i18n";
import { createMockApi, FIXTURE_IDS, dropCode } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { useToasts } from "../../state/toasts";
import { renderLiveRoom, serve } from "../../test/live-room";
import { onSheetEntry } from "../../lib/back";
import { DropDetailRoute } from "../drop/drop-detail";

let search = new URLSearchParams();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/",
  useRouter: () => ({ push: vi.fn(), replace, back: vi.fn() }),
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

// Detail's lazy chunks (F90: the lower blocks and the sheets) are loaded once here: their first import is real time, which
// a test's fake clock can't wait for, so a loaded machine would race it. In the app they load as the page renders.
beforeAll(async () => {
  await Promise.all([import("../drop/detail-more"), import("../drop/detail-sheets")]);
});
let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const { galaxy, lgTv } = FIXTURE_IDS;
type Mock = ReturnType<typeof createMockApi>;

beforeEach(() => {
  window.sessionStorage.clear();
  // No sheet entry left by an earlier test (F58, review Q7).
  window.history.replaceState(null, "", "/");
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  fake = createFakeLive();
  const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2200_000 });
  serve(fake, galaxy, [story.lobby(100, 2200)]);
  replace.mockReset();
  useToasts.setState(useToasts.getInitialState(), true);
});
afterEach(() => vi.useRealTimers());

const signedOut = () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false });

async function open(
  query: string,
  prepare: (mock: Mock) => void = () => {},
  out = false,
  {
    locale = "en",
    delay,
  }: { locale?: "en" | "am"; delay?: (path: string) => Promise<void> | undefined } = {},
) {
  search = new URLSearchParams(query);
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    locale,
    copy: PAGE_MESSAGES.drop,
    route: (deps) => <DropDetailRoute api={deps.api} session={deps.session} />,
    ...(out ? { bridge: signedOut } : {}),
    ...(delay ? { delay } : {}),
  });
  await run(300);
  return { ...room, mock };
}
const sheet = () => screen.getByRole("dialog", { name: "Share this drop" });
const shareButton = () => screen.queryByRole("button", { name: "Share" });
const linkOf = (mock: Mock) => `https://drop.test/d/${mock.db.drops[lgTv]!.code}`;
const text = (node: Element | null) => node?.textContent?.replaceAll(" ", " ") ?? null;
/** `formatDate(iso, "shareDay")`, as the message names the start: "Fri, Nov 27, 2:14 PM" in Addis time. */
const startsAt = (iso: string) =>
  new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  }).format(new Date(iso));

describe("G6 the share sheet (F31 AC 4)", () => {
  it("signed in: the preview from the API, the approved message prefilled, four targets carrying the encoded link; the handle in neither", async () => {
    const { mock } = await open(`code=${dropCode(lgTv)}&sheet=share`);
    const link = linkOf(mock);
    const drop = mock.db.drops[lgTv]!;
    const preview = within(sheet()).getByText('LG 55" TV').closest("[data-share-preview]")!;
    expect(text(preview.querySelector("[data-worth]"))).toBe("Prize worth ETB 150,000");
    // The whole line: the app's date line, then the drop's own entry (review M2).
    expect(text(preview.querySelector("[data-when]"))).toMatch(
      /^(Today|Tomorrow|\w{3} \d{1,2}), .+ · entry ETB 10$/,
    );
    expect(text(preview.querySelector("[data-sharer]"))).toBe(
      `${mock.db.me.handle} shared this with you`,
    );
    const message = within(sheet()).getByRole("textbox", {
      name: "Message",
    }) as HTMLTextAreaElement;
    expect(message.value).toBe(
      `Join me in the LG 55" TV drop ${startsAt(drop.startAt)}. Entry is ETB 10.`,
    );
    const hrefs = ["telegram", "whatsapp", "sms"].map((target) =>
      sheet().querySelector(`[data-target="${target}"]`)!.getAttribute("href")!,
    );
    expect(hrefs[0]).toBe(
      `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(message.value)}`,
    );
    expect(hrefs[1]).toBe(`https://wa.me/?text=${encodeURIComponent(`${message.value} ${link}`)}`);
    expect(hrefs[2]).toBe(`sms:?body=${encodeURIComponent(`${message.value} ${link}`)}`);
    // The sharer line stays in the app (O25).
    for (const href of hrefs) expect(decodeURIComponent(href)).not.toContain(mock.db.me.handle);
    expect(message.value).not.toContain(mock.db.me.handle);
    // Never the deprecated share read.
    expect(mock.log.some((entry) => entry.op === "GET /drops/{dropId}/share")).toBe(false);
  });

  it("the drop's own entry, in en and am; no Prize worth without a reference price (review M1, M2)", async () => {
    const prepare = (mock: Mock) => {
      mock.db.drops[lgTv]!.entryFeeSantim = 2500;
      mock.db.drops[lgTv]!.product.referencePriceSantim = null;
    };
    const en = await open(`code=${dropCode(lgTv)}&sheet=share`, prepare);
    const message = () => (within(sheet()).getByRole("textbox") as HTMLTextAreaElement).value;
    expect(text(sheet().querySelector("[data-when]"))).toMatch(/ · entry ETB 25$/);
    expect(message()).toMatch(/\. Entry is ETB 25\.$/);
    expect(sheet().querySelector("[data-worth]")).toBeNull();
    expect(text(sheet().querySelector("[data-share-preview]"))).not.toMatch(/worth|ETB 0/);
    en.view.unmount();
    await open(`code=${dropCode(lgTv)}&sheet=share`, prepare, false, { locale: "am" });
    const am = screen.getByRole("dialog", { name: "ይህን ጨረታ ያጋሩ" });
    expect(text(am.querySelector("[data-when]"))).toMatch(/ · መግቢያ ETB 25$/);
    expect((within(am).getByRole("textbox") as HTMLTextAreaElement).value).toMatch(
      /በLG 55" TV ጨረታ አብረን እንጫረት። መግቢያው ETB 25 ነው።$/,
    );
  });

  it("no Share until /config answers: the fallback's example host never builds a link (review C1)", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await open(`code=${dropCode(lgTv)}`, () => {}, false, {
      delay: (path) => (path.endsWith("/config") ? held : undefined),
    });
    expect(screen.getByRole("heading", { level: 1, name: 'LG 55" TV' })).toBeInTheDocument();
    expect(shareButton()).toBeNull();
    release();
    await run(300);
    expect(shareButton()).not.toBeNull();
  });

  it("an edited message goes into the targets; emptied, the link alone", async () => {
    const { mock } = await open(`code=${dropCode(lgTv)}&sheet=share`);
    const link = linkOf(mock);
    const message = within(sheet()).getByRole("textbox", { name: "Message" });
    fireEvent.change(message, { target: { value: "Come bid with me" } });
    const whatsapp = () => sheet().querySelector('[data-target="whatsapp"]')!.getAttribute("href");
    expect(whatsapp()).toBe(
      `https://wa.me/?text=${encodeURIComponent(`Come bid with me ${link}`)}`,
    );
    fireEvent.change(message, { target: { value: "" } });
    expect(whatsapp()).toBe(`https://wa.me/?text=${encodeURIComponent(link)}`);
  });

  it("Copy link: the link alone to the clipboard, 'Link copied' said inside the sheet; a failed copy says so", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const { mock } = await open(`code=${dropCode(lgTv)}&sheet=share`);
    fireEvent.click(within(sheet()).getByRole("button", { name: "Copy link" }));
    await run(0);
    expect(writeText).toHaveBeenCalledWith(linkOf(mock));
    expect(within(sheet()).getByRole("status")).toHaveTextContent("Link copied");
    writeText.mockRejectedValue(new Error("denied"));
    fireEvent.click(within(sheet()).getByRole("button", { name: "Copy link" }));
    await run(0);
    expect(within(sheet()).getByRole("status")).toHaveTextContent(
      "We couldn't share this drop. Please try again.",
    );
  });

  it("signed out: the Share button and the sheet work, without the sharer line; no share read", async () => {
    const { mock, view } = await open(`code=${dropCode(lgTv)}`, () => {}, true);
    const button = shareButton();
    expect(button).not.toBeNull();
    expect(onSheetEntry()).toBe(false);
    fireEvent.click(button!);
    // Its own history entry over Detail (F58): phone Back closes it.
    expect(new URLSearchParams(window.location.search).get("sheet")).toBe("share");
    expect(onSheetEntry()).toBe(true);
    view.unmount();
    const signedOutOpen = await open(`code=${dropCode(lgTv)}&sheet=share`, () => {}, true);
    expect(sheet().querySelector("[data-sharer]")).toBeNull();
    expect(within(sheet()).getByText("Opens in telebirr · DROP")).toBeInTheDocument();
    for (const log of [mock.log, signedOutOpen.mock.log]) {
      expect(log.some((entry) => entry.op === "GET /drops/{dropId}/share")).toBe(false);
    }
  });

  it("no link, no Share: a drop that has started, a free entry, or a share host that isn't bare", async () => {
    const cases: [string, string, (mock: Mock) => void][] = [
      ["live", galaxy, () => {}],
      ["free", lgTv, (mock) => void (mock.db.drops[lgTv]!.entryFeeSantim = 0)],
      ["bad host", lgTv, (mock) => void (mock.db.config.links.shareHost = "evil.example/x")],
    ];
    for (const [name, id, prepare] of cases) {
      const { view, mock } = await open(`code=${dropCode(id)}&sheet=share`, prepare);
      await run(300);
      // Detail itself is there (its title), so the absences below mean something (review Q2).
      expect(
        screen.getByRole("heading", { level: 1, name: mock.db.drops[id]!.product.name }),
      ).toBeInTheDocument();
      expect([name, shareButton()]).toEqual([name, null]);
      expect([name, screen.queryByRole("dialog", { name: "Share this drop" })]).toEqual([
        name,
        null,
      ]);
      view.unmount();
    }
  });
});

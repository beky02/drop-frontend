// F104: Your account on desktop. From 1024 px MeScreen shows the owner's board in its own chunk (the title, the profile
// strip with the smart button on the right, three columns of groups); narrower, the phone page; a failed chunk brings
// the phone page back. The groups and their rules are the phone's (me.test.tsx); here what only the desktop page has.
// Every state on screen in e2e/desktop-me.spec.ts.
import { queryKeys } from "@drop/api";
import { createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { renderLiveRoom } from "../../../test/live-room";
import { MeScreen } from "../me-screen";
// The desktop chunk, loaded up front so a wide test finds it ready.
import "./desktop-me";

/** While `on`, the desktop chunk throws as it renders: a chunk that failed (F94 plan D19). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop-me", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-me")>();
  function DesktopMe(props: Parameters<typeof real.DesktopMe>[0]) {
    if (boom.on) throw new Error("the desktop chunk failed");
    return <real.DesktopMe {...props} />;
  }
  return { ...real, DesktopMe };
});

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/me/",
  useRouter: () => ({ push: vi.fn(), replace, back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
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
let wide = true;
const native = window.matchMedia;

beforeEach(() => {
  fake = createFakeLive();
  wide = true;
  boom.on = false;
  replace.mockReset();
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
  window.matchMedia = native;
  resetDesktopFailure();
});

async function open(prepare: (mock: Mock) => void = () => {}) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.me,
    route: (deps) => <MeScreen {...deps} />,
  });
  await screen.findAllByText(mock.db.me.handle);
  return { ...room, mock };
}

const page = () => document.querySelector<HTMLElement>("[data-desktop-me]");
/** The three columns' group titles, left to right. */
const columns = () =>
  [...page()!.querySelectorAll("[data-me-col]")].map((column) =>
    [...column.querySelectorAll("h2")].map((h) => h.textContent),
  );

describe("Your account on desktop (F104)", () => {
  it("from 1024 px: the title, the profile strip, then Play and Money | Help | Account and Log out; no phone page", async () => {
    const { client } = await open();
    await waitFor(() => expect(client.getQueryData(queryKeys.config)).toBeDefined()); // /config's answer, applied
    const desk = page()!;
    expect(desk).not.toBeNull();
    expect(document.querySelector("[data-me-phone]")).toBeNull();
    expect(within(desk).getByRole("heading", { level: 1 })).toHaveTextContent("Your account");
    await waitFor(() => expect(columns()).toEqual([["Play", "Money"], ["Help"], ["Account"]]));
    expect(within(desk).getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });

  it("the strip: the user's own mask, the verified line, the three tiles and the smart button (mint) on the right", async () => {
    const { mock } = await open();
    const strip = document.querySelector<HTMLElement>("[data-profile-strip]")!;
    const text = strip.textContent!.replaceAll(" ", " ");
    expect(text).toContain(mock.db.me.phoneMaskedOwn);
    expect(text).not.toContain(mock.db.me.phoneMasked);
    expect(text).toContain("Verified by SMS");
    const tiles = within(strip)
      .getAllByRole("link")
      .filter((link) => !link.hasAttribute("data-smart"));
    expect(tiles.map((tile) => tile.getAttribute("href"))).toEqual([
      "/me/wallet/",
      "/me/drops/",
      "/me/drops/?tab=finished",
    ]);
    const smart = await within(strip).findByRole("link", { name: /^Claim your prize/ });
    expect(smart).toHaveClass("bg-mint");
    expect(smart).toHaveAttribute("data-smart", "claim");
  });

  it("the ✎ opens the nickname sheet (?sheet=handle)", async () => {
    await open();
    within(page()!).getByRole("button", { name: "Edit nickname" }).click();
    expect(replace).toHaveBeenCalledWith("/me/?sheet=handle");
  });

  it("safer play on: Play safe heads the middle column, over Help", async () => {
    await open((mock) => void (mock.db.config.flags.saferPlay = true));
    await waitFor(() =>
      expect(columns()).toEqual([["Play", "Money"], ["Play safe", "Help"], ["Account"]]),
    );
  });

  it("narrower than 1024 px: the phone page, never the desktop one", async () => {
    wide = false;
    await open();
    expect(page()).toBeNull();
    expect(document.querySelector("[data-me-phone]")).not.toBeNull();
  });

  it("a desktop chunk that fails: the phone page comes back, shown at every width", async () => {
    boom.on = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    await open();
    expect(page()).toBeNull();
    const phone = document.querySelector<HTMLElement>("[data-me-phone]")!;
    expect(phone.className).not.toContain("lg:hidden");
    expect(within(phone).getByRole("button", { name: "Log out" })).toBeInTheDocument();
  });
});

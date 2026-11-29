// F35 AC 5: B2's moves (Next, Skip, the halves, close), an unknown id, and the prices story left out.
import { act, fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { configQuery, type AppConfig } from "@drop/api";
import { api as apiForKey } from "../../lib/api";
import { backHistory } from "../../lib/back";
import { StoryRoute } from "./story-screen";
import { STORIES, storyOf } from "./stories";

const navigation = vi.hoisted(() => ({
  back: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  id: null as string | null,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/story/",
  useRouter: () => navigation,
  useSearchParams: () => new URLSearchParams(navigation.id === null ? "" : `id=${navigation.id}`),
}));

// The app's in-app history (F40), as the root layout installs it before any page.
const record = backHistory()!;

/** Back through the history until the visit's first page, as after a deep link (jsdom fires popstate after a task). */
async function toFirstPage() {
  while (record.canGoBack())
    await act(
      () =>
        new Promise<void>((resolve) => {
          window.addEventListener("popstate", () => resolve(), { once: true });
          window.history.back();
        }),
    );
}

beforeEach(() => {
  navigation.back.mockReset();
  navigation.push.mockReset();
  navigation.replace.mockReset();
  navigation.id = "how";
});

const open = (locale: "en" | "am" = "en") =>
  openScreen(() => <StoryRoute />, { insideTelebirr: false, copy: PAGE_MESSAGES.story, locale });

/** A tap at `fraction` of the story's tap area's width. */
function tap(fraction: number) {
  const area = screen.getByRole("heading", { level: 1 }).closest("div")!.parentElement!;
  vi.spyOn(area, "getBoundingClientRect").mockReturnValue({ left: 0, width: 360 } as DOMRect);
  fireEvent.click(area, { clientX: 360 * fraction });
}

describe("B2 story (F35 AC 5)", () => {
  it("how: its count, the big line with the other language under it, the real Hot reset", async () => {
    await open();
    expect(
      screen.getByRole("heading", { level: 1, name: "Every bid puts the clock back." }),
    ).toHaveFocus();
    expect(screen.getByText("እያንዳንዱ ቢድ ሰዓቱን ወደኋላ ይመልሳል።")).toHaveAttribute("lang", "am");
    expect(screen.getByText("· 1 of 1")).toBeInTheDocument();
    // The contract's Hot phase resets to 1:00 (the board's 0:30 is a design gap).
    expect(screen.getByText("Hot phase · back to 1:00")).toBeInTheDocument();
    expect(screen.getByText("Sara bids")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/ETB/);
  });

  it("a /config the app holds sets the Hot reset (here 0:45), never a bundled one", async () => {
    await openScreen(() => <StoryRoute />, {
      insideTelebirr: false,
      copy: PAGE_MESSAGES.story,
      prepare: (client) =>
        client.setQueryData(configQuery(apiForKey).queryKey, {
          defaultDrop: {
            entryFeeSantim: 1000,
            ladderSantim: [200],
            maxSpendSantim: 1200,
            phases: [
              { fromS: 0, resetS: 300, kind: "WARMUP" },
              { fromS: 1800, resetS: 45, kind: "HOT" },
            ],
          },
        } as unknown as AppConfig),
    });
    expect(screen.getByText("Hot phase · back to 0:45")).toBeInTheDocument();
  });

  it("in Amharic the English line is the subtitle", async () => {
    await open("am");
    expect(
      screen.getByRole("heading", { level: 1, name: "እያንዳንዱ ቢድ ሰዓቱን ወደኋላ ይመልሳል።" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Every bid puts the clock back.")).toHaveAttribute("lang", "en");
    expect(screen.getByText("ሞቃት ምዕራፍ · ወደ 1:00")).toBeInTheDocument();
  });

  it.each(["nonsense", null, "prices", "claim"])(
    "?id=%s opens how (prices and claim wait on their copy)",
    async (id) => {
      navigation.id = id;
      await open();
      expect(
        screen.getByRole("heading", { level: 1, name: "Every bid puts the clock back." }),
      ).toBeInTheDocument();
      expect(storyOf(id)).toBe("how");
      expect(STORIES).not.toContain("prices");
    },
  );

  it("Next on the last story, Skip and × close it: back to where it was opened from", async () => {
    window.history.pushState({}, "", "/story/?id=how"); // opened from another page
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(navigation.back).toHaveBeenCalledTimes(3);
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("opened straight from a link (no page of this visit behind it): close goes Home, in its place (F40)", async () => {
    await toFirstPage();
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(navigation.replace).toHaveBeenCalledWith("/");
    expect(navigation.back).not.toHaveBeenCalled();
  });

  it("the right half moves on (here: closes, the last story); the left half on the first story stays", async () => {
    window.history.pushState({}, "", "/story/?id=how");
    await open();
    tap(0.2);
    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.replace).not.toHaveBeenCalled();
    tap(0.8);
    expect(navigation.back).toHaveBeenCalledTimes(1);
  });
});

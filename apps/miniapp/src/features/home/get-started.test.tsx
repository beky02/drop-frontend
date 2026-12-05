// F26a: Get started — shown on a first visit until hidden, folded for this visit only, step 1 with the approved
// phase-1 lines, and step 2 (practice, F35 AC 6) a to-do link: "1 of 2 done". (The hide write, AC2: home-checklist.test.tsx.)
import { setupMockServer } from "@drop/api/mocks/node";
import { act, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { openScreen } from "../../test/screen";
import { writeJson } from "../../state/storage";
import { PRACTICE_DONE_KEY, markPracticeDone } from "../practice/practice-done";
import { GetStarted } from "./get-started";
import { useShowsGetStarted } from "./shows-get-started";
import { useMe, type HomeDeps } from "./home-data";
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
  writeJson(PRACTICE_DONE_KEY, false); // a failed test never leaks a finished round into the next
});
afterAll(() => mock.close());

function Slot(deps: HomeDeps) {
  const shows = useShowsGetStarted(deps);
  // "no card" only once `/me` has answered, so a test waiting for it waits for the data it checks.
  if (!useMe(deps).data) return null;
  return shows ? <GetStarted {...deps} /> : <p>no card</p>;
}
const open = () => openScreen((deps) => <Slot {...deps} />, { mocked: true });
const card = () => screen.queryByRole("heading", { name: "Get started" });

describe("Get started (F26a; V3 F80)", () => {
  it("a first visit (V3, F80 AC1): 2 steps, ✓ Signed in done and Free practice · 1 min → Go, 1 of 2 done; no starter step", async () => {
    mock.db.me.onboarding = { dropJoined: false, checklistHidden: false };
    mock.db.me.stats = { ...mock.db.me.stats, dropsJoined: 0 };
    await open();
    const heading = await screen.findByRole("heading", { name: "Get started" });
    const box = heading.closest("article")!;
    expect(within(box).getByText("1 of 2 done")).toBeInTheDocument();
    expect(within(box).getAllByRole("listitem")).toHaveLength(2);
    // Step 1 done: struck through, and said as done before its title.
    const done = box.querySelector(".line-through")!;
    expect(done.textContent).toMatch(/^\S.* Signed in$/);
    expect(within(box).getByRole("link", { name: /Free practice · 1 min.*Go/ })).toHaveAttribute(
      "href",
      "/practice/",
    );
    expect(within(box).queryByText(/starter/i)).toBeNull();
    expect(screen.queryByText(/telebirr/i)).toBeNull();
    // The bar is half full (1 of 2), drawn only.
    expect(box.querySelector<HTMLElement>('[aria-hidden="true"] > div')?.style.width).toBe("50%");
  });

  it("a practice round finished on this phone: 2 of 2, so no card and Home as a return (the owner, 29 Nov 2026; F36)", async () => {
    mock.db.me.onboarding = { dropJoined: false, checklistHidden: false };
    mock.db.me.stats = { ...mock.db.me.stats, dropsJoined: 0 };
    writeJson(PRACTICE_DONE_KEY, true);
    await open();
    await screen.findByText("no card");
    expect(card()).toBeNull();
  });

  it("the card follows a round finished while Home is open (the flag's change)", async () => {
    mock.db.me.onboarding = { dropJoined: false, checklistHidden: false };
    mock.db.me.stats = { ...mock.db.me.stats, dropsJoined: 0 };
    await open();
    expect(await screen.findByRole("heading", { name: "Get started" })).toBeInTheDocument();
    act(() => markPracticeDone());
    await waitFor(() => expect(card()).toBeNull());
  });

  it.each([
    ["a drop joined", { dropJoined: true, checklistHidden: false }],
    ["hidden for good", { dropJoined: false, checklistHidden: true }],
  ])("%s: no card", async (_, onboarding) => {
    mock.db.me.onboarding = onboarding;
    // GET /me derives both from the server's own (0.13.29; F47b): the count and the preference say the same as the seed.
    mock.db.me.stats = { ...mock.db.me.stats, dropsJoined: onboarding.dropJoined ? 1 : 0 };
    mock.db.me.preferences.homeChecklistHidden = onboarding.checklistHidden;
    await open();
    await waitFor(() => expect(screen.getByText("no card")).toBeInTheDocument());
    expect(card()).toBeNull();
  });

  it("no onboarding from the server (an API before 0.13.29, during a deploy): no card", async () => {
    delete (mock.db.me as Partial<typeof mock.db.me>).onboarding;
    await open();
    await waitFor(() => expect(screen.getByText("no card")).toBeInTheDocument());
    expect(card()).toBeNull();
  });
});

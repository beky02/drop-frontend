// F40: the in-app history record and Back's two ways (the router's back, or the fallback in place).
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  backHistory,
  createBackHistory,
  dropSheetFromUrl,
  isInAppPath,
  useBack,
  type BackHistory,
} from "./back";

const router = vi.hoisted(() => ({ back: vi.fn(), replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

/** Waits for the popstate a `history.back()` or `forward()` fires (jsdom fires it after a task). */
const traverse = (go: () => void) =>
  act(
    () =>
      new Promise<void>((resolve) => {
        window.addEventListener("popstate", () => resolve(), { once: true });
        go();
      }),
  );

let record: BackHistory | null = null;
beforeEach(() => {
  window.history.replaceState(null, "", "/");
});
afterEach(() => {
  record?.dispose();
  record = null;
  vi.clearAllMocks();
});

describe("the record", () => {
  it("the first page has nothing behind it; a push does; Back to the first page again doesn't", async () => {
    record = createBackHistory(window);
    expect(record.canGoBack()).toBe(false);
    window.history.pushState({ __NA: true }, "", "/drops/");
    expect(record.canGoBack()).toBe(true);
    window.history.pushState({ __NA: true }, "", "/drop/?code=DR-7K2Q9");
    await traverse(() => window.history.back());
    expect(window.location.pathname).toBe("/drops/");
    expect(record.canGoBack()).toBe(true);
    await traverse(() => window.history.back());
    expect(record.canGoBack()).toBe(false);
    await traverse(() => window.history.forward());
    expect(record.canGoBack()).toBe(true);
  });

  it("a replace keeps the place (a sheet closing, a redirect): nothing new behind it", () => {
    record = createBackHistory(window);
    window.history.replaceState({ __NA: true }, "", "/drop/?code=DR-7K2Q9&sheet=join");
    expect(record.canGoBack()).toBe(false);
    window.history.pushState({ __NA: true }, "", "/drop/joined/?code=DR-7K2Q9");
    window.history.replaceState({ __NA: true }, "", "/drop/joined/?code=DR-7K2Q9&sheet=share");
    expect(record.canGoBack()).toBe(true);
  });

  it("the router's own state is kept beside the stamp", () => {
    record = createBackHistory(window);
    window.history.pushState({ __NA: true, tree: "t" }, "", "/me/");
    expect(window.history.state).toMatchObject({ __NA: true, tree: "t" });
  });

  it("a reload starts a new visit: the entries the last one stamped don't count", async () => {
    record = createBackHistory(window);
    window.history.pushState({ __NA: true }, "", "/drops/");
    window.history.pushState({ __NA: true }, "", "/drop/?code=DR-7K2Q9");
    record.dispose();
    // The page reloads on the third entry: a new record reads its stamp as the visit's start.
    record = createBackHistory(window);
    expect(record.canGoBack()).toBe(false);
    await traverse(() => window.history.back());
    expect(record.canGoBack()).toBe(false);
  });

  it("a push the browser refused (a SecurityError, a flood it dropped) adds nothing behind the page (review SEC1)", () => {
    const real = window.history.pushState;
    let refuse: "throw" | "drop" = "throw";
    window.history.pushState = function refused(...args: Parameters<History["pushState"]>) {
      if (refuse === "throw") throw new DOMException("too many", "SecurityError");
      void args; // dropped without a word, as Chrome's flood protection does
    };
    try {
      record = createBackHistory(window);
      expect(() => window.history.pushState({ __NA: true }, "", "/drops/")).toThrow("too many");
      expect(record.canGoBack()).toBe(false);
      refuse = "drop";
      window.history.pushState({ __NA: true }, "", "/drops/");
      expect(record.canGoBack()).toBe(false);
      // A later replace the browser does take (a sheet opened) must not stamp the first page as if one were behind it
      // (F12f, security N1: the counter, not the browser, moved on after the dropped push).
      window.history.replaceState({ __NA: true }, "", "/?sheet=join");
      expect(record.canGoBack()).toBe(false);
    } finally {
      record?.dispose();
      record = null;
      window.history.pushState = real;
    }
  });

  it("an entry the app didn't write (from before it loaded) never counts as in-app; a new count starts there (review Q2, Q5)", async () => {
    window.history.pushState({ host: "telebirr" }, "", "/host-page");
    window.history.pushState({ host: "telebirr" }, "", "/drop/?code=DR-7K2Q9");
    record = createBackHistory(window); // the visit starts on the third entry
    await traverse(() => window.history.back()); // onto the host's own entry, behind the start
    expect(window.history.state).toMatchObject({ host: "telebirr" });
    expect(record.canGoBack()).toBe(false);
    window.history.pushState({ __NA: true }, "", "/me/");
    expect(record.canGoBack()).toBe(true);
  });

  it("a sign-in page is never a page to go back to: the gate replaced the last step with the page signed in to (review Q1)", () => {
    record = createBackHistory(window);
    window.history.pushState({ __NA: true }, "", "/welcome/?next=%2Fdrop%2Flive%2F");
    window.history.pushState({ __NA: true }, "", "/login/?next=%2Fdrop%2Flive%2F");
    window.history.replaceState({ __NA: true }, "", "/drop/live/?id=x"); // the gate's replace(next)
    expect(record.canGoBack()).toBe(false);
    window.history.pushState({ __NA: true }, "", "/me/wallet/");
    expect(record.canGoBack()).toBe(true);
  });
});

function BackButton({ fallback }: { fallback: `/${string}` }) {
  const back = useBack(fallback);
  return (
    <a href={fallback} onClick={back}>
      Back
    </a>
  );
}

describe("useBack", () => {
  it("in-app page behind: the router's back, not the fallback", () => {
    backHistory()!.restart();
    window.history.pushState({ __NA: true }, "", "/drop/?code=DR-7K2Q9");
    render(<BackButton fallback="/" />);
    fireEvent.click(screen.getByText("Back"));
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("opened first: the fallback in the page's place", async () => {
    // The page the user is on is the visit's first, as after a deep link.
    backHistory()!.restart();
    render(<BackButton fallback="/me/drops/" />);
    fireEvent.click(screen.getByText("Back"));
    expect(router.replace).toHaveBeenCalledWith("/me/drops/");
    expect(router.back).not.toHaveBeenCalled();
  });

  it("a modified click (a new tab) is left to the browser", () => {
    backHistory()!.restart();
    window.history.pushState({ __NA: true }, "", "/drops/");
    render(<BackButton fallback="/" />);
    // The default (a new tab) is left alone: the click isn't cancelled.
    expect(fireEvent.click(screen.getByText("Back"), { ctrlKey: true })).toBe(true);
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("refuses a fallback that isn't an in-app path", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<BackButton fallback={"//evil.example/" as `/${string}`} />)).toThrow(
      "in-app path",
    );
  });
});

describe("isInAppPath", () => {
  it("one leading slash and nothing that leaves the app", () => {
    for (const path of ["/", "/me/", "/drop/?code=DR-7K2Q9", "/claim/status/?code=DR-7K2Q9"])
      expect(isInAppPath(path), path).toBe(true);
    for (const path of [
      "//evil.example/",
      "/\\evil.example",
      "https://evil.example/",
      "me/",
      "",
      "/ x",
    ])
      expect(isInAppPath(path), path).toBe(false);
  });
});

describe("dropSheetFromUrl", () => {
  it("takes the sheet out of the URL in place, the rest of the query and the state kept", () => {
    window.history.replaceState({ __NA: true, tree: "t" }, "", "/drop/?code=DR-7K2Q9&sheet=join");
    const before = window.history.length;
    dropSheetFromUrl();
    expect(`${window.location.pathname}${window.location.search}`).toBe("/drop/?code=DR-7K2Q9");
    expect(window.history.state).toMatchObject({ __NA: true, tree: "t" });
    expect(window.history.length).toBe(before);
  });

  it("a path that starts with // stays this page's (never read as another host; review SEC2)", () => {
    window.history.replaceState(
      { __NA: true },
      "",
      `${window.location.origin}//drop/?code=DR-7K2Q9&sheet=join`,
    );
    expect(window.location.pathname).toBe("//drop/");
    expect(() => dropSheetFromUrl()).not.toThrow();
    expect(`${window.location.origin}${window.location.pathname}${window.location.search}`).toBe(
      `${window.location.origin}//drop/?code=DR-7K2Q9`,
    );
  });

  it("does nothing without a sheet", () => {
    window.history.replaceState({ __NA: true }, "", "/drop/?code=DR-7K2Q9");
    dropSheetFromUrl();
    expect(window.location.search).toBe("?code=DR-7K2Q9");
  });
});

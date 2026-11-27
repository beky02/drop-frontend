import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderIntl } from "../../test/render";
import { COPY_TIMEOUT_MS, SupportRow } from "./SupportRow";

/** Replace the clipboard for one test (`undefined`: a WebView without one). */
function stubClipboard(clipboard: { writeText: (text: string) => Promise<void> } | undefined) {
  Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
}

afterEach(() => {
  stubClipboard(undefined);
});

describe("SupportRow", () => {
  it("a link to help, named by its title and line", () => {
    renderIntl(
      <SupportRow
        code="DR-4P7ZK"
        sub="We copy the drop code for you and open support."
        navigate={vi.fn()}
      />,
    );
    const link = screen.getByRole("link", { name: /^Problem with this drop\?/ });
    expect(link).toHaveAttribute("href", "/help/");
    expect(link).toHaveAccessibleName(
      /^Problem with this drop\?\s?We copy the drop code for you and open support\.$/,
    );
    expect(link).toHaveClass("focus-ring", "min-h-tap-min");
  });

  it("a tap copies the code, then opens help once the copy has settled", async () => {
    const order: string[] = [];
    let finishCopy!: () => void;
    const writeText = vi.fn((text: string) => {
      order.push(`copy ${text}`);
      return new Promise<void>((resolve) => {
        finishCopy = () => {
          order.push("copied");
          resolve();
        };
      });
    });
    const user = userEvent.setup();
    stubClipboard({ writeText });
    const navigate = vi.fn((href: string) => order.push(`open ${href}`));
    renderIntl(<SupportRow code="DR-4P7ZK" navigate={navigate} />);

    await user.click(screen.getByRole("link"));
    expect(writeText).toHaveBeenCalledWith("DR-4P7ZK");
    // Help waits for the copy.
    expect(navigate).not.toHaveBeenCalled();
    await act(async () => finishCopy());
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/help/"));
    expect(order).toEqual(["copy DR-4P7ZK", "copied", "open /help/"]);
  });

  it("opens the help route it is given", async () => {
    const user = userEvent.setup();
    stubClipboard({ writeText: () => Promise.resolve() });
    const navigate = vi.fn();
    renderIntl(<SupportRow code="DR-4P7ZK" helpHref="/help/?code=DR-4P7ZK" navigate={navigate} />);
    await user.click(screen.getByRole("link"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/help/?code=DR-4P7ZK"));
  });

  it("no clipboard (an old or insecure WebView): still opens help", async () => {
    const user = userEvent.setup();
    stubClipboard(undefined);
    const navigate = vi.fn();
    renderIntl(<SupportRow code="DR-4P7ZK" navigate={navigate} />);
    await user.click(screen.getByRole("link"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/help/"));
  });

  it("the copy is refused: still opens help", async () => {
    const writeText = vi.fn(() => Promise.reject(new DOMException("denied", "NotAllowedError")));
    const user = userEvent.setup();
    stubClipboard({ writeText });
    const navigate = vi.fn();
    renderIntl(<SupportRow code="DR-4P7ZK" navigate={navigate} />);
    await user.click(screen.getByRole("link"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith("/help/"));
    expect(writeText).toHaveBeenCalledWith("DR-4P7ZK");
  });

  it("the copy never settles: help opens after the timeout", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    stubClipboard({ writeText: () => new Promise<void>(() => {}) });
    const navigate = vi.fn();
    renderIntl(<SupportRow code="DR-4P7ZK" navigate={navigate} />);
    await user.click(screen.getByRole("link"));
    expect(navigate).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTimeAsync(COPY_TIMEOUT_MS));
    expect(navigate).toHaveBeenCalledWith("/help/");
  });

  it("a second tap while copying opens help once", async () => {
    let finishCopy!: () => void;
    const user = userEvent.setup();
    stubClipboard({ writeText: () => new Promise<void>((resolve) => (finishCopy = resolve)) });
    const navigate = vi.fn();
    renderIntl(<SupportRow code="DR-4P7ZK" navigate={navigate} />);
    await user.click(screen.getByRole("link"));
    await user.click(screen.getByRole("link"));
    await act(async () => finishCopy());
    await waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));
  });

  it("in Amharic", () => {
    renderIntl(<SupportRow code="DR-4P7ZK" navigate={vi.fn()} />, "am");
    expect(screen.getByRole("link", { name: /^በዚህ ጨረታ ላይ ችግር አለ\?/ })).toBeInTheDocument();
    expect(screen.getByText("በዚህ ጨረታ ላይ ችግር አለ?")).toHaveClass("text-body-s");
  });

  it.each([
    "//evil.example/help",
    "/\\evil.example",
    "https://evil.example",
    "javascript:alert(1)",
  ])(
    "only an internal path reaches the link and navigate: %s falls back to /help/ (security SEC1)",
    async (outside) => {
      const user = userEvent.setup();
      const navigate = vi.fn();
      renderIntl(
        <SupportRow code="DR-4P7ZK" helpHref={outside as `/${string}`} navigate={navigate} />,
      );
      const link = screen.getByRole("link");
      expect(link).toHaveAttribute("href", "/help/");
      await user.click(link);
      await waitFor(() => expect(navigate).toHaveBeenCalledWith("/help/"));
    },
  );
});

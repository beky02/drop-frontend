// F95 plan D11: the desktop panel's Share menu. Four items (Telegram and WhatsApp with the approved message and the
// link, Facebook the link alone, Copy link); a menu button's keys (↓ opens it on the first item, ↑↓ Home End move,
// Esc closes it and gives focus back, Tab closes it); a press outside closes it; Copy link says Link copied, or that
// the share failed, as the phone's sheet does.
import { I18nProvider } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useToasts } from "../../state/toasts";
import { ShareMenu } from "./share-menu";

const LINK = "https://drop.test/s/DR-00002";
const MESSAGE = "LG TV worth ETB 150,000 — join for ETB 10.";

beforeEach(() => useToasts.setState(useToasts.getInitialState(), true));
afterEach(() => {
  delete (navigator as { clipboard?: unknown }).clipboard;
});

function mount() {
  render(
    <I18nProvider messages={ALL_NAMESPACES} locale="en">
      <ShareMenu link={LINK} message={MESSAGE} className="share">
        Share
      </ShareMenu>
      <p>Outside</p>
    </I18nProvider>,
  );
  return screen.getByRole("button", { name: "Share" });
}
const menu = () => screen.queryByRole("menu", { name: "Share this drop" });
const items = () => within(menu()!).getAllByRole("menuitem");

describe("the Share menu (F95 AC5)", () => {
  it("a click opens four items on the first; the targets carry the link, Telegram and WhatsApp the message", () => {
    const button = mount();
    expect(button).toHaveAttribute("aria-haspopup", "menu");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(menu()).toBeNull();
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(items().map((item) => item.textContent)).toEqual([
      "Telegram",
      "WhatsApp",
      "Facebook",
      "Copy link",
    ]);
    expect(items()[0]).toHaveFocus();
    const [telegram, whatsapp, facebook] = items();
    expect(telegram).toHaveAttribute(
      "href",
      `https://t.me/share/url?url=${encodeURIComponent(LINK)}&text=${encodeURIComponent(MESSAGE)}`,
    );
    expect(whatsapp).toHaveAttribute(
      "href",
      `https://wa.me/?text=${encodeURIComponent(`${MESSAGE} ${LINK}`)}`,
    );
    expect(facebook).toHaveAttribute(
      "href",
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(LINK)}`,
    );
    for (const target of [telegram, whatsapp, facebook]) {
      expect(target).toHaveAttribute("target", "_blank");
      expect(target).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("the keys: ↓ opens it, ↓ ↑ wrap, Home and End, Esc closes it with focus back on Share", () => {
    const button = mount();
    fireEvent.keyDown(button, { key: "ArrowDown" });
    expect(items()[0]).toHaveFocus();
    fireEvent.keyDown(items()[0]!, { key: "ArrowDown" });
    expect(items()[1]).toHaveFocus();
    fireEvent.keyDown(items()[1]!, { key: "End" });
    expect(items()[3]).toHaveFocus();
    fireEvent.keyDown(items()[3]!, { key: "ArrowDown" });
    expect(items()[0]).toHaveFocus();
    fireEvent.keyDown(items()[0]!, { key: "ArrowUp" });
    expect(items()[3]).toHaveFocus();
    fireEvent.keyDown(items()[3]!, { key: "Home" });
    expect(items()[0]).toHaveFocus();
    fireEvent.keyDown(items()[0]!, { key: "Escape" });
    expect(menu()).toBeNull();
    expect(button).toHaveFocus();
  });

  it("Tab and a press outside close it", () => {
    const button = mount();
    fireEvent.click(button);
    fireEvent.keyDown(items()[0]!, { key: "Tab" });
    expect(menu()).toBeNull();
    fireEvent.click(button);
    fireEvent.pointerDown(screen.getByText("Outside"));
    expect(menu()).toBeNull();
    fireEvent.click(button);
    fireEvent.pointerDown(items()[1]!); // inside: stays open
    expect(menu()).not.toBeNull();
  });

  it("Copy link copies the share page and says Link copied; a refused clipboard says the share failed", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const button = mount();
    fireEvent.click(button);
    await act(async () => fireEvent.click(items()[3]!));
    expect(writeText).toHaveBeenCalledWith(LINK);
    expect(menu()).toBeNull();
    expect(button).toHaveFocus();
    expect(useToasts.getState().toasts.map((toast) => [toast.title, toast.tone])).toEqual([
      ["Link copied", "success"],
    ]);
    writeText.mockImplementation(() => Promise.reject(new Error("denied")));
    fireEvent.click(button);
    await act(async () => fireEvent.click(items()[3]!));
    expect(useToasts.getState().toasts.at(-1)).toMatchObject({
      title: "We couldn't share this drop. Please try again.",
      tone: "error",
    });
  });
});

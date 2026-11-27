import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../../test/render";
import { AVATAR_PALETTE, Avatar, avatarColour, avatarInitial } from "./Avatar";

/** 48 nicknames as players pick them: Latin with digits and underscores, Ethiopic, mixed, near-duplicates. */
const NICKNAMES = [
  "Hana_08",
  "Yonas_12",
  "Liya_31",
  "Dawit_5",
  "Meron_19",
  "Abel_77",
  "Selam_42",
  "Kidus",
  "Bethlehem",
  "Tigist_2",
  "Natnael",
  "Mahlet_88",
  "Eyerusalem",
  "Biniyam_7",
  "Ruth",
  "Samuel_21",
  "Feven",
  "Henok_3",
  "Saron_99",
  "Yared",
  "Mekdes_14",
  "Robel",
  "Lidya_6",
  "Ermias_40",
  "Hiwot",
  "Nahom_11",
  "Tsion",
  "Kaleb_23",
  "Rahel_9",
  "Abenezer",
  "hana_08",
  "Hana_09",
  "ሐና",
  "ዮናስ",
  "ሊያ_31",
  "ዳዊት",
  "መሮን",
  "አቤል_7",
  "ሰላም",
  "ቅዱስ",
  "ቤተልሔም",
  "ትግስት",
  "ናትናኤል",
  "ማህሌት_8",
  "ሩት",
  "ሳሙኤል",
  "ፌቨን",
  "ሄኖክ",
];

const colourOf = (element: HTMLElement) =>
  AVATAR_PALETTE.find((pair) => pair.split(" ").every((name) => element.classList.contains(name)));

describe("Avatar (AC4)", () => {
  it("the same nickname gets the same colour on every render", () => {
    const first = renderIntl(<Avatar nickname="Hana_08" />);
    const a = colourOf(first.container.firstElementChild as HTMLElement);
    first.unmount();
    const second = renderIntl(<Avatar nickname="Hana_08" size="lg" />);
    const b = colourOf(second.container.firstElementChild as HTMLElement);
    expect(a).toBeDefined();
    expect(b).toBe(a);
    expect(avatarColour("Hana_08")).toBe(a);
  });

  it(`spreads ${NICKNAMES.length} nicknames over all 4 palette colours`, () => {
    expect(new Set(NICKNAMES).size).toBe(NICKNAMES.length);
    const counts = new Map<string, number>(AVATAR_PALETTE.map((pair) => [pair, 0]));
    for (const nickname of NICKNAMES) {
      const colour = avatarColour(nickname);
      counts.set(colour, counts.get(colour)! + 1);
    }
    for (const [pair, count] of counts) expect(count, pair).toBeGreaterThan(0);
    // No colour takes more than half: a spread, not one colour with a few strays.
    for (const [pair, count] of counts)
      expect(count, pair).toBeLessThanOrEqual(NICKNAMES.length / 2);
  });

  it("each colour is a palette pair: the background and its initial's colour", () => {
    expect(AVATAR_PALETTE).toEqual([
      "bg-avatar-1 text-avatar-1-fg",
      "bg-avatar-2 text-avatar-2-fg",
      "bg-avatar-3 text-avatar-3-fg",
      "bg-avatar-4 text-avatar-4-fg",
    ]);
  });

  it("the initial: the first letter uppercased, a whole Ethiopic syllable, a whole grapheme", () => {
    expect(avatarInitial("hana_08")).toBe("H");
    expect(avatarInitial("Selam_42")).toBe("S");
    expect(avatarInitial("ሐና")).toBe("ሐ");
    expect(avatarInitial("  ዮናስ ")).toBe("ዮ");
    // e + a combining acute accent is one letter on screen.
    expect(avatarInitial("éla")).toBe("É");
    expect(avatarInitial("")).toBe("");
  });

  it("decorative by default: hidden from assistive tech, the nickname beside it names the player", () => {
    const { container } = renderIntl(<Avatar nickname="hana_08" />);
    const avatar = container.firstElementChild as HTMLElement;
    expect(avatar).toHaveAttribute("aria-hidden", "true");
    expect(avatar).toHaveTextContent("H");
    expect(avatar).toHaveClass("size-8", "rounded-pill", "font-bold");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("standing alone: an image named by the nickname", () => {
    renderIntl(<Avatar nickname="Hana_08" decorative={false} />);
    expect(screen.getByRole("img", { name: "Hana_08" })).toHaveTextContent("H");
  });

  it("the three sizes, with initials at least 13 px", () => {
    const sizes = {
      sm: ["size-7", "text-caption"],
      md: ["size-8", "text-body-s"],
      lg: ["size-10", "text-v2-body"],
    };
    for (const [size, classes] of Object.entries(sizes)) {
      const { container, unmount } = renderIntl(
        <Avatar nickname="Hana_08" size={size as keyof typeof sizes} />,
      );
      expect(container.firstElementChild).toHaveClass(...classes);
      unmount();
    }
  });

  it("an empty nickname shows the person icon", () => {
    const { container } = renderIntl(<Avatar nickname=" " />);
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("in Amharic: the Ethiopic initial", () => {
    const { container } = renderIntl(<Avatar nickname="ሐና" size="sm" />, "am");
    expect(container.firstElementChild).toHaveTextContent("ሐ");
    expect(colourOf(container.firstElementChild as HTMLElement)).toBe(avatarColour("ሐና"));
  });
});

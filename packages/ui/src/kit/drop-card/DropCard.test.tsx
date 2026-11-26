import { screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../../test/render";
import { DropCard } from "./DropCard";
import { type KitLinkProps } from "../link";

const PHOTO = "https://img.test/galaxy.png";
const DETAIL = "/drop/?id=d_1";
const base = {
  name: "Samsung Galaxy A17, 128 GB",
  imageUrl: PHOTO,
  prizeSantim: 3_500_000,
  href: DETAIL,
} as const;

const card = () => screen.getByRole("article", { name: base.name });
const nameLink = () => screen.getByRole("link", { name: base.name });
const status = () => card().querySelector("[data-status]");

describe("DropCard", () => {
  it("live: LIVE, the card's clock with the phase, the CTA to its own target", () => {
    renderIntl(
      <DropCard
        {...base}
        variant="live"
        remainingMs={47_000}
        phaseKind="HOT"
        resetS={60}
        cta={{ label: "Enter live drop", href: "/drop/live/?id=d_1" }}
        meta="1,284 players · 312 bids"
      />,
    );
    expect(status()).toHaveTextContent("LIVE");
    expect(status()).toHaveAttribute("data-status", "live");
    const clock = within(card()).getByRole("timer", { name: "Time left" });
    expect(clock).toHaveTextContent("0:47");
    expect(clock).toHaveClass("text-clock-card");
    expect(card()).toHaveTextContent("Hot · resets to 1:00");
    const cta = screen.getByRole("link", { name: "Enter live drop" });
    expect(cta).toHaveAttribute("href", "/drop/live/?id=d_1");
    expect(cta).toHaveAccessibleDescription(base.name);
    expect(card()).toHaveTextContent("1,284 players · 312 bids");
  });

  it("upcoming: UPCOMING, the countdown boxes and the start line", () => {
    renderIntl(
      <DropCard
        {...base}
        variant="upcoming"
        remainingMs={5 * 3_600_000 + 14 * 60_000 + 30_000}
        startLine="Starts in · Tonight, 8:00 PM"
        cta={{ label: "Join · ETB 10", href: "/drop/join/?id=d_1" }}
      />,
    );
    expect(status()).toHaveTextContent("UPCOMING");
    const countdown = within(card()).getByRole("timer");
    expect(countdown).toHaveAccessibleName("5 hrs 14 min 30 sec");
    expect(card().querySelector(".text-clock-card")).toBeNull();
    expect(card()).toHaveTextContent("Starts in · Tonight, 8:00 PM");
    expect(screen.getByRole("link", { name: "Join · ETB 10" })).toHaveAttribute(
      "href",
      "/drop/join/?id=d_1",
    );
  });

  it("joined: upcoming's look with the joined CTA", () => {
    renderIntl(
      <DropCard
        {...base}
        variant="joined"
        remainingMs={60_000}
        cta={{ label: "You're in · waiting room", href: "/drop/waiting/?id=d_1" }}
      />,
    );
    expect(card()).toHaveAttribute("data-variant", "joined");
    expect(status()).toHaveTextContent("UPCOMING");
    expect(within(card()).getByRole("timer")).toHaveAccessibleName("0 hrs 1 min 0 sec");
    expect(screen.getByRole("link", { name: "You're in · waiting room" })).toHaveAttribute(
      "href",
      "/drop/waiting/?id=d_1",
    );
  });

  it("the whole card links to the Detail through the name: one stretched link, none inside another", () => {
    renderIntl(
      <DropCard
        {...base}
        variant="upcoming"
        remainingMs={60_000}
        cta={{ label: "Join · ETB 10", href: "/drop/join/?id=d_1" }}
        corner={<button type="button" aria-label="Remind me" />}
      />,
    );
    expect(nameLink()).toHaveAttribute("href", DETAIL);
    expect(nameLink()).toHaveClass("after:absolute", "after:inset-0", "focus-ring");
    expect(nameLink().closest("h3")).not.toBeNull();
    // Two links, neither inside the other; the CTA and the corner sit above the stretched one.
    const links = within(card()).getAllByRole("link");
    expect(links).toHaveLength(2);
    for (const link of links) expect(link.querySelector("a")).toBeNull();
    expect(screen.getByRole("link", { name: "Join · ETB 10" })).toHaveClass("relative", "z-10");
    expect(screen.getByRole("button", { name: "Remind me" }).parentElement).toHaveClass("z-10");
  });

  it("the prize line: Prize worth ETB 35,000, from santim", () => {
    renderIntl(
      <DropCard
        {...base}
        variant="upcoming"
        remainingMs={null}
        cta={{ label: "Join · ETB 10", href: "/drop/join/?id=d_1" }}
      />,
    );
    expect(card()).toHaveTextContent("Prize worth");
    expect(card().textContent?.replaceAll(" ", " ")).toContain("ETB 35,000");
  });

  it("the photo: lazy and decorative, eager for the first card; no photo without https", () => {
    const { container, rerender } = renderIntl(
      <DropCard
        {...base}
        variant="upcoming"
        remainingMs={null}
        cta={{ label: "Join", href: "/x" }}
      />,
    );
    const img = container.querySelector("img")!;
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("loading", "lazy");
    rerender(
      <DropCard
        {...base}
        variant="upcoming"
        remainingMs={null}
        priority
        cta={{ label: "Join", href: "/x" }}
      />,
    );
    expect(container.querySelector("img")).toHaveAttribute("loading", "eager");
    rerender(
      <DropCard
        {...base}
        imageUrl="http://img.test/a.png"
        variant="upcoming"
        remainingMs={null}
        cta={{ label: "Join", href: "/x" }}
      />,
    );
    expect(container.querySelector("img")).toBeNull();
    rerender(
      <DropCard
        {...base}
        imageUrl={null}
        variant="upcoming"
        remainingMs={null}
        cta={{ label: "Join", href: "/x" }}
      />,
    );
    expect(container.querySelector("img")).toBeNull();
  });

  it("uses the app's Link for both links; heading level 2 when asked", () => {
    const seen: string[] = [];
    function AppLink(props: KitLinkProps) {
      seen.push(props.href);
      return <a data-app-link {...props} />;
    }
    const props: ComponentProps<typeof DropCard> = {
      ...base,
      variant: "upcoming",
      remainingMs: 60_000,
      cta: { label: "Join · ETB 10", href: "/drop/join/?id=d_1" },
      headingLevel: 2,
      Link: AppLink,
    };
    renderIntl(<DropCard {...props} />);
    expect(seen).toEqual([DETAIL, "/drop/join/?id=d_1"]);
    expect(nameLink().closest("h2")).not.toBeNull();
    expect(card().querySelectorAll("[data-app-link]")).toHaveLength(2);
  });

  it("in Amharic: the pill, the phase and the prize line", () => {
    renderIntl(
      <DropCard
        {...base}
        variant="live"
        remainingMs={7_000}
        phaseKind="FINAL"
        resetS={30}
        cta={{ label: "ወደ ቀጥታ ጨረታው ይግቡ", href: "/drop/live/?id=d_1" }}
      />,
      "am",
    );
    expect(status()).toHaveTextContent("ቀጥታ");
    expect(card()).toHaveTextContent("መጨረሻ · ወደ 0:30");
    expect(card()).toHaveTextContent("የሽልማቱ ዋጋ");
    expect(within(card()).getByRole("timer", { name: "የቀረው ጊዜ" })).toHaveClass("text-white");
    expect(screen.getByRole("link", { name: "ወደ ቀጥታ ጨረታው ይግቡ" })).toBeInTheDocument();
  });
});

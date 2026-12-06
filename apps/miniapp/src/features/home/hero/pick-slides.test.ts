// F78 AC2 and F85 AC1: which hero slides a guest sees (BACKEND §4 on the client, F78 plan D1–D4, F85 plan D1), one test
// per rule.
import { describe, expect, it } from "vitest";
import { heroWinner, nextKit, pickSlides, type HeroSlide } from "./pick-slides";
import { DAY, NOW, drop, winner } from "./test-data";

const kinds = (slides: HeroSlide[]) => slides.map((slide) => slide.kind);

describe("pickSlides (F85 AC1)", () => {
  it("the order: poster, live, winner, kit (four at most)", () => {
    const live = drop({ status: "LIVE", name: "Galaxy A17" });
    const hana = winner();
    const kit = kitDrop();
    const slides = pickSlides({
      live: [live],
      upcoming: [drop()],
      kits: [kit],
      winners: [hana],
      nowMs: NOW,
    });
    expect(kinds(slides)).toEqual(["poster", "live", "winner", "kit"]);
    expect(slides[1]).toEqual({ kind: "live", drop: live });
    expect(slides[2]).toEqual({ kind: "winner", winner: hana });
    expect(slides[3]).toEqual({ kind: "kit", kit });
  });

  it("nothing live: poster, winner, kit", () => {
    const soon = drop({ name: 'LG 55" TV' });
    const slides = pickSlides({
      upcoming: [soon],
      kits: [kitDrop()],
      winners: [winner()],
      nowMs: NOW,
    });
    expect(kinds(slides)).toEqual(["poster", "winner", "kit"]);
    // The poster names the next drop.
    expect(slides[0]).toEqual({ kind: "poster", drop: soon });
  });

  it("each slide only with its data, never faked, and never a mix slide", () => {
    const live = drop({ status: "LIVE" });
    expect(kinds(pickSlides({ live: [live], nowMs: NOW }))).toEqual(["poster", "live"]);
    expect(kinds(pickSlides({ winners: [winner()], nowMs: NOW }))).toEqual(["poster", "winner"]);
    expect(kinds(pickSlides({ kits: [kitDrop()], nowMs: NOW }))).toEqual(["poster", "kit"]);
    expect(kinds(pickSlides({ live: [live], kits: [kitDrop()], nowMs: NOW }))).toEqual([
      "poster",
      "live",
      "kit",
    ]);
    const all = pickSlides({
      live: [live, drop({ status: "PAUSED" })],
      upcoming: [drop(), drop()],
      kits: [kitDrop(), kitDrop()],
      winners: [winner(), winner()],
      nowMs: NOW,
    });
    // Two of each in the reads: still one slide of each kind, in order.
    expect(kinds(all)).toEqual(["poster", "live", "winner", "kit"]);
  });
});

describe("pickSlides (F78 AC2, kept)", () => {
  it("the live drop is the one with the most players; ties keep the list's order", () => {
    const small = drop({ status: "LIVE", registeredCount: 80 });
    const big = drop({ status: "LIVE", registeredCount: 1284 });
    const alsoBig = drop({ status: "LIVE", registeredCount: 1284 });
    const slides = pickSlides({ live: [small, big, alsoBig], nowMs: NOW });
    expect(slides[1]).toEqual({ kind: "live", drop: big });
  });

  it("a paused drop counts as live; an ended row in the cache doesn't", () => {
    const paused = drop({ status: "PAUSED", registeredCount: 50 });
    const ended = drop({ status: "CLOSED", registeredCount: 9000 });
    const slides = pickSlides({ live: [ended, paused], nowMs: NOW });
    expect(slides[1]).toEqual({ kind: "live", drop: paused });
  });

  it("no eligible winner: older than 7 days or a prize under ETB 5,000 → no winner slide", () => {
    const live = drop({ status: "LIVE" });
    const old = winner({ closedAt: new Date(NOW - 7 * DAY - 60_000).toISOString() });
    const cheap = winner({ referencePriceSantim: 499_999 });
    const unpriced = winner({ referencePriceSantim: null });
    const slides = pickSlides({ live: [live], winners: [old, cheap, unpriced], nowMs: NOW });
    expect(kinds(slides)).toEqual(["poster", "live"]);
  });

  it("the winner is the latest eligible one (exactly 7 days and ETB 5,000 pass)", () => {
    const edge = winner({
      closedAt: new Date(NOW - 7 * DAY).toISOString(),
      referencePriceSantim: 500_000,
    });
    expect(heroWinner([winner({ referencePriceSantim: 100 }), edge], NOW)).toBe(edge);
  });

  it("nothing at all (the reads failed or are empty): the poster alone, with no drop to name", () => {
    expect(pickSlides({ nowMs: NOW })).toEqual([{ kind: "poster", drop: null }]);
  });

  it("the poster beside the live slide names another drop when there is one", () => {
    const top = drop({ status: "LIVE", registeredCount: 900 });
    const second = drop({ status: "LIVE", registeredCount: 100 });
    const soon = drop();
    expect(pickSlides({ live: [top, second], upcoming: [soon], nowMs: NOW })[0]).toEqual({
      kind: "poster",
      drop: second,
    });
    expect(pickSlides({ live: [top], upcoming: [soon], nowMs: NOW })[0]).toEqual({
      kind: "poster",
      drop: soon,
    });
    // No other drop: the live one.
    expect(pickSlides({ live: [top], nowMs: NOW })[0]).toEqual({ kind: "poster", drop: top });
  });

  it("the next drop is the soonest to start, and a drop in both lists is the live one", () => {
    const later = drop({ startAt: new Date(NOW + 2 * DAY).toISOString() });
    const sooner = drop({ startAt: new Date(NOW + DAY).toISOString() });
    expect(pickSlides({ upcoming: [later, sooner], nowMs: NOW })[0]).toEqual({
      kind: "poster",
      drop: sooner,
    });
    const started = drop({ status: "LIVE" });
    const cachedUpcoming = { ...started, status: "SCHEDULED" as const };
    const slides = pickSlides({ live: [started], upcoming: [cachedUpcoming], nowMs: NOW });
    expect(kinds(slides)).toEqual(["poster", "live"]);
    expect(slides[0]).toEqual({ kind: "poster", drop: started });
  });

  it("the kit is the soonest; a live kit is the next one; an ended kit isn't (F83 plan D6)", () => {
    const later = kitDrop({ startAt: new Date(NOW + 3 * DAY).toISOString() });
    const soon = kitDrop({ startAt: new Date(NOW + DAY).toISOString() });
    expect(pickSlides({ kits: [later, soon], nowMs: NOW })[1]).toEqual({ kind: "kit", kit: soon });
    const ended = kitDrop({ status: "CLOSED" });
    const running = kitDrop({ status: "LIVE", startAt: new Date(NOW - DAY).toISOString() });
    const slides = pickSlides({ kits: [ended, kitDrop(), running], nowMs: NOW });
    expect(slides[1]).toEqual({ kind: "kit", kit: running });
    expect(nextKit([ended])).toBeNull();
  });
});

function kitDrop(over: Parameters<typeof drop>[0] = {}) {
  return drop({
    name: "Game zone kit",
    category: "GAMING",
    worth: 23_000_000,
    ...over,
    product: {
      name: "Game zone kit",
      image: "https://cdn.drop.test/kit.svg",
      category: "GAMING",
      referencePriceSantim: 23_000_000,
      kind: "KIT",
      items: [
        { qty: 2, name: "Smart TV" },
        { qty: 2, name: "PS5" },
      ],
    },
  });
}

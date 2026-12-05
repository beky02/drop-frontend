// F78 AC2: which hero slides a guest sees (BACKEND §4 on the client, plan D1–D4), one test per rule.
import { describe, expect, it } from "vitest";
import { heroWinner, nextKit, pickSlides, type HeroSlide } from "./pick-slides";
import { DAY, NOW, drop, winner } from "./test-data";

const kinds = (slides: HeroSlide[]) => slides.map((slide) => slide.kind);

describe("pickSlides (F78 AC2)", () => {
  it("a drop live and an eligible winner: mix (with the strip), winner, poster, live", () => {
    const live = drop({ status: "LIVE", name: "Galaxy A17" });
    const hana = winner();
    const slides = pickSlides({ live: [live], upcoming: [drop()], winners: [hana], nowMs: NOW });
    expect(kinds(slides)).toEqual(["mix", "winner", "poster", "live"]);
    expect(slides[0]).toEqual({ kind: "mix", drop: live, winner: hana, kit: null });
    expect(slides[3]).toEqual({ kind: "live", drop: live });
  });

  it("the live drop is the one with the most players; ties keep the list's order", () => {
    const small = drop({ status: "LIVE", registeredCount: 80 });
    const big = drop({ status: "LIVE", registeredCount: 1284 });
    const alsoBig = drop({ status: "LIVE", registeredCount: 1284 });
    const slides = pickSlides({ live: [small, big, alsoBig], nowMs: NOW });
    expect(slides[0]).toMatchObject({ kind: "mix", drop: big });
    expect(slides.at(-1)).toEqual({ kind: "live", drop: big });
  });

  it("a paused drop counts as live; an ended row in the cache doesn't", () => {
    const paused = drop({ status: "PAUSED", registeredCount: 50 });
    const ended = drop({ status: "CLOSED", registeredCount: 9000 });
    const slides = pickSlides({ live: [ended, paused], nowMs: NOW });
    expect(slides[0]).toMatchObject({ kind: "mix", drop: paused });
  });

  it("nothing live: winner, poster (no mix, no live)", () => {
    const soon = drop({ name: 'LG 55" TV' });
    const slides = pickSlides({ live: [], upcoming: [soon], winners: [winner()], nowMs: NOW });
    expect(kinds(slides)).toEqual(["winner", "poster"]);
    // The poster names the next drop.
    expect(slides[1]).toEqual({ kind: "poster", drop: soon });
  });

  it("no eligible winner: older than 7 days or a prize under ETB 5,000 → no winner slide, no strip", () => {
    const live = drop({ status: "LIVE" });
    const old = winner({ closedAt: new Date(NOW - 7 * DAY - 60_000).toISOString() });
    const cheap = winner({ referencePriceSantim: 499_999 });
    const unpriced = winner({ referencePriceSantim: null });
    const slides = pickSlides({ live: [live], winners: [old, cheap, unpriced], nowMs: NOW });
    expect(kinds(slides)).toEqual(["mix", "poster", "live"]);
    expect(slides[0]).toEqual({ kind: "mix", drop: live, winner: null, kit: null });
  });

  it("launch-mode style empty winners: mix without the strip, poster, live", () => {
    const slides = pickSlides({ live: [drop({ status: "LIVE" })], winners: [], nowMs: NOW });
    expect(kinds(slides)).toEqual(["mix", "poster", "live"]);
    expect(slides[0]).toMatchObject({ winner: null });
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
    expect(pickSlides({ live: [top, second], upcoming: [soon], nowMs: NOW })[1]).toEqual({
      kind: "poster",
      drop: second,
    });
    expect(pickSlides({ live: [top], upcoming: [soon], nowMs: NOW })[1]).toEqual({
      kind: "poster",
      drop: soon,
    });
    // No other drop: the live one.
    expect(pickSlides({ live: [top], nowMs: NOW })[1]).toEqual({ kind: "poster", drop: top });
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
    expect(kinds(slides)).toEqual(["mix", "poster", "live"]);
    expect(slides[1]).toEqual({ kind: "poster", drop: started });
  });

  it("kits (F83 plan D6): the kit slide after the poster, the mix's strip with the same kit; five slides at most", () => {
    const live = drop({ status: "LIVE", name: "Galaxy A17" });
    const later = kitDrop({ startAt: new Date(NOW + 3 * DAY).toISOString() });
    const soon = kitDrop({ startAt: new Date(NOW + DAY).toISOString() });
    const slides = pickSlides({
      live: [live],
      upcoming: [drop()],
      kits: [later, soon],
      winners: [winner()],
      nowMs: NOW,
    });
    expect(kinds(slides)).toEqual(["mix", "winner", "poster", "kit", "live"]);
    expect(slides[0]).toMatchObject({ kind: "mix", kit: soon });
    expect(slides[3]).toEqual({ kind: "kit", kit: soon });
  });

  it("nothing live: winner, poster, kit; a live kit is the next one; an ended kit isn't", () => {
    const ended = kitDrop({ status: "CLOSED" });
    const running = kitDrop({ status: "LIVE", startAt: new Date(NOW - DAY).toISOString() });
    const slides = pickSlides({
      kits: [ended, kitDrop(), running],
      winners: [winner()],
      nowMs: NOW,
    });
    expect(kinds(slides)).toEqual(["winner", "poster", "kit"]);
    expect(slides[2]).toEqual({ kind: "kit", kit: running });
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

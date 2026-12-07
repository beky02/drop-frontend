// G6's link builder (F31b; F31 AC 4): one https link from a bare host, each target carrying it encoded.
import { describe, expect, it } from "vitest";
import { dropShareUrl, shareLinkFor, shareTargets, shareable } from "./share-link";

const LINK = "https://s.drop.et/d/DR-7K2Q9";

describe("dropShareUrl", () => {
  it("https://<shareHost>/d/<code>, the code encoded", () => {
    expect(dropShareUrl("s.drop.et", "DR-7K2Q9")).toBe(LINK);
    expect(dropShareUrl("localhost:4173", "DR-7K2Q9")).toBe("https://localhost:4173/d/DR-7K2Q9");
    expect(dropShareUrl("s.drop.et", "DR 7/K")).toBe("https://s.drop.et/d/DR%207%2FK");
  });

  it("no code, or a host that isn't a bare host name: no link", () => {
    expect(dropShareUrl("s.drop.et", null)).toBeNull();
    expect(dropShareUrl("s.drop.et", "")).toBeNull();
    for (const host of [
      "",
      "javascript:alert(1)//",
      "evil.example/path",
      "https://s.drop.et",
      "a b",
      "-x.et",
    ]) {
      expect([host, dropShareUrl(host, "DR-7K2Q9")]).toEqual([host, null]);
    }
  });
});

describe("shareable (the owner's Q1, 29 Nov: a scheduled drop only; a free one has no approved line)", () => {
  it("a SCHEDULED drop with a paid entry; nothing else", () => {
    expect(shareable({ status: "SCHEDULED", entryFeeSantim: 1000 })).toBe(true);
    expect(shareable({ status: "SCHEDULED", entryFeeSantim: 0 })).toBe(false);
    for (const status of ["LIVE", "PAUSED", "AWARDED", "CANCELLED", "POSTPONED"] as const) {
      expect([status, shareable({ status, entryFeeSantim: 1000 })]).toEqual([status, false]);
    }
    expect(
      shareLinkFor({ status: "SCHEDULED", entryFeeSantim: 1000, code: "DR-7K2Q9" }, "s.drop.et"),
    ).toBe(LINK);
    expect(
      shareLinkFor({ status: "LIVE", entryFeeSantim: 1000, code: "DR-7K2Q9" }, "s.drop.et"),
    ).toBeNull();
  });
});

describe("shareTargets", () => {
  const message = 'Join me in the LG 55" TV drop Nov 28, 8:00 PM. Entry is ETB 10.';

  it("each carries the link, encoded; the message rides along", () => {
    const targets = shareTargets(LINK, message);
    expect(targets.telegram).toBe(
      `https://t.me/share/url?url=${encodeURIComponent(LINK)}&text=${encodeURIComponent(message)}`,
    );
    expect(targets.whatsapp).toBe(
      `https://wa.me/?text=${encodeURIComponent(`${message} ${LINK}`)}`,
    );
    expect(targets.sms).toBe(`sms:?body=${encodeURIComponent(`${message} ${LINK}`)}`);
    // Facebook's sharer takes the link alone, never the message (F90 plan D6).
    expect(targets.facebook).toBe(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(LINK)}`,
    );
    for (const href of Object.values(targets)) {
      expect(decodeURIComponent(href)).toContain(LINK);
      expect(href).not.toMatch(/[ "]/); // encoded: no raw space or quote in a URL
    }
  });

  it("an emptied message sends the link alone", () => {
    const targets = shareTargets(LINK, "   ");
    expect(targets.telegram).toBe(`https://t.me/share/url?url=${encodeURIComponent(LINK)}`);
    expect(targets.whatsapp).toBe(`https://wa.me/?text=${encodeURIComponent(LINK)}`);
    expect(targets.sms).toBe(`sms:?body=${encodeURIComponent(LINK)}`);
  });
});

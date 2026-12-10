// F94 scope 2 (plan D1, D19): the one list of desktop pages — Home (F97: everyone's, with the signed-in board), `/drops`
// and `/drop` (F95), the help pages (F99), Winners (F100), nothing else; and a failed desktop chunk turning the chrome off for the visit.
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  DESKTOP_PAGES,
  hasDesktopChrome,
  reportDesktopFailure,
  resetDesktopFailure,
  useDesktopFailed,
} from "./desktop-pages";

const guest = { settled: true, signedIn: false };
const signedIn = { settled: true, signedIn: true };
const starting = { settled: false, signedIn: false };

afterEach(() => resetDesktopFailure());

describe("the desktop pages (F94 scope 2)", () => {
  it("is one list: Home (F97), /drops, the drop page (F95), the three help pages (F99), Winners (F100), a Winner (F103), My drops and Me (F104), Wallet (F105), the live room (F106), the waiting room and the result (F107), You're in (F107b), the four practice pages (F110), Terms and Privacy (F111), each for everyone", () => {
    expect(DESKTOP_PAGES).toEqual({
      "/": "everyone",
      "/drops": "everyone",
      "/drop": "everyone",
      "/how-it-works": "everyone",
      "/fairness": "everyone",
      "/help": "everyone",
      "/winners": "everyone",
      "/winner": "everyone",
      "/me/drops": "everyone",
      "/me": "everyone",
      "/me/wallet": "everyone",
      "/me/transactions": "everyone",
      "/drop/live": "everyone",
      "/drop/wait": "everyone",
      "/drop/result": "everyone",
      "/claim": "everyone",
      "/claim/called": "everyone",
      "/claim/status": "everyone",
      "/drop/joined": "everyone",
      "/practice": "everyone",
      "/practice/quiz": "everyone",
      "/practice/live": "everyone",
      "/practice/done": "everyone",
      "/legal/terms": "everyone",
      "/legal/privacy": "everyone",
    });
  });

  it("Terms and Privacy for everyone (F111), guest or signed in, with or without the slash, settled or not", () => {
    for (const path of ["/legal/terms", "/legal/terms/", "/legal/privacy", "/legal/privacy/"]) {
      expect(hasDesktopChrome(path, guest)).toBe(true);
      expect(hasDesktopChrome(path, signedIn)).toBe(true);
      expect(hasDesktopChrome(path, starting)).toBe(true);
    }
  });

  it("the three claim pages for everyone (F109), with or without the slash, settled or not", () => {
    for (const path of ["/claim", "/claim/", "/claim/called", "/claim/called/", "/claim/status/"]) {
      expect(hasDesktopChrome(path, signedIn)).toBe(true);
      expect(hasDesktopChrome(path, starting)).toBe(true);
    }
  });

  it("the waiting room and the result for everyone (F107), with or without the slash, settled or not", () => {
    for (const path of ["/drop/wait", "/drop/wait/", "/drop/result", "/drop/result/"]) {
      expect(hasDesktopChrome(path, signedIn)).toBe(true);
      expect(hasDesktopChrome(path, starting)).toBe(true);
    }
  });

  it("Wallet on both of its routes (F105), with or without the slash; not Me's other pages", () => {
    for (const path of ["/me/wallet", "/me/wallet/", "/me/transactions", "/me/transactions/"]) {
      expect(hasDesktopChrome(path, signedIn)).toBe(true);
      expect(hasDesktopChrome(path, starting)).toBe(true);
    }
    expect(hasDesktopChrome("/me/limits/", signedIn)).toBe(false);
  });

  it("Winners for everyone (F100), with or without the slash, settled or not", () => {
    for (const path of ["/winners", "/winners/"]) {
      expect(hasDesktopChrome(path, guest)).toBe(true);
      expect(hasDesktopChrome(path, signedIn)).toBe(true);
      expect(hasDesktopChrome(path, starting)).toBe(true);
    }
  });

  it("the help pages for everyone (F99), with or without the slash", () => {
    for (const path of ["/how-it-works/", "/fairness", "/help/"]) {
      expect(hasDesktopChrome(path, guest)).toBe(true);
      expect(hasDesktopChrome(path, signedIn)).toBe(true);
      expect(hasDesktopChrome(path, starting)).toBe(true);
    }
    expect(hasDesktopChrome("/settings/help/", signedIn)).toBe(false);
  });

  it("/drop for everyone (F95); of its sub-pages the live room (F106), the waiting room and the result (F107)", () => {
    for (const path of ["/drop", "/drop/"]) {
      expect(hasDesktopChrome(path, guest)).toBe(true);
      expect(hasDesktopChrome(path, signedIn)).toBe(true);
      expect(hasDesktopChrome(path, starting)).toBe(true);
    }
  });

  it("You're in for everyone (F107b: from 1024 px it hands over to the drop page's pop-up), with or without the slash", () => {
    for (const path of ["/drop/joined", "/drop/joined/"]) {
      expect(hasDesktopChrome(path, signedIn)).toBe(true);
      expect(hasDesktopChrome(path, starting)).toBe(true);
    }
  });

  it("the live room (F106; a signed-in page: the room's gate keeps guests out), with or without the slash", () => {
    for (const path of ["/drop/live", "/drop/live/"]) {
      expect(hasDesktopChrome(path, signedIn)).toBe(true);
      expect(hasDesktopChrome(path, starting)).toBe(true);
    }
  });

  it("/drops for everyone, settled or not, with or without the trailing slash", () => {
    for (const path of ["/drops", "/drops/"]) {
      expect(hasDesktopChrome(path, guest)).toBe(true);
      expect(hasDesktopChrome(path, signedIn)).toBe(true);
      expect(hasDesktopChrome(path, starting)).toBe(true);
    }
  });

  it("Home for everyone (F97 scope 1): a guest, a signed-in player, and while the session starts", () => {
    expect(hasDesktopChrome("/", guest)).toBe(true);
    expect(hasDesktopChrome("/", signedIn)).toBe(true);
    expect(hasDesktopChrome("/", starting)).toBe(true);
  });

  it("My drops and Me for everyone (F104; signed-in pages: the session gate keeps guests out), with or without the slash", () => {
    for (const path of ["/me", "/me/", "/me/drops", "/me/drops/"]) {
      expect(hasDesktopChrome(path, signedIn)).toBe(true);
      expect(hasDesktopChrome(path, starting)).toBe(true);
    }
  });

  it("every other page keeps the phone column", () => {
    for (const path of ["/me/notifications/", "/me/limits/", "/story/"]) {
      expect(hasDesktopChrome(path, guest)).toBe(false);
      expect(hasDesktopChrome(path, signedIn)).toBe(false);
    }
    expect(hasDesktopChrome(null, guest)).toBe(false);
  });

  it("after a desktop chunk failed: no chrome anywhere", () => {
    expect(hasDesktopChrome("/drops/", signedIn, true)).toBe(false);
    expect(hasDesktopChrome("/", guest, true)).toBe(false);
  });
});

describe("a failed desktop chunk (F94 plan D19, backlog F93 Q2)", () => {
  it("is false until reported, then true for the visit", () => {
    const { result } = renderHook(() => useDesktopFailed());
    expect(result.current).toBe(false);
    act(() => reportDesktopFailure());
    expect(result.current).toBe(true);
    act(() => reportDesktopFailure());
    expect(result.current).toBe(true);
  });
});

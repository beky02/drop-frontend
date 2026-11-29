// The mini-app module that imports the mocks (lint enforces it; so may F06e's demo panel, ./live-demo). Loaded by
// src/lib/api.ts with import() in mock mode only, so it never reaches a live build (scripts/api-mode.mjs checks it).
import { MOCK_BASE_URL } from "@drop/api";
import { startMockWorker } from "@drop/api/mocks/browser";
import type { LiveDrop } from "@drop/live";
import { createMockTelebirr, type MockTelebirr } from "@drop/telebirr/mock";
import type { LiveHandle } from "./api";
import { bootPage } from "./live-demo/boot";
import { simFlagOn } from "./live-demo/flag";

/** Playwright's handle on the app's live client (F05b): what a mounted `useLiveDrop` would do. */
export interface LiveControls {
  /** Follow a drop (opens its channel, and the socket); kept across a client rebuild. */
  follow(dropId: string): void;
  unfollow(dropId: string): void;
  /** The drop's view as plain data (`remainingMs` left out). */
  view(dropId: string): Omit<LiveDrop, "remainingMs">;
}

declare global {
  interface Window {
    /** Only in a mock build: the mock telebirr bridge, for Playwright (`payOutcome`, `calls`). */
    __dropTelebirr?: MockTelebirr;
    /** Only in a mock build: the app's live client, for Playwright (F05b). */
    __dropLive?: LiveControls;
  }
}

/**
 * Registers MSW's worker (`/mockServiceWorker.js`) and answers the app's API from F01c's mocks. Then, when the
 * simulated drop owns the fake live server in this tab (`pnpm dev`, or after "Run a drop"), tells it the mock's drop
 * before any request is answered, so before the socket's ticket (F06h plan D1: a reload puts both back to the fixture).
 */
export async function startMocks(): Promise<void> {
  const mocks = await startMockWorker({ baseUrl: MOCK_BASE_URL });
  if (simFlagOn()) await bootPage(mocks);
}

let telebirr: MockTelebirr | undefined;

/**
 * Where the mock bridge is, for this tab (sessionStorage `drop.mocks.telebirr`, set by e2e before the page loads):
 * `outside` — outside telebirr, so the session starts signed out as a live phase-1 build does (F33a); `refusing` —
 * inside one that refuses to sign in. Anything else: inside telebirr, signing in the sample user.
 */
export const MOCK_TELEBIRR_KEY = "drop.mocks.telebirr";

function placed(bridge: MockTelebirr): MockTelebirr {
  let where: string | null = null;
  try {
    where = window.sessionStorage.getItem(MOCK_TELEBIRR_KEY);
  } catch {
    // Blocked storage: inside telebirr.
  }
  if (where === "outside") bridge.isInTelebirr = () => false;
  if (where === "refusing") bridge.authOutcome = "failed";
  return bridge;
}

/** The mock bridge "inside telebirr" (one per page): signs in the sample user, simulates the payment sheet. */
export function mockTelebirr(): MockTelebirr {
  telebirr ??= placed(createMockTelebirr());
  window.__dropTelebirr = telebirr;
  return telebirr;
}

/** Sets `window.__dropLive` on the app's live store; returns the undo (src/lib/api.ts `exposeLive`). */
export function exposeLive(live: LiveHandle): () => void {
  const followed = new Map<string, () => void>();
  const noop = () => {};
  window.__dropLive = {
    follow(dropId) {
      if (followed.has(dropId)) return;
      let stop = live.getClient().subscribe(dropId, noop);
      const off = live.subscribe(() => {
        stop();
        stop = live.getClient().subscribe(dropId, noop);
      });
      followed.set(dropId, () => {
        off();
        stop();
      });
    },
    unfollow(dropId) {
      followed.get(dropId)?.();
      followed.delete(dropId);
    },
    view: (dropId) => JSON.parse(JSON.stringify(live.getClient().view(dropId))),
  };
  return () => {
    for (const stop of followed.values()) stop();
    delete window.__dropLive;
  };
}

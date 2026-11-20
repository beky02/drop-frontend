// The only mini-app module that imports the mocks (lint enforces it). Loaded by src/lib/api.ts with import() in
// mock mode only, so it never reaches a live build (scripts/api-mode.mjs checks the output).
import { MOCK_BASE_URL } from "@drop/api";
import { startMockWorker } from "@drop/api/mocks/browser";

/** Registers MSW's worker (`/mockServiceWorker.js`) and answers the app's API from F01c's mocks. */
export async function startMocks(): Promise<void> {
  await startMockWorker({ baseUrl: MOCK_BASE_URL });
}

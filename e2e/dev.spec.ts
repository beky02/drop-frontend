import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { portsFor } from "../scripts/ports.mjs";
import { MESSAGES, ROUTES, WCAG, titleFor } from "./routes";

const home = ROUTES.find((route) => route.path === "/");
if (!home) throw new Error("No home route");

// This checkout's dev servers (scripts/ports.mjs, F20a): :3000 and :3001 in the main checkout.
const { miniappDev, adminDev } = portsFor();
const MINIAPP = `http://localhost:${miniappDev}`;
const ADMIN = `http://localhost:${adminDev}`;

// F01 AC-1: `pnpm dev` serves both apps. Runs in the dev project (E2E_DEV=1), which starts `pnpm dev`
// or reuses one that is already running.
test("pnpm dev serves the mini-app and the admin on this checkout's ports", async ({
  page,
  request,
}) => {
  await page.goto(`${MINIAPP}/`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(home, "en"));

  // Turbo starts both apps; the admin may still be compiling when the mini-app answers.
  await expect(async () => {
    const response = await request.get(`${ADMIN}/login`);
    expect(response.status()).toBe(200);
  }).toPass({ timeout: 120_000 });

  await page.goto(`${ADMIN}/`);
  await expect(page).toHaveURL(`${ADMIN}/login`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.admin.signInTitle);

  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
});

// F01d AC 2: unset, NEXT_PUBLIC_API_MODE is mock under `next dev` — the worker is served and the mocks start.
test("next dev with the mode unset serves the worker and starts the mocks", async ({
  page,
  request,
}) => {
  const worker = await request.get(`${MINIAPP}/mockServiceWorker.js`);
  expect(worker.status()).toBe(200);
  expect(await worker.text()).toContain("INTEGRITY_CHECKSUM");

  await page.goto(`${MINIAPP}/`);
  await page.waitForFunction(
    () => (window as unknown as { __dropMocks?: { ready?: boolean } }).__dropMocks?.ready === true,
    undefined,
    { timeout: 60_000 },
  );
});

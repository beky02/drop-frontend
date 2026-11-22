import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { MESSAGES, ROUTES, WCAG, titleFor } from "./routes";

const home = ROUTES.find((route) => route.path === "/");
if (!home) throw new Error("No home route");

// F01 AC-1: `pnpm dev` serves both apps. Runs in the dev project (E2E_DEV=1), which starts `pnpm dev`
// or reuses one that is already running.
test("pnpm dev serves the mini-app on :3000 and the admin on :3001", async ({ page, request }) => {
  await page.goto("http://localhost:3000/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(home, "en"));

  // Turbo starts both apps; the admin may still be compiling when the mini-app answers.
  await expect(async () => {
    const response = await request.get("http://localhost:3001/login");
    expect(response.status()).toBe(200);
  }).toPass({ timeout: 120_000 });

  await page.goto("http://localhost:3001/");
  await expect(page).toHaveURL("http://localhost:3001/login");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(MESSAGES.en.admin.signInTitle);

  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
});

// F01d AC 2: unset, NEXT_PUBLIC_API_MODE is mock under `next dev` — the worker is served and the mocks start.
test("next dev with the mode unset serves the worker and starts the mocks", async ({
  page,
  request,
}) => {
  const worker = await request.get("http://localhost:3000/mockServiceWorker.js");
  expect(worker.status()).toBe(200);
  expect(await worker.text()).toContain("INTEGRITY_CHECKSUM");

  await page.goto("http://localhost:3000/");
  await page.waitForFunction(
    () => (window as unknown as { __dropMocks?: { ready?: boolean } }).__dropMocks?.ready === true,
    undefined,
    { timeout: 60_000 },
  );
});

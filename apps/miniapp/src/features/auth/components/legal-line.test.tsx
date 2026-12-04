// The auth screens' legal line: the full sentence on Welcome and log in, links only under sign up's 18+ checkbox (F70b,
// the owner, 4 Dec 2026: "Links only"), in en and am, with `/config`'s links in a new tab.
import { setupMockServer } from "@drop/api/mocks/node";
import { messages as COPY } from "@drop/i18n/messages/auth";
import { screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { openScreen } from "../../../test/screen";
import { LegalLine } from "./legal-line";

vi.mock("next/navigation", () => ({
  usePathname: () => "/welcome/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

describe("LegalLine", () => {
  it.each(["en", "am"] as const)(
    "in %s: the full sentence, then Terms · Privacy as links",
    async (locale) => {
      await openScreen((deps) => <LegalLine api={deps.api} />, {
        insideTelebirr: false,
        copy: PAGE_MESSAGES.auth,
        locale,
      });
      const line = (await screen.findByRole("link", { name: COPY[locale].terms })).closest("p")!;
      expect(line.textContent?.replace(/\s+/g, " ").trim()).toBe(
        `${COPY[locale].legal} ${COPY[locale].terms} · ${COPY[locale].privacy}`,
      );
    },
  );

  it.each(["en", "am"] as const)(
    "links only, in %s: just Terms · Privacy, the same links",
    async (locale) => {
      await openScreen((deps) => <LegalLine api={deps.api} linksOnly />, {
        insideTelebirr: false,
        copy: PAGE_MESSAGES.auth,
        locale,
      });
      const terms = await screen.findByRole("link", { name: COPY[locale].terms });
      const privacy = screen.getByRole("link", { name: COPY[locale].privacy });
      // `/config`'s links once it answers (the bundled copy's same-origin ones show until then; review Q1).
      await waitFor(() =>
        expect(terms).toHaveAttribute("href", `https://drop.test/legal/terms?lang=${locale}`),
      );
      expect(privacy).toHaveAttribute("href", `https://drop.test/legal/privacy?lang=${locale}`);
      expect(terms).toHaveAttribute("target", "_blank");
      const line = terms.closest("p")!;
      expect(line.textContent).not.toContain(COPY[locale].legal);
      expect(line.textContent?.replace(/\s+/g, " ").trim()).toBe(
        `${COPY[locale].terms} · ${COPY[locale].privacy}`,
      );
    },
  );
});

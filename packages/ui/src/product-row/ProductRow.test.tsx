import { useT } from "@drop/i18n";
import { describe, expect } from "vitest";
import { itRendersEachState } from "../test/states";
import { ProductRow } from "./ProductRow";

/** A stand-in photo, inline so the checks need no network. */
const photo = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><rect width="56" height="56" fill="#E6E9F1"/><rect x="19" y="9" width="18" height="38" rx="3" fill="#2C2B57"/></svg>`,
)}`;

/** The live room's product row (F06a). */
function Live() {
  const t = useT("live");
  return <ProductRow imageUrl={photo} name="Galaxy A17" sub={t("prodSub")} />;
}

describe("ProductRow's states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "Live",
      render: () => <Live />,
      check: (page) => {
        expect(page.querySelector("img")?.getAttribute("referrerpolicy")).toBe("no-referrer");
        expect(page.textContent).toContain("Galaxy A17");
      },
    },
  ]);
});

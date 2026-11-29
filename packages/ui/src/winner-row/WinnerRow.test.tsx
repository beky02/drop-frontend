import { useT } from "@drop/i18n";
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { WinnerRow } from "./WinnerRow";

describe("WinnerRow", () => {
  it("is a list item with the handle and the product, the photo decorative and without a referrer", () => {
    renderIntl(
      <ul>
        <WinnerRow
          handle="Selam_42"
          productName="Galaxy A17"
          imageUrl="https://cdn.drop.test/a.svg"
        />
      </ul>,
    );
    const row = screen.getByRole("listitem");
    expect(within(row).getByText("Selam_42")).toBeInTheDocument();
    expect(within(row).getByText("Galaxy A17")).toBeInTheDocument();
    const img = row.querySelector("img");
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(img).toHaveAttribute("loading", "lazy");
  });

  it("only an https (or inline data) photo loads", () => {
    for (const bad of ["http://cdn.drop.test/a.jpg", "javascript:alert(1)", ""]) {
      const { unmount } = renderIntl(
        <ul>
          <WinnerRow handle="Abel_77" productName='LG 55" TV' imageUrl={bad} />
        </ul>,
      );
      expect(document.querySelector("img")).toBeNull();
      expect(screen.getByText("Abel_77")).toBeInTheDocument();
      unmount();
    }
  });
});

/** Stand-in photos, inline so the checks need no network. */
const photo = (fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#E6E9F1"/><rect x="16" y="8" width="16" height="32" rx="3" fill="${fill}"/></svg>`,
  )}`;

/** Home's recent winners (PRD S1): handles and products from the Results tab. */
function Recent() {
  const t = useT("home");
  return (
    <section className="rounded-card bg-white px-4 py-2">
      <h2 className="pt-2 text-title text-indigo">{t("winnersTitle")}</h2>
      <ul>
        <WinnerRow handle="Selam_42" productName="Galaxy A17" imageUrl={photo("#2C2B57")} />
        <WinnerRow handle="Abel_77" productName='LG 55" TV' imageUrl={photo("#1B1A3A")} />
      </ul>
    </section>
  );
}

describe("WinnerRow's states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "Recent",
      render: () => <Recent />,
      check: (page) =>
        expect([...page.querySelectorAll("li")].map((li) => li.textContent)).toEqual([
          "Selam_42Galaxy A17",
          'Abel_77LG 55" TV',
        ]),
    },
  ]);
});

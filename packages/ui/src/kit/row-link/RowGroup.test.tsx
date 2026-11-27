import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../../test/render";
import { RowGroup } from "./RowGroup";
import { RowLink } from "./RowLink";

describe("RowGroup", () => {
  it("a titled white card whose rows are one list, with dividers", () => {
    renderIntl(
      <RowGroup title="Play">
        <RowLink title="My drops" href="/me/drops/" />
        <RowLink title="Notifications" href="/notifications/" />
        {false}
        {null}
      </RowGroup>,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Play" })).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Play" });
    expect(list).toHaveClass("bg-white", "rounded-v2-card", "divide-y", "divide-line-soft");
    // An empty child is no row.
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByRole("link", { name: "My drops" })).toBeInTheDocument();
    expect(within(items[1]!).getByRole("link", { name: "Notifications" })).toBeInTheDocument();
  });

  it("without a title: no heading, an unnamed list", () => {
    renderIntl(
      <RowGroup>
        <RowLink title="Wallet" href="/me/wallet/" />
      </RowGroup>,
    );
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByRole("list")).not.toHaveAttribute("aria-labelledby");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("in Amharic", () => {
    renderIntl(
      <RowGroup title="ጨዋታ">
        <RowLink title="የኔ ጨረታዎች" href="/me/drops/" />
      </RowGroup>,
      "am",
    );
    expect(screen.getByRole("heading", { name: "ጨዋታ" })).toHaveClass("text-caption");
    expect(screen.getByRole("list", { name: "ጨዋታ" })).toBeInTheDocument();
  });
});

import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { ProductPhoto } from "./ProductPhoto";

describe("ProductPhoto", () => {
  it("loads an https photo at once, decorative and without a referrer, with the tag when asked", () => {
    renderIntl(<ProductPhoto imageUrl="https://cdn.drop.test/tv.webp" tag />);
    const img = document.querySelector("img");
    expect(img).toHaveAttribute("src", "https://cdn.drop.test/tv.webp");
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(img).toHaveAttribute("loading", "eager");
    expect(screen.getByText("Winner takes it home")).toBeInTheDocument();
  });

  it("no tag unless asked; only an https (or inline data) photo loads", () => {
    for (const bad of [
      "http://cdn.drop.test/tv.jpg",
      "javascript:alert(1)",
      "//evil.test/x.png",
      "",
    ]) {
      const { unmount } = renderIntl(<ProductPhoto imageUrl={bad} />);
      expect(document.querySelector("img")).toBeNull();
      expect(screen.queryByText("Winner takes it home")).toBeNull();
      unmount();
    }
  });
});

/** A stand-in photo, inline so the test needs no network. */
const PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#E6E9F1"/><rect x="80" y="70" width="240" height="140" rx="8" fill="#1B1A3A"/></svg>',
)}`;

describe("ProductPhoto's states (were stories, F38)", () => {
  itRendersEachState([
    {
      // A3's image well with the yellow tag.
      name: "WithTag",
      render: () => <ProductPhoto imageUrl={PHOTO} tag />,
      check: (page) => expect(page.querySelector("img")).not.toBeNull(),
    },
  ]);
});

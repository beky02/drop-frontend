import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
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

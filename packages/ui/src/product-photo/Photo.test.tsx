import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Photo } from "./Photo";
import { ProductPhoto } from "./ProductPhoto";

describe("Photo (the staging walk-through, 3 Dec 2026)", () => {
  it("draws the photo, decorative, with the attributes it was given", () => {
    render(<Photo src="https://cdn.drop.test/a17.webp" className="size-full" loading="eager" />);
    const img = document.querySelector("img");
    expect(img).toHaveAttribute("src", "https://cdn.drop.test/a17.webp");
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveClass("size-full");
    expect(img).toHaveAttribute("loading", "eager");
  });

  it("steps aside when the photo can't load: no broken-image icon, the box behind it shows", () => {
    render(<Photo src="https://blocked.example/a17.png" />);
    fireEvent.error(document.querySelector("img")!);
    expect(document.querySelector("img")).toBeNull();
  });

  it("a new photo tries again", () => {
    const { rerender } = render(<Photo src="https://blocked.example/a17.png" />);
    fireEvent.error(document.querySelector("img")!);
    rerender(<Photo src="https://cdn.drop.test/a17.webp" />);
    expect(document.querySelector("img")).toHaveAttribute("src", "https://cdn.drop.test/a17.webp");
  });

  it("ProductPhoto's well stays, empty, when its photo fails", () => {
    render(<ProductPhoto imageUrl="https://blocked.example/tv.webp" />);
    fireEvent.error(document.querySelector("img")!);
    expect(document.querySelector("img")).toBeNull();
    expect(document.querySelector(".bg-stage")).not.toBeNull();
  });
});

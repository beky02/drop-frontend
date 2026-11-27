import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../../test/render";
import { SearchField } from "./SearchField";

function Controlled({
  initial = "",
  onChange,
}: {
  initial?: string;
  onChange?: (v: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <SearchField
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
      placeholder="Search a nickname or prize"
      label="Search winners"
    />
  );
}

describe("SearchField", () => {
  it("a search box named by its label, with the placeholder in muted-strong and a leading icon", () => {
    renderIntl(<Controlled />);
    const input = screen.getByRole("searchbox", { name: "Search winners" });
    expect(input).toHaveAttribute("placeholder", "Search a nickname or prize");
    expect(input).toHaveClass("placeholder:text-muted-strong");
    const field = input.parentElement!;
    expect(field).toHaveClass(
      "h-tap-min",
      "inset-shadow-ring-field",
      "has-[input:focus]:inset-shadow-ring-focus",
    );
    const icon = field.querySelector("svg")!;
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon).toHaveClass("text-muted-strong");
  });

  it("typing calls onChange with the text", async () => {
    const onChange = vi.fn();
    renderIntl(<Controlled onChange={onChange} />);
    await userEvent.type(screen.getByRole("searchbox"), "Hana");
    expect(onChange).toHaveBeenLastCalledWith("Hana");
    expect(screen.getByRole("searchbox")).toHaveValue("Hana");
  });

  it("no clear button while empty; one once there is text, which clears and keeps focus in the field", async () => {
    const onChange = vi.fn();
    renderIntl(<Controlled onChange={onChange} />);
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
    await userEvent.type(screen.getByRole("searchbox"), "Ha");
    const clear = screen.getByRole("button", { name: "Clear" });
    expect(clear).toHaveClass("size-tap-min", "focus-ring");
    await userEvent.click(clear);
    expect(onChange).toHaveBeenLastCalledWith("");
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByRole("searchbox")).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });

  it("in Amharic: the clear button's name", () => {
    renderIntl(
      <SearchField value="ሐና" onChange={() => {}} placeholder="ቅጽል ስም ይፈልጉ" label="አሸናፊዎችን ይፈልጉ" />,
      "am",
    );
    expect(screen.getByRole("searchbox", { name: "አሸናፊዎችን ይፈልጉ" })).toHaveAttribute(
      "placeholder",
      "ቅጽል ስም ይፈልጉ",
    );
    expect(screen.getByRole("button", { name: "አጥፋ" })).toBeInTheDocument();
  });
});

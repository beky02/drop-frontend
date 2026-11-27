import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../../test/render";
import { TextField } from "./TextField";

describe("TextField", () => {
  it("the label names the input; 56 px with the 3:1 field border and the indigo ring while typing", () => {
    renderIntl(<TextField label="Nickname" value="" onChange={() => {}} />);
    const input = screen.getByRole("textbox", { name: "Nickname" });
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(input.parentElement).toHaveClass(
      "h-field-h",
      "inset-shadow-ring-field",
      "has-[input:focus]:inset-shadow-ring-focus",
    );
  });

  it("typing calls onChange with the value", async () => {
    const onChange = vi.fn();
    function Controlled() {
      const [value, setValue] = useState("");
      return (
        <TextField
          label="Nickname"
          value={value}
          onChange={(next) => {
            setValue(next);
            onChange(next);
          }}
        />
      );
    }
    renderIntl(<Controlled />);
    await userEvent.type(screen.getByRole("textbox"), "Selam_42");
    expect(onChange).toHaveBeenLastCalledWith("Selam_42");
  });

  it("the help line describes the input", () => {
    renderIntl(
      <TextField label="Nickname" value="" onChange={() => {}} help="3–20 letters or numbers" />,
    );
    const input = screen.getByRole("textbox", { name: "Nickname" });
    expect(input).toHaveAccessibleDescription("3–20 letters or numbers");
    expect(screen.getByText("3–20 letters or numbers")).toHaveClass("text-text-3");
  });

  it("an error: aria-invalid, the red ring, and its line in place of the help, describing the input", () => {
    renderIntl(
      <TextField
        label="Nickname"
        value="Selam_42"
        onChange={() => {}}
        help="3–20 letters or numbers"
        error="That nickname is taken"
      />,
    );
    const input = screen.getByRole("textbox", { name: "Nickname" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("That nickname is taken");
    expect(screen.getByText("That nickname is taken")).toHaveClass("text-red-text");
    expect(screen.queryByText("3–20 letters or numbers")).toBeNull();
    const field = input.parentElement!;
    expect(field).toHaveClass("inset-shadow-ring-error");
    expect(field).not.toHaveClass("inset-shadow-ring-field");
    // The ring stays red while typing, so focus shows as an outline.
    expect(field).toHaveClass("has-[input:focus]:outline-indigo");
  });

  it("a trailing control inside the field", async () => {
    const onSuggest = vi.fn();
    renderIntl(
      <TextField
        label="Nickname"
        value=""
        onChange={() => {}}
        trailing={
          <button type="button" onClick={onSuggest}>
            Suggest
          </button>
        }
      />,
    );
    const input = screen.getByRole("textbox", { name: "Nickname" });
    const suggest = screen.getByRole("button", { name: "Suggest" });
    expect(input.parentElement).toContainElement(suggest);
    await userEvent.click(suggest);
    expect(onSuggest).toHaveBeenCalledOnce();
  });

  it("its own id, or the one given; the input's attributes pass through", () => {
    renderIntl(
      <TextField
        id="full-name"
        label="Full name"
        value=""
        onChange={() => {}}
        autoComplete="name"
        inputMode="text"
        maxLength={60}
      />,
    );
    const input = screen.getByRole("textbox", { name: "Full name" });
    expect(input).toHaveAttribute("id", "full-name");
    expect(input).toHaveAttribute("autocomplete", "name");
    expect(input).toHaveAttribute("inputmode", "text");
    expect(input).toHaveAttribute("maxlength", "60");
  });

  it("in Amharic", () => {
    renderIntl(<TextField label="ቅጽል ስም" value="" onChange={() => {}} error="ይህ ስም ተይዟል" />, "am");
    const input = screen.getByRole("textbox", { name: "ቅጽል ስም" });
    expect(input).toHaveAccessibleDescription("ይህ ስም ተይዟል");
    // Amharic at 13 px at least.
    expect(screen.getByText("ቅጽል ስም")).toHaveClass("text-caption");
    expect(screen.getByText("ይህ ስም ተይዟል")).toHaveClass("text-caption");
  });
});

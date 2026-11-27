import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../../test/render";
import { PhoneField } from "./PhoneField";

function Controlled({
  initial = "",
  onChange,
}: {
  initial?: string;
  onChange?: (v: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <PhoneField
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
      label="Phone number"
      placeholder="9•• ••• •••"
    />
  );
}

describe("PhoneField", () => {
  it("a fixed +251 cell before a numeric field, 60 px, with the 3:1 border and the indigo ring while typing", () => {
    renderIntl(<Controlled />);
    const input = screen.getByRole("textbox", { name: "Phone number" });
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveAttribute("autocomplete", "tel-national");
    expect(input).toHaveAttribute("placeholder", "9•• ••• •••");
    expect(input).not.toHaveAttribute("aria-invalid");
    const prefix = screen.getByText("+251");
    expect(prefix.tagName).toBe("SPAN");
    expect(prefix).toHaveAttribute("lang", "en");
    expect(prefix).toHaveAttribute("translate", "no");
    // The country code is read with the field.
    expect(input).toHaveAccessibleDescription("+251");
    const field = input.parentElement!;
    expect(field).toContainElement(prefix);
    expect(field).toHaveClass(
      "h-phone-field-h",
      "bg-white",
      "inset-shadow-ring-field",
      "has-[input:focus]:inset-shadow-ring-focus",
    );
  });

  it("typing calls onChange with the digits typed", async () => {
    const onChange = vi.fn();
    renderIntl(<Controlled onChange={onChange} />);
    await userEvent.type(screen.getByRole("textbox"), "912345678");
    expect(onChange).toHaveBeenLastCalledWith("912345678");
  });

  it("a clear × once there is text, which clears and keeps focus in the field", async () => {
    const onChange = vi.fn();
    renderIntl(<Controlled initial="91234" onChange={onChange} />);
    const clear = screen.getByRole("button", { name: "Clear" });
    expect(clear).toHaveClass("size-tap-min", "focus-ring");
    await userEvent.click(clear);
    expect(onChange).toHaveBeenLastCalledWith("");
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(screen.getByRole("textbox")).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });

  it("no clear × while empty", () => {
    renderIntl(<Controlled />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("an error: the red ring on a red tint, aria-invalid, and its line in place of the help", () => {
    renderIntl(
      <PhoneField
        value="91"
        onChange={() => {}}
        label="Phone number"
        help="We'll text you a code"
        error="Enter the 9 digits after +251"
      />,
    );
    const input = screen.getByRole("textbox", { name: "Phone number" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("+251 Enter the 9 digits after +251");
    expect(screen.getByText("Enter the 9 digits after +251")).toHaveClass("text-red-text");
    expect(screen.queryByText("We'll text you a code")).toBeNull();
    const field = input.parentElement!;
    expect(field).toHaveClass("inset-shadow-ring-error", "bg-red-tint");
    expect(field).not.toHaveClass("bg-white");
  });

  it("the help line describes the field", () => {
    renderIntl(
      <PhoneField value="" onChange={() => {}} label="Phone number" help="We'll text you a code" />,
    );
    expect(screen.getByRole("textbox")).toHaveAccessibleDescription("+251 We'll text you a code");
  });

  it("in Amharic", () => {
    renderIntl(
      <PhoneField value="9" onChange={() => {}} label="ስልክ ቁጥር" error="9 አሃዞችን ያስገቡ" />,
      "am",
    );
    expect(screen.getByRole("textbox", { name: "ስልክ ቁጥር" })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByRole("button", { name: "አጥፋ" })).toBeInTheDocument();
    expect(screen.getByText("9 አሃዞችን ያስገቡ")).toHaveClass("text-caption");
    expect(screen.getByText("+251")).toHaveAttribute("lang", "en");
  });
});

// F33 AC 3: the code field — paste, the last digit, WebOTP and leaving.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OtpInput } from "./otp-input";

function Field({ onComplete }: { onComplete: (code: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <OtpInput
      length={6}
      value={value}
      onChange={setValue}
      onComplete={onComplete}
      label="6-digit code"
    />
  );
}

const input = () => screen.getByRole("textbox", { name: "6-digit code" });
const boxes = () =>
  [...screen.getByRole("group", { name: "6-digit code" }).querySelectorAll("span")].map(
    (box) => box.textContent,
  );

afterEach(() => {
  vi.unstubAllGlobals();
  delete (window as { OTPCredential?: unknown }).OTPCredential;
});

describe("OtpInput (F33 AC 3)", () => {
  it("a paste fills every box (spaces and dashes dropped) and hands the code over once", () => {
    const onComplete = vi.fn();
    render(<Field onComplete={onComplete} />);
    fireEvent.change(input(), { target: { value: "123 - 456" } });
    expect(boxes()).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith("123456");
  });

  it("typed digit by digit: the last one submits, once; letters never land", () => {
    const onComplete = vi.fn();
    render(<Field onComplete={onComplete} />);
    for (const value of ["1", "12", "12a", "123", "1234", "12345"]) {
      fireEvent.change(input(), { target: { value } });
    }
    expect(onComplete).not.toHaveBeenCalled();
    expect(input()).toHaveValue("12345");
    fireEvent.change(input(), { target: { value: "123456" } });
    fireEvent.change(input(), { target: { value: "1234567" } }); // a seventh key changes nothing
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("WebOTP's code fills and submits; leaving the screen aborts the wait", async () => {
    let signal: AbortSignal | undefined;
    let answer!: (credential: unknown) => void;
    (window as { OTPCredential?: unknown }).OTPCredential = class {};
    vi.stubGlobal("navigator", {
      ...navigator,
      credentials: {
        get: vi.fn((options: { signal: AbortSignal }) => {
          signal = options.signal;
          return new Promise((resolve) => (answer = resolve));
        }),
      },
    });
    const onComplete = vi.fn();
    const view = render(<Field onComplete={onComplete} />);
    expect(signal?.aborted).toBe(false);
    await act(async () => answer({ code: "654321" }));
    expect(boxes()).toEqual(["6", "5", "4", "3", "2", "1"]);
    expect(onComplete).toHaveBeenCalledWith("654321");
    view.unmount();
    expect(signal?.aborted).toBe(true);
  });
});

import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
import { LedgerRow } from "./LedgerRow";

const MINUS = "−";

describe("LedgerRow", () => {
  it("a debit reads −ETB 8 and a credit +ETB 100, from signed santim", () => {
    renderIntl(
      <ul>
        <LedgerRow label="Bid #4 · Galaxy A17" amountSantim={-800} />
        <LedgerRow label="Top-up · telebirr" amountSantim={10000} />
      </ul>,
    );
    const [debit, credit] = screen.getAllByRole("listitem");
    expect(debit).toHaveTextContent(`Bid #4 · Galaxy A17${MINUS}ETB 8`);
    expect(credit).toHaveTextContent("Top-up · telebirr+ETB 100");
    expect(screen.getByText("+ETB 100")).toHaveClass("text-leading");
    expect(screen.getByText(`${MINUS}ETB 8`)).not.toHaveClass("text-leading");
  });

  it("cents and grouping come from formatEtb; zero has no sign", () => {
    renderIntl(
      <ul>
        <LedgerRow label="Return to telebirr" amountSantim={-125050} />
        <LedgerRow label="Adjustment" amountSantim={0} />
        <LedgerRow label="Refund" amountSantim={1} />
      </ul>,
    );
    expect(screen.getByText(`${MINUS}ETB 1,250.50`)).toBeInTheDocument();
    expect(screen.getByText("ETB 0")).toBeInTheDocument();
    expect(screen.getByText("+ETB 0.01")).toBeInTheDocument();
  });

  it("shows the API's label and the caller's time as given, in Amharic too", () => {
    renderIntl(
      <ul>
        <LedgerRow label="ቢድ #4 · Galaxy A17" amountSantim={10000} meta="8:41 PM" />
      </ul>,
      "am",
    );
    expect(screen.getByText("ቢድ #4 · Galaxy A17")).toBeInTheDocument();
    expect(screen.getByText("8:41 PM")).toBeInTheDocument();
    expect(screen.getByText("+ETB 100")).toBeInTheDocument();
  });
});

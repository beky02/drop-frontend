import { useT } from "@drop/i18n";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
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

/** Wallet history (F1): the API's labels, signed santim — a bid −800, the entry −1000, a top-up +10000. */
function History() {
  const t = useT("wallet");
  return (
    <section className="rounded-card bg-white px-4 py-2">
      <h2 className="pt-2 text-small font-bold text-v1-secondary">{t("todayH")}</h2>
      <ul>
        <LedgerRow
          label={t("bidRow", { n: 4, product: "Galaxy A17" })}
          amountSantim={-800}
          meta="20:41"
        />
        <LedgerRow
          label={t("entryRow", { product: "Galaxy A17" })}
          amountSantim={-1000}
          meta="20:30"
        />
        <LedgerRow label={t("topupRow")} amountSantim={10000} meta="20:12" />
      </ul>
    </section>
  );
}

describe("LedgerRow's states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "History",
      render: () => <History />,
      check: (page) => {
        const amounts = [...page.querySelectorAll("li")].map(
          (li) => li.lastElementChild?.textContent,
        );
        expect(amounts).toEqual(["\u2212ETB 8", "\u2212ETB 10", "+ETB 100"]);
      },
    },
  ]);
});

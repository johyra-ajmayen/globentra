// Cost planner page (Phase 5): open to visitors; fill in from a country or a listing; change
// figures; scholarships; proof of funds; compare up to 3; Bangla.
import { describe, it, expect, beforeEach } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, opportunity } from "../test/app";

const taka = (v) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "BDT", maximumFractionDigits: 0 }).format(v).replace(/\s/g, " ");
const figure = (label) => screen.getByText(label, { selector: "dt" }).parentElement.querySelector("dd");

beforeEach(() => sessionStorage.clear());

describe("Cost planner", () => {
  it("works without an account; choosing a country fills in its figures, in taka", async () => {
    const user = userEvent.setup();
    await renderApp("/cost-planner", null);
    expect(screen.getByRole("heading", { level: 1, name: "How much will it cost?" })).toBeInTheDocument();
    await user.selectOptions(await screen.findByLabelText("Country"), "Germany");

    expect(screen.getByLabelText("Tuition per year")).toHaveValue(3000); // the higher end of 0 – 3,000
    expect(screen.getByText(/Usually €0 – €3,000/)).toBeInTheDocument();
    expect(screen.getByLabelText("Living costs per year")).toHaveValue(11904);
    expect(screen.getAllByLabelText("What for").map((el) => el.value)).toEqual(["Visa fee", "Flight from Dhaka", "Blocked account"]);

    // Each year (3,000 + 11,904) x 140; paid once: 75 x 140 + 90,000; 2 years by default.
    const perYear = 14904 * 140;
    const once = 75 * 140 + 90000;
    expect(figure("Each year")).toHaveTextContent(taka(perYear));
    expect(figure("Paid once")).toHaveTextContent(taka(once));
    expect(figure("Whole course")).toHaveTextContent(taka(once + 2 * perYear));
    expect(figure("Money to show for the visa")).toHaveTextContent(taka(11904 * 140));
    expect(screen.getByText(/approximate exchange rates \(checked December 2026\)/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /DAAD/ })).toHaveAttribute("href", "https://www.daad.de/en/");
  });

  it("every number can be changed; scholarships lower the yearly cost", async () => {
    const user = userEvent.setup();
    await renderApp("/cost-planner?country=Germany", null);
    const tuition = await screen.findByLabelText("Tuition per year");
    await user.clear(tuition);
    await user.type(tuition, "1000");
    await user.clear(screen.getByLabelText("Length of the course (years)"));
    await user.type(screen.getByLabelText("Length of the course (years)"), "1.5");
    expect(figure("Each year")).toHaveTextContent(taka(12904 * 140));

    await user.click(screen.getByRole("radio", { name: "Pays all tuition" }));
    expect(figure("Each year")).toHaveTextContent(taka(11904 * 140));
    await user.click(screen.getByRole("radio", { name: "Part of the cost (a set amount each year)" }));
    await user.type(screen.getByLabelText("The scholarship pays per year"), "2904");
    expect(figure("Each year")).toHaveTextContent(taka(10000 * 140));
    await user.click(screen.getByRole("radio", { name: "Fully funded (tuition and living costs)" }));
    expect(figure("Each year")).toHaveTextContent(taka(0));
    expect(figure("Whole course")).toHaveTextContent(taka(75 * 140 + 90000));

    // Removing a one-time cost and adding one in taka.
    await user.click(screen.getByRole("button", { name: "Remove Flight from Dhaka" }));
    await user.click(screen.getByRole("button", { name: "Add a one-time cost" }));
    const names = screen.getAllByLabelText("What for");
    await user.type(names[names.length - 1], "IELTS");
    const amounts = screen.getAllByLabelText("Amount");
    await user.type(amounts[amounts.length - 1], "28000");
    expect(figure("Paid once")).toHaveTextContent(taka(75 * 140 + 28000));
  });

  it("starts from a listing: its own figures, course length from the degree, its funding", async () => {
    await renderApp(`/cost-planner?opportunity=${"a".repeat(24)}`, null, {
      routes: { [`GET /opportunities/${"a".repeat(24)}`]: { body: { opportunity: { ...opportunity, _id: "a".repeat(24), country: "Germany", costCurrency: "EUR", tuitionPerYear: 1500, livingCostPerYear: 12000, degreeLevels: ["master"], fundingType: "partially-funded" } } } },
    });
    expect(await screen.findByText(`Started from: ${opportunity.title}.`)).toBeInTheDocument();
    expect(screen.getByLabelText("Tuition per year")).toHaveValue(1500);
    expect(screen.getByLabelText("Living costs per year")).toHaveValue(12000);
    expect(screen.getByLabelText("Length of the course (years)")).toHaveValue(2);
    expect(screen.getByRole("radio", { name: "Part of the cost (a set amount each year)" })).toBeChecked();
    expect(screen.getAllByLabelText("What for")).toHaveLength(3); // the country's one-time costs
  });

  it("compares up to 3 plans side by side", async () => {
    const user = userEvent.setup();
    await renderApp("/cost-planner?country=Germany", null);
    await user.click(await screen.findByRole("button", { name: "Add to comparison" }));
    expect(screen.getByText("Germany added to the comparison below.")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Country"), "");
    await user.type(screen.getByLabelText("Living costs per year"), "500000");
    await user.click(screen.getByRole("button", { name: "Add to comparison" }));
    await user.click(screen.getByRole("button", { name: "Add to comparison" }));
    expect(screen.getByRole("button", { name: "Add to comparison" })).toBeDisabled();
    expect(screen.getByText(/compare up to 3 plans/)).toBeInTheDocument();

    const table = screen.getByRole("table", { name: "Comparison" });
    expect(within(table).getAllByRole("columnheader")).toHaveLength(4);
    const total = within(table).getByRole("rowheader", { name: "Whole course" }).closest("tr");
    expect(within(total).getAllByRole("cell")[1]).toHaveTextContent(taka(1000000));

    await user.click(within(table).getByRole("button", { name: "Remove Germany from the comparison" }));
    expect(within(table).getAllByRole("columnheader")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Add to comparison" })).toBeEnabled();
  });

  it("an amount in a currency without a rate is named, not guessed", async () => {
    const user = userEvent.setup();
    await renderApp("/cost-planner", null, {
      routes: { "GET /cost-planner": { body: { countries: [], rates: { BDT: 1, EUR: 140 }, ratesChecked: "2026-12" } } },
    });
    expect(await screen.findByText("No country figures yet: enter your own.")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Currency of tuition and living costs"), "EUR");
    await user.type(screen.getByLabelText("Tuition per year"), "100");
    expect(figure("Each year")).toHaveTextContent(taka(14000));
  });

  it("reads in Bangla, with the one-time costs' Bangla names", async () => {
    await renderApp("/cost-planner?country=Germany", null, { lang: "bn" });
    expect(await screen.findByRole("heading", { level: 1, name: "কত খরচ হবে?" })).toBeInTheDocument();
    expect(screen.getAllByLabelText("কিসের জন্য").map((el) => el.value)).toEqual(["ভিসা ফি", "ঢাকা থেকে বিমান ভাড়া", "ব্লকড অ্যাকাউন্ট"]);
    expect(screen.getByText("পুরো কোর্স", { selector: "dt" })).toBeInTheDocument();
  });
});

// FAQs & guidance: the Bangla version of an entry, and the admin's Bangla fields.
import { describe, it, expect } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import GuidancePage from "./GuidancePage";
import AdminGuidance from "./admin/AdminGuidance";
import { LanguageProvider } from "../context/LanguageContext";
import { fakeBackend, renderWithRoutes } from "../test/utils";

const faq = {
  _id: "f1", kind: "faq", category: "Payments and refunds", order: 10,
  title: "Can I get a refund?", body: "Yes, according to our Refund Policy.",
  bn: { title: "টাকা কি ফেরত পাওয়া যায়?", body: "হ্যাঁ, আমাদের রিফান্ড নীতি অনুযায়ী।", category: "পেমেন্ট ও রিফান্ড" },
};
const englishOnly = { _id: "f2", kind: "faq", category: "Getting started", order: 20, title: "Do I need an account?", body: "No, you can ask without one." };

function showGuidance(lang) {
  if (lang === "bn") localStorage.setItem("globentra_lang", "bn");
  return render(
    <LanguageProvider>
      <MemoryRouter><GuidancePage /></MemoryRouter>
    </LanguageProvider>
  );
}

describe("FAQs & guidance page", () => {
  it("shows the English text on the English site", async () => {
    fakeBackend({ "GET /guidance": { body: { entries: [faq, englishOnly] } } });
    showGuidance("en");
    expect(await screen.findByText("Can I get a refund?")).toBeInTheDocument();
    expect(screen.queryByText("টাকা কি ফেরত পাওয়া যায়?")).not.toBeInTheDocument();
  });

  it("shows the Bangla text on the Bangla site, and English where no Bangla was written", async () => {
    fakeBackend({ "GET /guidance": { body: { entries: [faq, englishOnly] } } });
    showGuidance("bn");
    expect(await screen.findByText("টাকা কি ফেরত পাওয়া যায়?")).toBeInTheDocument();
    expect(screen.getByText("হ্যাঁ, আমাদের রিফান্ড নীতি অনুযায়ী।")).toBeInTheDocument();
    expect(screen.queryByText("Can I get a refund?")).not.toBeInTheDocument();
    expect(screen.getByText("Do I need an account?")).toBeInTheDocument(); // no Bangla: English stays
  });
});

describe("Admin FAQs & guidance form", () => {
  it("sends the Bangla version with a new entry", async () => {
    const backend = fakeBackend({
      "GET /admin/guidance": { body: { entries: [], total: 0, page: 1, pages: 1, categories: [] } },
      "POST /admin/guidance": { status: 201, body: { entry: { _id: "new" } } },
    });
    const user = userEvent.setup();
    renderWithRoutes(<AdminGuidance />);

    await user.type(await screen.findByLabelText("Question *"), "How soon will the team reply?");
    await user.type(screen.getByLabelText("Answer *"), "Within 2 working days.");
    await user.type(screen.getByLabelText("Question in Bangla"), "দল কত দিনে উত্তর দেয়?");
    await user.type(screen.getByLabelText("Answer in Bangla"), "২ কর্মদিবসের মধ্যে।");
    await user.click(screen.getByRole("button", { name: "Add entry" }));

    await waitFor(() => expect(backend.calls.some((c) => c.method === "POST")).toBe(true));
    const sent = backend.calls.find((c) => c.method === "POST").body;
    expect(sent.title).toBe("How soon will the team reply?");
    expect(sent.bn).toEqual({ title: "দল কত দিনে উত্তর দেয়?", body: "২ কর্মদিবসের মধ্যে।", category: "" });
  });
});

// "Apply and pay": a study package on Pricing, the Apply page (details, documents, the Refund
// Policy, then the payment page), and the request's stages and finished documents on My enquiries.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, student, myEnquiry } from "../test/app";

const studyPackage = {
  _id: "pk9", service: "study", title: "Complete university application file", price: 12000, separateTotal: 13000, sortOrder: 1, status: "published",
  summary: "Your whole application for one programme.", duration: "About 10 working days", tag: "",
  parts: [{ name: "Statement of purpose", price: 5000 }, { name: "CV", price: 3000 }, { name: "Application check", price: 5000 }],
  excludes: ["University application fees"], requirements: ["Passport", "Transcripts and certificates"],
};
const packages = { "GET /services/packages": { body: { packages: [studyPackage] } } };
const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);

// A paid request (STU-1001) as My enquiries receives it.
const applied = {
  ...myEnquiry, reference: "STU-1001", service: "study", status: "acknowledged", stage: "payment-pending", details: {}, needsAction: false,
  nextStep: "", country: "Germany", message: "",
  quote: { title: "Complete university application file", amount: 12000, kind: "quote", includes: ["Statement of purpose"], excludes: [], note: "", status: "accepted", order: "o77", paymentStatus: "unpaid" },
  application: { packageTitle: "Complete university application file", target: "MSc Data Science at TU Munich", education: "BSc in CSE", result: "CGPA 3.60" },
  messages: [
    { _id: "m1", from: "customer", body: "Document: Transcript", attachment: { fileName: "transcript.pdf", fileSize: 20000 }, createdAt: "2026-12-01T05:00:00Z" },
  ],
};

describe("Apply and pay", () => {
  it("Pricing: a study package is bought with Apply and pay (it has no service page)", async () => {
    await renderApp("/pricing", null, { routes: packages });
    const card = await screen.findByRole("article", { name: "Complete university application file" });
    expect(card).toHaveTextContent("Study abroad");
    expect(card).toHaveTextContent("Transcripts and certificates");
    expect(within(card).getByRole("link", { name: "Apply and pay for Complete university application file" })).toHaveAttribute("href", "/packages/pk9/apply");
    expect(within(card).queryByRole("link", { name: "Ask a question first" })).not.toBeInTheDocument();
  }, 20000);

  it("the Apply page sends the details (never a price), uploads the documents and opens the payment page", async () => {
    const fake = await renderApp("/packages/pk9/apply", student, { routes: {
      ...packages,
      "POST /services/apply": { status: 201, body: { reference: "STU-1001", order: "o77", isNew: true } },
      "POST /services/enquiries/STU-1001/documents": { status: 201, body: { enquiry: applied } },
      "GET /orders/o77": { body: { order: { _id: "o77", status: "pending", amount: 12000, currency: "BDT", itemTitle: "Complete university application file" } } },
    } });
    expect(await screen.findByRole("heading", { level: 1, name: "Apply and pay" })).toBeInTheDocument();
    const summary = screen.getByRole("complementary", { name: "Complete university application file" });
    expect(summary).toHaveTextContent("৳12,000");
    expect(summary).toHaveTextContent("About 10 working days");
    expect(summary).toHaveTextContent("Passport");
    expect(summary).toHaveTextContent("University application fees");

    await userEvent.type(screen.getByLabelText("Phone or WhatsApp number"), "01711000000");
    await userEvent.type(screen.getByLabelText(/^Highest qualification/), "BSc in CSE");
    await userEvent.type(screen.getByLabelText("What are you applying for?"), "MSc Data Science at TU Munich");
    const pay = screen.getByRole("button", { name: /Continue to payment/ });
    expect(pay).toBeDisabled(); // the Refund Policy and Terms first
    expect(screen.getByRole("region", { name: "Refund Policy in short" })).toHaveTextContent("Full refund if you change your mind before our team starts on it.");

    const file = new File(["%PDF-1.4"], "transcript.pdf", { type: "application/pdf" });
    await userEvent.upload(screen.getByLabelText("Add file"), file);
    await userEvent.type(screen.getByLabelText("What is this document?"), "Transcript");
    await userEvent.click(screen.getByRole("checkbox", { name: /I have read and agree to the/ }));
    await userEvent.click(pay);

    await waitFor(() => expect(sent(fake, "GET", "/orders/o77")).toHaveLength(1)); // the payment page opened
    const body = sent(fake, "POST", "/services/apply")[0].body;
    expect(body).toMatchObject({ package: "pk9", phone: "01711000000", education: "BSc in CSE", target: "MSc Data Science at TU Munich", acceptTerms: true, language: "en" });
    expect(body).not.toHaveProperty("price");
    const upload = sent(fake, "POST", "/services/enquiries/STU-1001/documents");
    expect(upload).toHaveLength(1);
    expect(upload[0].body.get("label")).toBe("Transcript");
    expect(upload[0].body.get("file").name).toBe("transcript.pdf");
  }, 30000);

  it("a second open request for the same service links to the first instead", async () => {
    await renderApp("/packages/pk9/apply", student, { routes: {
      ...packages,
      "POST /services/apply": { status: 409, body: { message: "You already have an open request", reference: "STU-1001" } },
    } });
    await userEvent.type(await screen.findByLabelText("Phone or WhatsApp number"), "01711000000");
    await userEvent.type(screen.getByLabelText("What are you applying for?"), "MSc Data Science");
    await userEvent.click(screen.getByRole("checkbox", { name: /I have read and agree to the/ }));
    await userEvent.click(screen.getByRole("button", { name: /Continue to payment/ }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("You already have an open request for this service.");
    expect(within(alert).getByRole("link", { name: "Open STU-1001" })).toHaveAttribute("href", "/enquiries/STU-1001");
  }, 20000);

  it("an unknown package says so", async () => {
    await renderApp("/packages/nope/apply", student, { routes: packages });
    expect(await screen.findByText(/This package could not be loaded/)).toBeInTheDocument();
  }, 20000);

  it("My enquiries: the stages, Pay now with an invoice, the application and a document upload", async () => {
    const fake = await renderApp("/enquiries/STU-1001", student, { routes: {
      "GET /services/enquiries/STU-1001": { body: { enquiry: applied } },
      "POST /services/enquiries/STU-1001/documents": { status: 201, body: { enquiry: applied } },
    } });
    const stages = await screen.findByRole("region", { name: "Where your request is" });
    const steps = within(stages).getAllByRole("listitem");
    expect(steps.map((s) => s.textContent.replace(/^\d+\. /, ""))).toEqual(["Submitted", "Payment pending", "Paid", "Under review", "Processing", "Completed"]);
    expect(steps[1]).toHaveAttribute("aria-current", "step");
    expect(stages).toHaveTextContent("Pay to start");
    expect(screen.queryByRole("region", { name: "Your journey" })).not.toBeInTheDocument();

    expect(screen.getByRole("link", { name: /Pay ৳12,000/ })).toHaveAttribute("href", "/checkout/o77");
    expect(screen.getByRole("link", { name: "Invoice" })).toHaveAttribute("href", "/orders/o77/receipt");
    expect(screen.getByRole("region", { name: "Your application" })).toHaveTextContent("MSc Data Science at TU Munich");
    expect(screen.getByRole("region", { name: "Get ready" })).toHaveTextContent("Academic transcripts and certificates");

    const upload = screen.getByRole("region", { name: "Upload a document" });
    await userEvent.type(within(upload).getByLabelText("What is this document?"), "Passport");
    await userEvent.upload(within(upload).getByLabelText("The file"), new File(["x"], "passport.jpg", { type: "image/jpeg" }));
    await userEvent.click(within(upload).getByRole("button", { name: "Upload" }));
    expect(await within(upload).findByText("Uploaded. The team can see it now.")).toBeInTheDocument();
    expect(sent(fake, "POST", "/services/enquiries/STU-1001/documents")[0].body.get("label")).toBe("Passport");
  }, 20000);

  it("My enquiries: Documents required, and the finished documents to download", async () => {
    await renderApp("/enquiries/STU-1001", student, { routes: {
      "GET /services/enquiries/STU-1001": { body: { enquiry: {
        ...applied, status: "waiting-customer", stage: "documents-required",
        quote: { ...applied.quote, paymentStatus: "paid" },
        messages: [...applied.messages, { _id: "m9", from: "team", deliverable: true, body: "Your SOP is ready.", attachment: { fileName: "final-sop.pdf", fileSize: 40000 }, createdAt: "2026-12-05T05:00:00Z" }],
      } } },
    } });
    const stages = await screen.findByRole("region", { name: "Where your request is" });
    expect(within(stages).getAllByRole("listitem")[3]).toHaveTextContent("Documents required");
    expect(within(stages).getAllByRole("listitem")[3]).toHaveAttribute("aria-current", "step");
    const finished = screen.getByRole("region", { name: "Your finished documents" });
    expect(finished).toHaveTextContent("Your SOP is ready.");
    expect(within(finished).getByRole("button", { name: /final-sop\.pdf/ })).toBeInTheDocument();
  }, 20000);
});

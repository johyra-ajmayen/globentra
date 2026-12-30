// My enquiries: the list with status and "your reply is needed", one enquiry with its progress,
// messages and reply, an estimate to accept or decline, cancelling, and Bangla.
import { describe, it, expect } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, student, myEnquiry } from "../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);
const answer = (changes) => ({ body: { enquiry: { ...myEnquiry, ...changes } } });

describe("My enquiries", () => {
  it("lists my enquiries with their status, and says when my reply is needed", async () => {
    await renderApp("/enquiries", student);
    expect(screen.getByRole("heading", { level: 1, name: "My enquiries" })).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Travel and tourism.*TRV-1002/ });
    expect(link).toHaveAttribute("href", "/enquiries/TRV-1002");
    expect(within(link).getByText("Waiting for your decision")).toBeInTheDocument();
    expect(within(link).getByText("Your reply is needed")).toBeInTheDocument();
    expect(link).toHaveTextContent("Next step: Please look at the estimate");
  }, 20000);

  it("shows an empty state that leads to the services, and the verification note", async () => {
    await renderApp("/enquiries", student, { routes: { "GET /services/enquiries": { body: { enquiries: [], waitingForVerification: 1 } } } });
    expect(screen.getByText("You haven't sent an enquiry yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Choose a service and ask for free help" })).toHaveAttribute("href", "/services");
    expect(screen.getByText(/will appear here once you verify your email/)).toBeInTheDocument();
  }, 20000);

  it("shows my journey step by step, labels the automatic message, and saves my checklist", async () => {
    const fake = await renderApp("/enquiries/TRV-1002", student, { routes: {
      "PATCH /services/enquiries/TRV-1002/checklist": { body: { checklistDone: [1, 2] } },
    } });
    const journey = screen.getByRole("region", { name: "Your journey" });
    const steps = within(journey).getAllByRole("listitem");
    expect(steps).toHaveLength(6);
    expect(steps[0]).toHaveTextContent("Request received");
    expect(steps[3]).toHaveTextContent("You decide");
    expect(steps[3]).toHaveAttribute("aria-current", "step");
    expect(journey).toHaveTextContent("not promises");

    expect(screen.getByText("GLOBENTRA (automatic message)", { exact: false })).toBeInTheDocument();

    const list = screen.getByRole("region", { name: "Get ready" });
    expect(within(list).getByRole("checkbox", { name: "Your travel dates, even roughly" })).toBeChecked();
    expect(list).toHaveTextContent("1 of 5 ready");
    await userEvent.click(within(list).getByRole("checkbox", { name: "Passports valid for at least 6 more months" }));
    expect(sent(fake, "PATCH", "/services/enquiries/TRV-1002/checklist")[0].body).toEqual({ item: 1, done: true });
    expect(await within(list).findByText("2 of 5 ready")).toBeInTheDocument();
  }, 20000);

  it("shows one enquiry: next step, estimate, messages, progress and what I said", async () => {
    await renderApp("/enquiries/TRV-1002", student);
    expect(screen.getByRole("heading", { level: 1, name: "TRV-1002" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Next step" })).toHaveTextContent("Please look at the estimate");
    const estimate = screen.getByRole("region", { name: "Estimate" });
    expect(estimate).toHaveTextContent("Bangkok family itinerary");
    expect(estimate).toHaveTextContent("৳8,000");
    expect(estimate).toHaveTextContent("Flights");
    expect(estimate).toHaveTextContent("Nothing is charged when you accept");
    expect(screen.getByText("Here is a 7-day plan with hotels near the river.")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Progress" })).toHaveTextContent("Received");
    const details = screen.getByRole("region", { name: "What you told us" });
    expect(details).toHaveTextContent("When do you want to travel?");
    expect(details).toHaveTextContent("20-27 December");
  }, 20000);

  it("replies to the team and accepts the estimate after confirming", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/enquiries/TRV-1002", student, {
      routes: {
        "POST /services/enquiries/TRV-1002/messages": answer({ messages: [...myEnquiry.messages, { _id: "em2", from: "customer", body: "Can we add one day in Pattaya?", createdAt: "2026-12-03T05:00:00Z" }] }),
        "POST /services/enquiries/TRV-1002/quote": answer({ status: "in-progress", needsAction: false, quote: { ...myEnquiry.quote, status: "accepted", order: "ord9", paymentStatus: "unpaid" } }),
      },
    });
    await user.type(screen.getByLabelText("Your reply"), "Can we add one day in Pattaya?");
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    expect(sent(fake, "POST", "/services/enquiries/TRV-1002/messages")[0].body).toEqual({ body: "Can we add one day in Pattaya?" });
    expect(await screen.findByText("Your reply was sent.")).toBeInTheDocument();
    expect(screen.getByText("Can we add one day in Pattaya?")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Accept" }));
    const dialog = await screen.findByRole("dialog", { name: "Accept this estimate?" });
    expect(dialog).toHaveTextContent("Bangkok family itinerary: ৳8,000");
    await user.click(within(dialog).getByRole("button", { name: "Accept" }));
    expect(sent(fake, "POST", "/services/enquiries/TRV-1002/quote")[0].body).toEqual({ decision: "accept", reason: "" });
    expect(await screen.findByText("You accepted this. The team is working on it.")).toBeInTheDocument();
    // The order for the accepted amount is ready to pay.
    expect(screen.getByRole("link", { name: "Pay ৳8,000" })).toHaveAttribute("href", "/checkout/ord9");
  }, 20000);

  it("shows when the accepted estimate is paid, or refunded", async () => {
    const paid = { ...myEnquiry, status: "in-progress", needsAction: false, quote: { ...myEnquiry.quote, status: "accepted", order: "ord9", paymentStatus: "paid" } };
    await renderApp("/enquiries/TRV-1002", student, { routes: { "GET /services/enquiries/TRV-1002": { body: { enquiry: paid } } } });
    expect(screen.getByText("Paid. Thank you!")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See the receipt" })).toHaveAttribute("href", "/orders");
    expect(screen.queryByRole("link", { name: /^Pay / })).not.toBeInTheDocument();
    cleanup();
    await renderApp("/enquiries/TRV-1002", student, { routes: { "GET /services/enquiries/TRV-1002": { body: { enquiry: { ...paid, quote: { ...paid.quote, paymentStatus: "refunded" } } } } } });
    expect(screen.getByText("This payment was refunded.")).toBeInTheDocument();
  }, 20000);

  it("cancelling a paid request warns that the money is not returned by itself, and points to the refund", async () => {
    const user = userEvent.setup();
    const paid = { ...myEnquiry, status: "in-progress", needsAction: false, quote: { ...myEnquiry.quote, status: "accepted", order: "ord9", paymentStatus: "paid" } };
    await renderApp("/enquiries/TRV-1002", student, {
      routes: {
        "GET /services/enquiries/TRV-1002": { body: { enquiry: paid } },
        "POST /services/enquiries/TRV-1002/cancel": { body: { enquiry: { ...paid, status: "cancelled" } } },
      },
    });
    expect(screen.queryByText(/The money is not returned by itself/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel this enquiry" }));
    const dialog = await screen.findByRole("dialog", { name: "Cancel this enquiry?" });
    expect(dialog).toHaveTextContent("You have already paid for this request");
    await user.click(within(dialog).getByRole("button", { name: "Yes, cancel" }));
    expect(await screen.findByText(/The money is not returned by itself/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ask for a refund on Payments & receipts" })).toHaveAttribute("href", "/orders");
  }, 20000);

  it("sends a reply with a private file, and refuses a file that is too large", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/enquiries/TRV-1002", student, {
      routes: {
        "POST /services/enquiries/TRV-1002/messages": answer({ messages: [...myEnquiry.messages, { _id: "em2", from: "customer", body: "Passport copy attached.", createdAt: "2026-12-03T05:00:00Z", attachment: { fileName: "passport.pdf", fileSize: 300000, fileType: "application/pdf" } }] }),
      },
    });
    expect(screen.getByText(/only you and the GLOBENTRA team can open it/)).toBeInTheDocument();
    const big = new File(["x"], "scan.png", { type: "image/png" });
    Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
    await user.type(screen.getByLabelText("Your reply"), "Passport copy attached.");
    await user.upload(screen.getByLabelText(/Attach a picture or PDF/), big);
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    expect(await screen.findByText("The file is too large (max 5 MB).")).toBeInTheDocument();
    expect(sent(fake, "POST", "/services/enquiries/TRV-1002/messages")).toHaveLength(0);

    await user.upload(screen.getByLabelText(/Attach a picture or PDF/), new File(["%PDF"], "passport.pdf", { type: "application/pdf" }));
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    const form = sent(fake, "POST", "/services/enquiries/TRV-1002/messages")[0].body;
    expect(form.get("body")).toBe("Passport copy attached.");
    expect(form.get("file").name).toBe("passport.pdf");
    expect(await screen.findByRole("button", { name: "passport.pdf (293 KB) Open the attachment" })).toBeInTheDocument();
  }, 20000);

  it("declines with a reason, and cancels the enquiry", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/enquiries/TRV-1002", student, {
      routes: {
        "POST /services/enquiries/TRV-1002/quote": answer({ status: "under-review", needsAction: false, quote: { ...myEnquiry.quote, status: "declined" } }),
        "POST /services/enquiries/TRV-1002/cancel": answer({ status: "cancelled", needsAction: false, quote: null }),
      },
    });
    await user.click(screen.getByRole("button", { name: "Decline" }));
    await user.type(screen.getByLabelText("Why are you declining? (optional)"), "Too expensive now");
    await user.click(screen.getByRole("button", { name: "Decline the estimate" }));
    expect(sent(fake, "POST", "/services/enquiries/TRV-1002/quote")[0].body).toEqual({ decision: "decline", reason: "Too expensive now" });
    expect(await screen.findByText(/You declined this/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel this enquiry" }));
    const dialog = await screen.findByRole("dialog", { name: "Cancel this enquiry?" });
    await user.click(within(dialog).getByRole("button", { name: "Yes, cancel" }));
    expect(sent(fake, "POST", "/services/enquiries/TRV-1002/cancel")).toHaveLength(1);
    expect(await screen.findByText(/This enquiry is closed/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Your reply")).not.toBeInTheDocument();
  }, 20000);

  it("says so when the enquiry isn't mine", async () => {
    await renderApp("/enquiries/MED-9999", student, { routes: { "GET /services/enquiries/MED-9999": { status: 404, body: { message: "Enquiry not found" } } } });
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't find this enquiry");
  }, 20000);

  it("works in Bangla", async () => {
    await renderApp("/enquiries/TRV-1002", student, { lang: "bn" });
    expect(screen.getByText("আপনার সিদ্ধান্তের অপেক্ষায়", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "আনুমানিক খরচ" })).toHaveTextContent("৳৮,০০০");
    expect(screen.getByRole("button", { name: "রাজি আছি" })).toBeInTheDocument();
  }, 20000);
});

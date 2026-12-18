// Services beyond study abroad (Phase 6): the list, a service page (what we help with, how it
// works, a "get ready" checklist, safety tip, questions) and asking for free help.
import { describe, it, expect, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, serviceOptions, student } from "../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);

describe("Services", () => {
  it("lists study abroad and the five other services, each with a way to ask for help", async () => {
    await renderApp("/services");
    expect(await screen.findByRole("heading", { level: 1, name: "Help for every step abroad" })).toBeInTheDocument();
    expect(screen.getAllByText("Free to ask").length).toBeGreaterThan(0);
    const how = screen.getByRole("region", { name: "How it works" });
    expect(within(how).getAllByRole("listitem")).toHaveLength(3);
    for (const title of ["Study abroad", "Medical treatment abroad", "Travel and tourism", "Overseas jobs", "Academic careers", "Relocation and family"]) {
      expect(screen.getByRole("heading", { level: 3, name: title })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Ask for free help: Medical treatment abroad" })).toHaveAttribute("href", "/services/medical#ask");
    expect(screen.getByRole("link", { name: /^Details\s*: Relocation and family$/ })).toHaveAttribute("href", "/services/relocation");
    expect(screen.getByRole("link", { name: /Explore opportunities/ })).toHaveAttribute("href", "/opportunities");
    expect(screen.getByRole("region", { name: "Our promise" })).toHaveTextContent("We never promise a guaranteed visa");
    // In the top bar for everyone.
    expect(screen.getAllByRole("link", { name: "Services" }).length).toBeGreaterThan(0);
  }, 20000);

  it("a service page explains the help, and a visitor asks for help by WhatsApp", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/services/medical", null, {
      routes: { "POST /services/interest": { status: 201, body: { message: "Thank you!", reference: "MED-1001", added: false, signedIn: false } } },
    });
    expect(await screen.findByRole("heading", { level: 1, name: "Medical treatment abroad" })).toBeInTheDocument();
    expect(document.title).toMatch(/Medical treatment abroad/);
    expect(within(screen.getByRole("region", { name: "What we help with" })).getAllByRole("listitem")).toHaveLength(6);
    expect(screen.getByRole("region", { name: "Stay safe" })).toHaveTextContent("call 999");
    expect(screen.getByText("Can you guarantee an appointment or a medical visa?")).toBeInTheDocument();

    // The "get ready" checklist counts what is ticked (nothing is saved).
    const ready = screen.getByRole("region", { name: "Get ready" });
    expect(within(ready).getByText("0 of 5 ready")).toBeInTheDocument();
    await user.click(within(ready).getByRole("checkbox", { name: "Recent medical reports and test results" }));
    expect(within(ready).getByText("1 of 5 ready")).toBeInTheDocument();

    const form = screen.getByRole("region", { name: "Ask for free help" });
    await user.type(within(form).getByLabelText("What do you need?"), "Knee surgery for my father");
    await user.type(within(form).getByLabelText("Your name"), "Rahim Uddin");
    await user.type(within(form).getByLabelText("Your email"), "rahim@test.local");
    await user.click(within(form).getByRole("radio", { name: "WhatsApp" }));
    expect(within(form).getByLabelText("Phone or WhatsApp number")).toBeRequired(); // no "(optional)" now
    await user.type(within(form).getByLabelText("Phone or WhatsApp number"), "+880 1700-000000");
    await user.type(within(form).getByLabelText("Country you're interested in (optional)"), "India");
    // The medical questions (optional): only the answered one is sent.
    await user.type(within(form).getByLabelText("Who needs treatment?"), "My father, 67");
    expect(within(form).getByLabelText("What kind of treatment?")).toHaveAttribute("placeholder", "e.g. knee surgery, heart check-up");
    await user.click(within(form).getByRole("button", { name: "Send my request" }));

    expect(await screen.findByText("Request sent!")).toBeInTheDocument();
    expect(screen.getByText("Thank you. We'll reply within 2 working days by WhatsApp. We've also sent a confirmation to rahim@test.local.")).toBeInTheDocument();
    expect(screen.getByText(/Your reference is MED-1001/)).toBeInTheDocument();
    expect(screen.getByText(/Create a free account with rahim@test.local/)).toBeInTheDocument();
    expect(sent(fake, "POST", "/services/interest")[0].body).toEqual({
      name: "Rahim Uddin", email: "rahim@test.local", phone: "+880 1700-000000", contactBy: "whatsapp", country: "India",
      message: "Knee surgery for my father", website: "", option: "", service: "medical", language: "en", details: { patient: "My father, 67" },
    });
  }, 20000);

  it("a signed-in customer can follow the request in My enquiries; asking again adds to the open one", async () => {
    const user = userEvent.setup();
    await renderApp("/services/travel", student, {
      routes: { "POST /services/interest": { status: 201, body: { message: "Thank you!", reference: "TRV-1002", added: true, signedIn: true } } },
    });
    const form = screen.getByRole("region", { name: "Ask for free help" });
    expect(within(form).getByLabelText("Your email")).toHaveValue("amina@test.local");
    await user.type(within(form).getByLabelText("What do you need?"), "One more day in Pattaya, please");
    await user.click(within(form).getByRole("button", { name: "Send my request" }));
    expect(await screen.findByText("Added to your enquiry TRV-1002")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Follow it in My enquiries" })).toHaveAttribute("href", "/enquiries/TRV-1002");
  }, 20000);

  it("shows realistic options with estimated costs, filters by country, and asks about one", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/services/medical", null, {
      routes: {
        "GET /services/options": { body: { options: serviceOptions } },
        "POST /services/interest": { status: 201, body: { message: "Thank you!" } },
      },
    });
    const options = await screen.findByRole("region", { name: "Popular options" });
    expect(sent(fake, "GET", "/services/options")[0].url).toMatch(/service=medical/);
    expect(within(options).getByText("2 options")).toBeInTheDocument();
    const knee = within(options).getByRole("heading", { level: 3, name: "Knee replacement in Chennai" }).closest("li");
    expect(knee).toHaveTextContent("Chennai, India");
    expect(knee).toHaveTextContent("Popular");
    expect(knee).toHaveTextContent("৳6,00,000 – ৳9,00,000"); // lakh grouping
    expect(knee).toHaveTextContent("Estimate; the hospital confirms the final price.");
    const online = within(options).getByRole("heading", { level: 3, name: "Online second opinion" }).closest("li");
    expect(online).toHaveTextContent("Online or any country");
    expect(online).toHaveTextContent("Free");

    // Only one country, so there's no filter; with two it would appear.
    expect(within(options).queryByRole("group", { name: "Filter by country" })).toBeNull();

    await user.click(within(knee).getByRole("button", { name: "Ask about this: Knee replacement in Chennai" }));
    const form = screen.getByRole("region", { name: "Ask for free help" });
    expect(within(form).getByText("About: Knee replacement in Chennai")).toBeInTheDocument();
    await user.type(within(form).getByLabelText("What do you need?"), "For my father, next month");
    await user.type(within(form).getByLabelText("Your name"), "Rahim Uddin");
    await user.type(within(form).getByLabelText("Your email"), "rahim@test.local");
    await user.click(within(form).getByRole("button", { name: "Send my request" }));
    await screen.findByText("Request sent!");
    expect(sent(fake, "POST", "/services/interest")[0].body).toMatchObject({ option: "Knee replacement in Chennai", service: "medical" });
  }, 20000);

  it("filters options by country and the chosen option can be removed", async () => {
    const user = userEvent.setup();
    await renderApp("/services/medical", null, {
      routes: { "GET /services/options": { body: { options: [...serviceOptions, { ...serviceOptions[0], _id: "so3", title: "Heart check-up in Bangkok", country: "Thailand", city: "Bangkok", tag: "" }] } } },
    });
    const filter = await screen.findByRole("group", { name: "Filter by country" });
    await user.click(within(filter).getByRole("button", { name: /^Thailand/ }));
    expect(within(filter).getByRole("button", { name: /^Thailand/ })).toHaveAttribute("aria-pressed", "true");
    const options = screen.getByRole("region", { name: "Popular options" });
    expect(within(options).getByText("Showing 1 of 3")).toBeInTheDocument();
    expect(within(options).queryByText("Knee replacement in Chennai")).toBeNull();

    await user.click(within(options).getByRole("button", { name: "Ask about this: Heart check-up in Bangkok" }));
    const form = screen.getByRole("region", { name: "Ask for free help" });
    await user.click(within(form).getByRole("button", { name: "Remove “Heart check-up in Bangkok” from your request" }));
    expect(within(form).queryByText(/About:/)).toBeNull();
  }, 20000);

  it("searches, filters by budget and sorts the options; a link can choose the country", async () => {
    const user = userEvent.setup();
    const more = [
      ...serviceOptions,
      { ...serviceOptions[0], _id: "so3", title: "Heart check-up in Bangkok", country: "Thailand", city: "Bangkok", tag: "", costFrom: 60000, costTo: 150000 },
      { ...serviceOptions[0], _id: "so4", title: "Health screening in Singapore", country: "Singapore", city: "Singapore", tag: "", costFrom: null, costTo: null },
      { ...serviceOptions[0], _id: "so5", title: "Eye surgery in Kolkata", country: "India", city: "Kolkata", tag: "", costFrom: 80000, costTo: 200000 },
    ];
    // Opened from the homepage for India
    await renderApp("/services/medical?country=India", null, { routes: { "GET /services/options": { body: { options: more } } } });
    const options = await screen.findByRole("region", { name: "Popular options" });
    const countries = within(options).getByRole("group", { name: "Filter by country" });
    expect(within(countries).getByRole("button", { name: /^India/ })).toHaveAttribute("aria-pressed", "true");
    expect(within(options).getByText("Showing 2 of 5")).toBeInTheDocument();
    const titles = () => within(options).getAllByRole("heading", { level: 3 }).map((h) => h.textContent);

    // Sorting by the estimate: the lowest first
    await user.selectOptions(within(options).getByLabelText("Sort the options"), "low");
    expect(titles()).toEqual(["Eye surgery in Kolkata", "Knee replacement in Chennai"]);

    // Every country, then a budget: "Ask us" options only show under "Any budget"
    await user.click(within(countries).getByRole("button", { name: /All countries/ }));
    await user.click(within(options).getByRole("button", { name: "Under ৳1 lakh" }));
    expect(titles()).toEqual(["Heart check-up in Bangkok", "Eye surgery in Kolkata"]);

    // Search on top, then nothing matches, then clear everything
    await user.type(within(options).getByLabelText("Search the options"), "bangkok");
    expect(titles()).toEqual(["Heart check-up in Bangkok"]);
    await user.type(within(options).getByLabelText("Search the options"), " xyz");
    expect(within(options).getByText("No options match these filters")).toBeInTheDocument();
    await user.click(within(options).getAllByRole("button", { name: "Clear filters" })[0]);
    expect(within(options).getByText("5 options")).toBeInTheDocument();
  }, 20000);

  it("in Bangla, options show their Bangla version (English where it's missing); the request names the English title", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/services/medical", null, {
      lang: "bn",
      routes: {
        "GET /services/options": { body: { options: serviceOptions } },
        "POST /services/interest": { status: 201, body: { message: "Thank you!" } },
      },
    });
    const knee = (await screen.findByRole("heading", { level: 3, name: "চেন্নাইয়ে হাঁটু প্রতিস্থাপন" })).closest("li");
    expect(knee).toHaveTextContent("চেন্নাই, ভারত");
    expect(knee).toHaveTextContent("জনপ্রিয়");
    expect(knee).toHaveTextContent("ভিসার চিঠিতে সহায়তা");
    expect(knee).toHaveTextContent("২–৩ সপ্তাহ");
    expect(knee).toHaveTextContent("Estimate; the hospital confirms the final price."); // not translated yet
    // An option with no Bangla version keeps its English text.
    expect(screen.getByRole("heading", { level: 3, name: "Online second opinion" })).toBeInTheDocument();

    await user.click(within(knee).getByRole("button", { name: /চেন্নাইয়ে হাঁটু প্রতিস্থাপন$/ }));
    const form = screen.getByRole("region", { name: "বিনামূল্যে সাহায্য চান" });
    expect(within(form).getByText(/চেন্নাইয়ে হাঁটু প্রতিস্থাপন/)).toBeInTheDocument();
    await user.type(within(form).getByLabelText(/^আপনার কী দরকার/), "বাবার জন্য, আগামী মাসে");
    await user.type(within(form).getByLabelText(/^আপনার নাম/), "Rahim Uddin");
    await user.type(within(form).getByLabelText(/^আপনার ইমেইল/), "rahim@test.local");
    await user.click(within(form).getByRole("button", { name: "অনুরোধ পাঠান" }));
    await screen.findByText("অনুরোধ পাঠানো হয়েছে!");
    expect(sent(fake, "POST", "/services/interest")[0].body).toMatchObject({ option: "Knee replacement in Chennai", language: "bn" });
  }, 20000);

  it("still offers the request form when the options can't load", async () => {
    await renderApp("/services/travel", null, { routes: { "GET /services/options": { status: 500, body: { message: "Server error" } } } });
    expect(await screen.findByText(/We couldn't load the options just now/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send my request" })).toBeInTheDocument();
  }, 20000);

  it("signed-in people get their name and email filled in; errors are shown", async () => {
    const user = userEvent.setup();
    await renderApp("/services/jobs", student, {
      routes: { "POST /services/interest": { status: 400, body: { message: "Please tell us in a few words what you need" } } },
    });
    expect(await screen.findByLabelText("Your email")).toHaveValue(student.email);
    expect(screen.getByLabelText("Your name")).toHaveValue(student.fullName);
    expect(screen.getByLabelText("Phone or WhatsApp number (optional)")).not.toBeRequired(); // email is the default
    await user.click(screen.getByRole("button", { name: "Send my request" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please tell us in a few words what you need");
  }, 20000);

  it("choosing an option: on phones the page scrolls to the form; on wide screens only the form's own scroll moves", async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(Element.prototype, "scrollIntoView");
    await renderApp("/services/medical", null, { routes: { "GET /services/options": { body: { options: serviceOptions } } } });
    const options = await screen.findByRole("region", { name: "Popular options" });
    await user.click(within(options).getAllByRole("button", { name: /^Ask about this:/ })[0]);
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ block: "start" })); // phone: form is below
    spy.mockClear();

    // Wide screen: the form sits beside the options (sticky), so the page must not jump.
    const panel = document.getElementById("ask");
    panel.scrollTo = vi.fn();
    const realStyle = window.getComputedStyle;
    const styleSpy = vi.spyOn(window, "getComputedStyle").mockImplementation((el, ...rest) =>
      el === panel ? { ...realStyle(el, ...rest), position: "sticky" } : realStyle(el, ...rest));
    await user.click(within(options).getAllByRole("button", { name: /^Ask about this:/ })[1]);
    expect(spy).not.toHaveBeenCalled();
    expect(panel.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    styleSpy.mockRestore();
    spy.mockRestore();

    // Someone who moves on to another field before the short wait ends keeps their place.
    await user.click(within(options).getAllByRole("button", { name: /^Ask about this:/ })[0]);
    const search = document.getElementById("sr-name"); // e.g. they start with their name
    search.focus();
    await new Promise((r) => setTimeout(r, 600));
    expect(document.activeElement).toBe(search);
  }, 20000);

  it("a package at one fixed price: honest one-by-one total, chosen onto the form, sent with the request", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/services/travel", student, {
      routes: { "POST /services/interest": { status: 201, body: { message: "Thank you!", reference: "TRV-1003", added: false, signedIn: true, packaged: true } } },
    });
    const packages = await screen.findByRole("region", { name: "Packages at one fixed price" });
    const card = within(packages).getByRole("article", { name: "Complete trip planner" });
    expect(card).toHaveTextContent("৳3,000");
    expect(card).toHaveTextContent("fixed price");
    expect(card).toHaveTextContent("৳3,700 if bought one by one");
    expect(card).toHaveTextContent("Day-by-day itinerary");
    expect(card).toHaveTextContent("Not included");
    expect(card).toHaveTextContent("Visa fees, flights and hotels");

    await user.click(within(card).getByRole("button", { name: "Choose the package Complete trip planner" }));
    const form = screen.getByRole("region", { name: "Ask for free help" });
    expect(within(form).getByText(/Package: Complete trip planner, ৳3,000 fixed price/)).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: /is chosen/ })).toHaveAttribute("aria-pressed", "true");

    await user.type(within(form).getByLabelText("What do you need?"), "A family trip to Malaysia in March");
    await user.click(within(form).getByRole("button", { name: "Send my request" }));
    expect(sent(fake, "POST", "/services/interest")[0].body.package).toBe("pk1");
    expect(await screen.findByText(/Your package is on My enquiries, waiting for your decision/)).toBeInTheDocument();
  }, 20000);

  it("a package can be removed from the form, and a visitor is told to sign in to accept it", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/services/travel", null, {
      routes: { "POST /services/interest": { status: 201, body: { message: "Thank you!", reference: "TRV-1004", added: false, signedIn: false } } },
    });
    const packages = await screen.findByRole("region", { name: "Packages at one fixed price" });
    await user.click(within(packages).getByRole("button", { name: "Choose the package Complete trip planner" }));
    const form = screen.getByRole("region", { name: "Ask for free help" });
    expect(within(form).getByText(/To accept and pay, sign in or create an account/)).toBeInTheDocument();
    await user.click(within(form).getByRole("button", { name: "Remove the package “Complete trip planner” from your request" }));
    expect(within(form).queryByText(/Package: Complete trip planner/)).not.toBeInTheDocument();
    await user.type(within(form).getByLabelText("Your name"), "Rahim Uddin");
    await user.type(within(form).getByLabelText("Your email"), "rahim@test.local");
    await user.type(within(form).getByLabelText("What do you need?"), "Ideas for a trip to Nepal in April");
    await user.click(within(form).getByRole("button", { name: "Send my request" }));
    expect(await screen.findByText(/Your reference is TRV-1004/)).toBeInTheDocument();
    expect(sent(fake, "POST", "/services/interest")[0].body.package).toBeUndefined();
  }, 20000);

  it("a package from the Pricing page link is chosen on arrival; in Bangla it shows its Bangla text", async () => {
    await renderApp("/services/travel?package=pk1", null, { lang: "bn" });
    const form = await screen.findByRole("region", { name: "বিনামূল্যে সাহায্য চান" });
    expect(await within(form).findByText(/সম্পূর্ণ ভ্রমণ পরিকল্পনা/)).toBeInTheDocument();
    expect(screen.getByText("দিনভিত্তিক ভ্রমণসূচি")).toBeInTheDocument();
  }, 20000);

  it("a link from a country page opens with that option already chosen", async () => {
    await renderApp("/services/medical?country=India&option=so1", null, {
      routes: { "GET /services/options": { body: { options: serviceOptions } } },
    });
    const form = await screen.findByRole("region", { name: "Ask for free help" });
    expect(await within(form).findByText("About: Knee replacement in Chennai")).toBeInTheDocument();
    // Every option card has a photo
    const options = screen.getByRole("region", { name: "Popular options" });
    expect(within(options).getAllByRole("listitem").filter((li) => li.querySelector(":scope > div > img")).length).toBeGreaterThan(0);
  }, 20000);

  it("the academic page points to fellowships already on GLOBENTRA", async () => {
    await renderApp("/services/academic");
    expect(await screen.findByRole("link", { name: "Browse fellowships" })).toHaveAttribute("href", "/opportunities?type=fellowship");
  }, 20000);

  it("an unknown service says so", async () => {
    await renderApp("/services/spaceflight");
    expect(await screen.findByRole("heading", { name: "This service doesn't exist." })).toBeInTheDocument();
  }, 20000);

  it("is in Bangla too", async () => {
    await renderApp("/services/travel", null, { lang: "bn" });
    expect(await screen.findByRole("heading", { level: 1, name: "ভ্রমণ ও পর্যটন" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "অনুরোধ পাঠান" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "নিরাপদ থাকুন" })).toBeInTheDocument();
  }, 20000);
});

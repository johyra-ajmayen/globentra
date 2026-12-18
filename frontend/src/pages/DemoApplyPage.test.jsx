// The demonstration university portal (fictional demo listings): a full 3-step form whose details
// and files are never sent. After Submit it says "Application done / Applied" and, for a signed-in
// student who came from a listing, marks that application as Submitted in My Applications.
import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { COUNTRIES, DEMO_PORTALS, SUBJECTS, applyHref, demoReference } from "../lib/demoPortals";
import { renderApp, student } from "../test/app";

const ID = "65a1b2c3d4e5f60718293a4b"; // a listing id, as the Apply link adds it
const toApplications = (fake) => fake.calls.filter((c) => c.path.startsWith("/applications"));

// Fills in all three steps and submits.
async function fillAndSubmit(user) {
  await user.type(screen.getByLabelText("First name *"), "Test");
  await user.type(screen.getByLabelText("Last name *"), "Student");
  await user.type(screen.getByLabelText("Email address *"), "test.student@example.com");
  await user.type(screen.getByLabelText("Phone number *"), "0123456789");
  await user.type(screen.getByLabelText("Date of birth *"), "2001-05-04");
  await user.selectOptions(screen.getByLabelText("Nationality *"), "Bangladesh");
  await user.selectOptions(screen.getByLabelText("Country of residence *"), "Malaysia");
  await user.type(screen.getByLabelText("Passport number *"), "X0000000");
  await user.selectOptions(screen.getByLabelText("Programme *"), "MSc Artificial Intelligence");
  await user.click(screen.getByRole("button", { name: "Save and continue" }));

  expect(await screen.findByText(/Step 2 of 3/)).toBeInTheDocument();
  // Back keeps what was typed in step 1.
  await user.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByLabelText("First name *")).toHaveValue("Test");
  await user.click(screen.getByRole("button", { name: "Save and continue" }));
  await user.selectOptions(screen.getByLabelText("Highest qualification *"), "Bachelor's degree");
  await user.selectOptions(screen.getByLabelText("Subject of previous study *"), "Computer Science and Engineering");
  await user.type(screen.getByLabelText("Institution *"), "Example University");
  await user.selectOptions(screen.getByLabelText("Country of previous study *"), "Bangladesh");
  await user.type(screen.getByLabelText("CGPA or grade *"), "3.6");
  await user.selectOptions(screen.getByLabelText("Grading scale *"), "Out of 4.00");
  await user.type(screen.getByLabelText("Year of completion *"), "2025");
  await user.selectOptions(screen.getByLabelText("English test *"), "IELTS Academic");
  await user.type(screen.getByLabelText("Overall English score *"), "7");
  await user.click(screen.getByRole("button", { name: "Save and continue" }));

  expect(await screen.findByText(/Step 3 of 3/)).toBeInTheDocument();
  for (const doc of DEMO_PORTALS.rheinwald.documents) {
    await user.upload(screen.getByLabelText(`Upload: ${doc}`), new File(["%PDF"], `${doc}.pdf`, { type: "application/pdf" }));
  }
  await user.click(screen.getByRole("checkbox"));
  await user.click(screen.getByRole("button", { name: "Submit application" }));
  expect(await screen.findByRole("heading", { name: "Application done" })).toBeInTheDocument();
}

describe("DemoApplyPage", () => {
  it("a signed-in student: the whole form, then 'Applied' and a new Submitted application in My Applications", async () => {
    const user = userEvent.setup();
    const fake = await renderApp(`/apply/rheinwald?opportunity=${ID}`, student, {
      routes: {
        "GET /applications": { body: { applications: [], counts: {}, total: 0 } },
        "POST /applications": {
          status: 201,
          body: { application: { _id: "ap1", status: "submitted", checklist: DEMO_PORTALS.rheinwald.documents.map((label) => ({ label, done: false })) } },
        },
        "PATCH /applications/ap1": ({ body }) => ({ body: { application: { _id: "ap1", status: "submitted", ...body } } }),
      },
    });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Rheinwald Excellence Scholarship");

    // The browser refuses to continue while required fields are empty.
    await user.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(screen.getByText(/Step 1 of 3/)).toBeInTheDocument();
    expect(toApplications(fake)).toEqual([]); // nothing is saved while filling in

    await fillAndSubmit(user);
    expect(screen.getByText("✓ Applied")).toBeInTheDocument();
    expect(screen.getByText(/^RHW-\d{4}-\d{5}$/)).toBeInTheDocument();
    expect(screen.getByText(/Thank you, Test Student/)).toBeInTheDocument();
    expect(await screen.findByText(/Applied! It is now in My Applications as Submitted/)).toBeInTheDocument();
    const post = fake.calls.find((c) => c.method === "POST" && c.path === "/applications");
    expect(post.body).toEqual({ opportunityId: ID, status: "submitted" }); // only the status, none of the form
    // The uploaded documents are ticked in the checklist.
    const patch = fake.calls.find((c) => c.method === "PATCH" && c.path === "/applications/ap1");
    expect(patch.body).toEqual({ checklist: DEMO_PORTALS.rheinwald.documents.map((label) => ({ label, done: true })) });
  });

  it("an application the student was preparing moves to Submitted; only the portal's documents are ticked", async () => {
    const user = userEvent.setup();
    const checklist = [
      { label: "CV (Europass format)", done: true },
      { label: "Statement of purpose", done: false },
      { label: "Book a visa appointment", done: false }, // the student's own item: left alone
    ];
    const fake = await renderApp(`/demo-apply/rheinwald?opportunity=${ID}`, student, {
      routes: {
        "GET /applications": { body: { applications: [{ _id: "ap7", status: "preparing", checklist }], counts: {}, total: 1 } },
        "PATCH /applications/ap7": ({ body }) => ({ body: { application: { _id: "ap7", status: "submitted", checklist, ...body } } }),
      },
    });
    await fillAndSubmit(user);
    expect(await screen.findByText(/Applied! It is now in My Applications/)).toBeInTheDocument();
    const patches = fake.calls.filter((c) => c.method === "PATCH").map((c) => c.body);
    expect(patches).toEqual([
      { status: "submitted" },
      { checklist: [
        { label: "CV (Europass format)", done: true },
        { label: "Statement of purpose", done: true },
        { label: "Book a visa appointment", done: false },
      ] },
    ]);
  });

  it("a visitor (not signed in) is told to sign in on GLOBENTRA, and nothing is saved", async () => {
    const user = userEvent.setup();
    const fake = await renderApp(`/demo-apply/rheinwald?opportunity=${ID}`);
    await fillAndSubmit(user);
    expect(screen.getByText(/You are not signed in to GLOBENTRA/)).toBeInTheDocument();
    expect(toApplications(fake)).toEqual([]);

    const close = vi.spyOn(window, "close").mockImplementation(() => {});
    await user.click(screen.getByRole("button", { name: "Back to GLOBENTRA" }));
    expect(close).toHaveBeenCalled();
    close.mockRestore();
  });

  it("opened directly (not from a listing): explains the 'Did you apply?' step instead", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/demo-apply/rheinwald", student);
    await fillAndSubmit(user);
    expect(screen.getByText(/answer “Did you apply\?” with Yes/)).toBeInTheDocument();
    expect(toApplications(fake)).toEqual([]);
  });

  it("an unknown portal says so and links back", async () => {
    await renderApp("/demo-apply/nowhere");
    expect(screen.getByRole("heading", { name: "This demonstration portal does not exist." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to GLOBENTRA" })).toHaveAttribute("href", "/opportunities");
  });

  it("portal data: every fictional listing has a portal, long country and subject lists, Apply links", () => {
    expect(Object.keys(DEMO_PORTALS).sort()).toEqual(["eastmoor", "kitamura", "northbridge", "rheinwald", "scmu", "selatan"]);
    for (const p of Object.values(DEMO_PORTALS)) expect(p.programmes.length).toBeGreaterThanOrEqual(8);
    expect(COUNTRIES[0]).toBe("Bangladesh");
    expect(COUNTRIES.length).toBeGreaterThan(40);
    expect(SUBJECTS.length).toBeGreaterThan(35);
    expect(demoReference("KIT", () => 0.5)).toMatch(/^KIT-\d{4}-55000$/);
    expect(applyHref({ _id: ID, officialLink: "https://globentra.vercel.app/demo-apply/kitamura" }))
      .toBe(`https://globentra.vercel.app/demo-apply/kitamura?opportunity=${ID}`);
    expect(applyHref({ _id: ID, officialLink: "https://globentra.vercel.app/apply/kitamura" }))
      .toBe(`https://globentra.vercel.app/apply/kitamura?opportunity=${ID}`);
    // A real university's link that happens to end in /apply/online is left alone.
    expect(applyHref({ _id: ID, officialLink: "https://www.uni.example/apply/online" })).toBe("https://www.uni.example/apply/online");
    expect(applyHref({ _id: ID, officialLink: "https://www.daad.de/example" })).toBe("https://www.daad.de/example"); // real links unchanged
  });
});

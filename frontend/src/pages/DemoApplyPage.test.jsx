// The demonstration university portal (fictional demo listings): a full 3-step form that never
// talks to the backend, then a confirmation that sends the presenter back to GLOBENTRA.
import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DemoApplyPage from "./DemoApplyPage";
import { DEMO_PORTALS, demoReference } from "../lib/demoPortals";
import { fakeBackend, renderWithRoutes } from "../test/utils";

const open = (key) => renderWithRoutes(<DemoApplyPage />, { route: `/demo-apply/${key}`, path: "/demo-apply/:key" });

describe("DemoApplyPage", () => {
  it("walks through the whole application and shows a reference, without calling the backend", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({});
    open("rheinwald");

    expect(screen.getByRole("note")).toHaveTextContent(/fictional and nothing you type or upload is sent/);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Rheinwald Excellence Scholarship");

    // Step 1: the browser refuses to continue while required fields are empty.
    await user.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(screen.getByText(/Step 1 of 3/)).toBeInTheDocument();

    await user.type(screen.getByLabelText("First name *"), "Test");
    await user.type(screen.getByLabelText("Last name *"), "Student");
    await user.type(screen.getByLabelText("Email address *"), "test.student@example.com");
    await user.type(screen.getByLabelText("Phone number *"), "0123456789");
    await user.type(screen.getByLabelText("Date of birth *"), "2001-05-04");
    await user.selectOptions(screen.getByLabelText("Nationality *"), "Bangladesh");
    await user.type(screen.getByLabelText("Passport number *"), "X0000000");
    await user.selectOptions(screen.getByLabelText("Programme *"), "MSc Data Science");
    await user.click(screen.getByRole("button", { name: "Save and continue" }));

    // Step 2, then Back keeps what was typed in step 1.
    expect(await screen.findByText(/Step 2 of 3/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByLabelText("First name *")).toHaveValue("Test");
    await user.click(screen.getByRole("button", { name: "Save and continue" }));

    await user.selectOptions(screen.getByLabelText("Highest qualification *"), "Bachelor's degree");
    await user.type(screen.getByLabelText("Institution *"), "Example University");
    await user.type(screen.getByLabelText("CGPA or grade *"), "3.6");
    await user.selectOptions(screen.getByLabelText("Grading scale *"), "Out of 4.00");
    await user.type(screen.getByLabelText("Year of completion *"), "2025");
    await user.selectOptions(screen.getByLabelText("English test *"), "IELTS Academic");
    await user.type(screen.getByLabelText("Overall English score *"), "7");
    await user.click(screen.getByRole("button", { name: "Save and continue" }));

    // Step 3: one upload per required document, and the declaration.
    expect(await screen.findByText(/Step 3 of 3/)).toBeInTheDocument();
    for (const doc of DEMO_PORTALS.rheinwald.documents) {
      await user.upload(screen.getByLabelText(`Upload: ${doc}`), new File(["%PDF"], `${doc}.pdf`, { type: "application/pdf" }));
    }
    expect(screen.getByText("· Statement of purpose.pdf")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Submit application" }));

    expect(await screen.findByRole("heading", { name: "Application submitted" })).toBeInTheDocument();
    expect(screen.getByText(/^RHW-\d{4}-\d{5}$/)).toBeInTheDocument();
    expect(screen.getByText(/Thank you, Test Student/)).toBeInTheDocument();
    expect(screen.getByText(/MSc Data Science/)).toBeInTheDocument();
    expect(screen.getByText(/answer “Did you apply\?” with Yes/)).toBeInTheDocument();
    expect(fake.calls).toEqual([]); // nothing was sent anywhere

    const close = vi.spyOn(window, "close").mockImplementation(() => {});
    await user.click(screen.getByRole("button", { name: "Back to GLOBENTRA" }));
    expect(close).toHaveBeenCalled();
    close.mockRestore();
  });

  it("an unknown portal says so and links back", () => {
    open("nowhere");
    expect(screen.getByRole("heading", { name: "This demonstration portal does not exist." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to GLOBENTRA" })).toHaveAttribute("href", "/opportunities");
  });

  it("every fictional listing has a portal, and references look real", () => {
    expect(Object.keys(DEMO_PORTALS).sort()).toEqual(["eastmoor", "kitamura", "northbridge", "rheinwald", "scmu", "selatan"]);
    expect(demoReference("KIT", () => 0.5)).toMatch(/^KIT-\d{4}-55000$/);
  });
});

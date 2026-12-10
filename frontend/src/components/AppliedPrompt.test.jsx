// "Did you apply?" after the Apply link (Phase 4): marks the application as Submitted in
// My Applications, creates it if it was not tracked yet, and is remembered for the tab.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, student } from "../test/app";

const question = () => screen.queryByRole("region", { name: /Did you apply for DAAD Master Scholarship\?/ });
const clickApply = async (user) => user.click(screen.getByRole("link", { name: /Apply on the official website/ }));
const sent = (fake, method, path) => fake.calls.find((c) => c.method === method && c.path === path);

describe("Did you apply?", () => {
  it("is asked only after Apply is clicked; Yes moves the tracked application to Submitted", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/opportunities/o1", student, {
      routes: { "PATCH /applications/ap1": { body: { application: { _id: "ap1", status: "submitted" } } } },
    });
    expect(question()).not.toBeInTheDocument();
    await clickApply(user);
    const box = question();
    expect(box).toBeInTheDocument();
    await user.click(within(box).getByRole("button", { name: "Yes, I applied" }));
    expect(await screen.findByText("Marked as submitted in My Applications.")).toBeInTheDocument();
    expect(sent(fake, "PATCH", "/applications/ap1").body).toEqual({ status: "submitted" });
    expect(screen.getByRole("link", { name: "Open My Applications" })).toHaveAttribute("href", "/applications");
    expect(sessionStorage.getItem("globentra_apply_clicked")).toBeNull(); // asked once
  });

  it("an opportunity not tracked yet is added as Submitted, and the Track button updates", async () => {
    const user = userEvent.setup();
    let created = false;
    const fake = await renderApp("/opportunities/o1", student, {
      routes: {
        "GET /applications": () => ({ body: { applications: created ? [{ _id: "ap9", status: "submitted" }] : [], counts: {}, total: created ? 1 : 0 } }),
        "POST /applications": () => { created = true; return { status: 201, body: { application: { _id: "ap9", status: "submitted" } } }; },
      },
    });
    expect(await screen.findByRole("button", { name: "Track my application" })).toBeInTheDocument();
    await clickApply(user);
    await user.click(within(question()).getByRole("button", { name: "Yes, I applied" }));
    expect(await screen.findByText("Marked as submitted in My Applications.")).toBeInTheDocument();
    expect(sent(fake, "POST", "/applications").body).toEqual({ opportunityId: "o1", status: "submitted" });
    expect(await screen.findByRole("link", { name: /Tracking · open My Applications/ })).toBeInTheDocument();
  });

  it("an application already past Submitted is left as it is", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/opportunities/o1", student, {
      routes: { "GET /applications": { body: { applications: [{ _id: "ap1", status: "interview" }], counts: {}, total: 1 } } },
    });
    await clickApply(user);
    await user.click(within(question()).getByRole("button", { name: "Yes, I applied" }));
    expect(await screen.findByText("It is already in My Applications as Interview.")).toBeInTheDocument();
    expect(fake.calls.some((c) => c.method !== "GET")).toBe(false);
  });

  it("Not yet closes it; it is remembered for the tab until answered", async () => {
    const user = userEvent.setup();
    sessionStorage.setItem("globentra_apply_clicked", "o1"); // clicked Apply, then reloaded
    await renderApp("/opportunities/o1", student);
    await waitFor(() => expect(question()).toBeInTheDocument());
    await user.click(within(question()).getByRole("button", { name: "Not yet" }));
    expect(question()).not.toBeInTheDocument();
    expect(sessionStorage.getItem("globentra_apply_clicked")).toBeNull();
  });

  it("visitors are asked to sign in to track it", async () => {
    const user = userEvent.setup();
    await renderApp("/opportunities/o1");
    await clickApply(user);
    expect(within(question()).getByRole("link", { name: "Sign in to track it" })).toHaveAttribute("href", "/login");
  });

  it("in Bangla", async () => {
    const user = userEvent.setup();
    await renderApp("/opportunities/o1", student, { lang: "bn" });
    await user.click(screen.getAllByRole("link", { name: /অফিসিয়াল/ })[0]);
    expect(screen.getByRole("button", { name: "হ্যাঁ, আবেদন করেছি" })).toBeInTheDocument();
  });
});

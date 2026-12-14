// Admin -> Service options: tabs per service with counts, adding and editing an option,
// hiding/publishing it, deleting it.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, admin } from "../../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);

describe("Admin service options", () => {
  it("lists a service's options with their place, cost and status", async () => {
    await renderApp("/admin/service-options", admin);
    expect(screen.getByRole("heading", { level: 1, name: "Service options" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Medical treatment\s*\(1 shown, 1 draft\)/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Overseas jobs\s*\(5 shown\)/ })).toBeInTheDocument();
    const [knee, online] = screen.getAllByRole("listitem");
    expect(knee).toHaveTextContent("Chennai, India · ৳6,00,000 – ৳9,00,000 · 2–3 weeks");
    expect(knee).not.toHaveTextContent("Starter set"); // added by the starter command, but shown like any other option
    expect(knee).toHaveTextContent("In Bangla");
    expect(online).toHaveTextContent("No Bangla yet");
    expect(within(knee).getByRole("button", { name: "Hide: Knee replacement in Chennai" })).toBeInTheDocument();
    expect(online).toHaveTextContent("Online or any country · Free");
    expect(online).toHaveTextContent("Draft");
    expect(within(online).getByRole("button", { name: "Publish: Online second opinion" })).toBeInTheDocument();
  }, 20000);

  it("adds an option, turning lines and taka into the right shape", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/service-options?service=travel", admin, {
      routes: { "POST /admin/service-options": { status: 201, body: { option: { _id: "new" } } } },
    });
    await user.click(await screen.findByRole("button", { name: "Add an option" }));
    const form = screen.getByRole("form", { name: "New travel option" });
    await user.type(within(form).getByLabelText("Title"), "Sylhet tea garden weekend");
    await user.type(within(form).getByLabelText(/^Country/), "Bangladesh");
    await user.type(within(form).getByLabelText("Summary"), "Two nights near the tea gardens with a local guide.");
    await user.type(within(form).getByLabelText(/^What's included \(/), "Hotel{enter}Guide{enter}{enter}");
    await user.type(within(form).getByLabelText(/^Lowest cost/), "12000");
    // The Bangla version: only some fields; the rest are sent empty (the site shows English there).
    const bangla = within(form).getByRole("group", { name: "Bangla version" });
    await user.type(within(bangla).getByLabelText("Title in Bangla"), "সিলেটের চা বাগানে সপ্তাহান্ত");
    await user.type(within(bangla).getByLabelText(/^What's included, in Bangla/), "হোটেল{enter}গাইড");
    expect(within(bangla).getByLabelText("Title in Bangla")).toHaveAttribute("lang", "bn");
    await user.click(within(form).getByRole("button", { name: "Add option" }));
    expect(sent(fake, "POST", "/admin/service-options")[0].body).toEqual({
      service: "travel", title: "Sylhet tea garden weekend", country: "Bangladesh", city: "", summary: "Two nights near the tea gardens with a local guide.",
      includes: ["Hotel", "Guide"], costFrom: 12000, costTo: null, costNote: "", duration: "", tag: "", status: "published", sortOrder: 0,
      bn: { title: "সিলেটের চা বাগানে সপ্তাহান্ত", city: "", summary: "", includes: ["হোটেল", "গাইড"], costNote: "", duration: "", tag: "" },
    });
    expect(screen.queryByRole("form")).toBeNull();
  }, 20000);

  it("edits, hides and deletes an option; errors are shown", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/service-options", admin, {
      routes: {
        "PATCH /admin/service-options/so1": { status: 400, body: { message: "The highest cost can't be lower than the lowest" } },
        "PATCH /admin/service-options/so2": { body: { option: {} } },
        "DELETE /admin/service-options/so1": { body: { message: "Deleted" } },
      },
    });
    await user.click(await screen.findByRole("button", { name: "Edit: Knee replacement in Chennai" }));
    const form = screen.getByRole("form", { name: "Edit “Knee replacement in Chennai”" });
    expect(within(form).getByLabelText(/^What's included \(/)).toHaveValue("Hospital shortlist\nVisa letter help");
    expect(within(form).getByLabelText(/^Lowest cost/)).toHaveValue(600000);
    expect(within(form).getByLabelText("Title in Bangla")).toHaveValue("চেন্নাইয়ে হাঁটু প্রতিস্থাপন");
    expect(within(form).getByLabelText(/^What's included, in Bangla/)).toHaveValue("হাসপাতালের তালিকা\nভিসার চিঠিতে সহায়তা");
    await user.type(within(form).getByLabelText("Cost note in Bangla"), "আনুমানিক");
    await user.click(within(form).getByRole("button", { name: "Save changes" }));
    expect(sent(fake, "PATCH", "/admin/service-options/so1")[0].body.bn).toMatchObject({ title: "চেন্নাইয়ে হাঁটু প্রতিস্থাপন", costNote: "আনুমানিক" });
    expect(await within(form).findByRole("alert")).toHaveTextContent("The highest cost can't be lower than the lowest");
    await user.click(within(form).getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Publish: Online second opinion" }));
    expect(sent(fake, "PATCH", "/admin/service-options/so2")[0].body).toEqual({ status: "published" });

    await user.click(await screen.findByRole("button", { name: "Delete: Knee replacement in Chennai" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete this option?" });
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(sent(fake, "DELETE", "/admin/service-options/so1")).toHaveLength(1);
  }, 20000);
});

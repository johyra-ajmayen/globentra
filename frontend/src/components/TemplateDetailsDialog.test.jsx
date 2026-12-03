// Tapping a template opens its details and a preview of the template itself, before downloading:
// on the public templates page / Document Studio, and for admins in Admin -> Documents.
import { describe, it, expect, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TemplateLibrary from "./TemplateLibrary";
import { fakeBackend, renderWithRoutes } from "../test/utils";
import { admin, renderApp } from "../test/app";

vi.mock("docx-preview", () => ({
  renderAsync: async (blob, holder) => { holder.innerHTML = "<p>EDUCATION · EXPERIENCE · SKILLS</p>"; },
}));

const base = { documentType: "cv", purpose: "scholarship", isActive: true, updatedAt: "2026-11-20T10:00:00Z" };
const templates = [
  { ...base, _id: "t1", title: "Academic CV Template", description: "A clean, one-page academic CV.", versionLabel: "2026 Edition",
    guidelines: ["Use reverse chronological order", "Keep it to two pages"], fileUrl: "/uploads/cv.docx", fileName: "cv.docx", fileSize: 20480,
    fileType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  { ...base, _id: "t2", title: "Old SOP Template", documentType: "sop", fileUrl: "/uploads/sop.doc", fileName: "sop.doc", fileType: "application/msword" },
];
const routes = {
  "GET /documents": { body: { documents: templates } },
  "GET http://api.test/uploads/cv.docx": { raw: "PK fake docx" },
};

describe("template details", () => {
  it("tapping a template shows its details, checklist and a preview, with Download", async () => {
    const user = userEvent.setup();
    fakeBackend(routes);
    renderWithRoutes(<TemplateLibrary />);

    await user.click(await screen.findByRole("button", { name: "Academic CV Template" }));
    const dialog = await screen.findByRole("dialog", { name: "Academic CV Template" });
    expect(within(dialog).getByText("A clean, one-page academic CV.")).toBeInTheDocument();
    expect(within(dialog).getByText("Keep it to two pages")).toBeInTheDocument(); // the full checklist
    expect(within(dialog).getByText("2026 Edition")).toBeInTheDocument();
    expect(await within(dialog).findByText("EDUCATION · EXPERIENCE · SKILLS")).toBeInTheDocument(); // the template itself
    expect(within(dialog).getByRole("link", { name: "Download" })).toHaveAttribute("href", "http://api.test/uploads/cv.docx");

    await user.click(within(dialog).getByRole("button", { name: "Close the viewer" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("an old .doc template shows its details and says a preview is not available", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend(routes);
    renderWithRoutes(<TemplateLibrary />);
    await user.click(await screen.findByRole("button", { name: /Details & preview: Old SOP Template/ }));
    const dialog = await screen.findByRole("dialog", { name: "Old SOP Template" });
    expect(within(dialog).getByText(/A preview isn't available for this file type/)).toBeInTheDocument();
    expect(fake.calls.some((c) => c.url.includes("sop.doc"))).toBe(false); // nothing downloaded for nothing
  });

  it("the Document Studio's 'Request a review' closes the details and does its job", async () => {
    const user = userEvent.setup();
    const requested = vi.fn();
    fakeBackend(routes);
    renderWithRoutes(<TemplateLibrary renderExtraAction={(doc) => <button onClick={() => requested(doc._id)}>Request a review</button>} />);
    await user.click(await screen.findByRole("button", { name: "Academic CV Template" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Request a review" }));
    expect(requested).toHaveBeenCalledWith("t1");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("admin template details", () => {
  it("an admin taps a template to see it, and can go straight to editing", async () => {
    const user = userEvent.setup();
    await renderApp("/admin/documents", admin);
    await user.click(await screen.findByRole("button", { name: "Preview Academic CV Template" }));
    const dialog = await screen.findByRole("dialog", { name: "Academic CV Template" });
    expect(within(dialog).getByText("Use reverse chronological order")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Edit" }));
    expect(await screen.findByText("Edit template")).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Academic CV Template" })).not.toBeInTheDocument();
  });
});

// Private downloads (Phase 0): the button asks the backend for a short-lived signed link and
// opens it; errors (e.g. "please pay first") are shown next to the button.
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProtectedDownload from "./ProtectedDownload";
import { fakeBackend } from "../test/utils";

const opened = [];
afterEach(() => { opened.length = 0; vi.restoreAllMocks(); });
function watchClicks() {
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click() { opened.push(this.getAttribute("href")); });
}

describe("ProtectedDownload", () => {
  it("opens the signed link from our server (local storage)", async () => {
    watchClicks();
    const fake = fakeBackend({ "GET /document-requests/r1/files/draft/link": { body: { url: "/files/signed/abc.def", expiresAt: new Date().toISOString() } } });
    render(<ProtectedDownload apiPath="/document-requests/r1/files/draft">Download</ProtectedDownload>);
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    await waitFor(() => expect(opened).toHaveLength(1));
    expect(opened[0]).toMatch(/\/files\/signed\/abc\.def$/);
    expect(fake.calls[0].path).toBe("/document-requests/r1/files/draft/link");
  });

  it("opens a bucket's signed link (R2/S3) as it is", async () => {
    watchClicks();
    const url = "https://acc.r2.cloudflarestorage.com/globentra-files/private/x.pdf?X-Amz-Signature=abc";
    fakeBackend({ "GET /document-requests/r1/files/corrected/link": { body: { url } } });
    render(<ProtectedDownload apiPath="/document-requests/r1/files/corrected">Download</ProtectedDownload>);
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    await waitFor(() => expect(opened).toEqual([url]));
  });

  it("shows the server's reason when there is no link (e.g. not paid yet)", async () => {
    watchClicks();
    fakeBackend({ "GET /document-requests/r1/files/corrected/link": { status: 402, body: { message: "Please complete payment to download your document." } } });
    render(<ProtectedDownload apiPath="/document-requests/r1/files/corrected">Download</ProtectedDownload>);
    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please complete payment to download your document.");
    expect(opened).toHaveLength(0);
  });
});

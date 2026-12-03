// Viewing private documents on screen: PDFs in the browser's viewer, Word files drawn on the page
// and CLEANED first (a student's file must never be able to run code in an admin's browser).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ViewFileButton from "./FileViewer";
import { makeSafe, viewableKind } from "../lib/fileViewing";
import { fakeBackend, renderWithRoutes } from "../test/utils";

// The Word library is replaced by one that draws dangerous content, to prove it is removed.
vi.mock("docx-preview", () => ({
  renderAsync: async (blob, holder) => {
    holder.innerHTML = `
      <p>Statement of Purpose</p>
      <a id="js" href="javascript:alert(1)">bad link</a>
      <a id="web" href="https://www.daad.de">good link</a>
      <a id="toc" href="#section-2">in-document link</a>
      <img id="tracker" src="https://evil.test/pixel.png" alt="">
      <img id="embedded" src="data:image/png;base64,iVBORw0KGgo=" alt="">
      <iframe srcdoc="<script>alert(1)</script>"></iframe>
      <span id="handler" onclick="alert(1)" onmouseover="alert(2)">text</span>
      <form action="https://evil.test"><input name="x"></form>`;
  },
}));

const API = "/document-requests/r1/files/draft";
let created;
beforeEach(() => {
  created = [];
  vi.stubGlobal("URL", Object.assign(URL, {
    createObjectURL: vi.fn((blob) => { created.push(blob); return "blob:fake-1"; }),
    revokeObjectURL: vi.fn(),
  }));
});
afterEach(() => vi.unstubAllGlobals());

describe("which files can be viewed", () => {
  it("PDF and .docx yes; old .doc and others no", () => {
    expect(viewableKind("cv.PDF")).toBe("pdf");
    expect(viewableKind("sop.docx")).toBe("docx");
    expect(viewableKind("", "application/pdf")).toBe("pdf");
    expect(viewableKind("old.doc")).toBe(null);
    expect(viewableKind("notes.txt")).toBe(null);
  });

  it("shows no View button for a file that cannot be shown", () => {
    renderWithRoutes(<ViewFileButton apiPath={API} fileName="old.doc" />);
    expect(screen.queryByRole("button", { name: /View/ })).not.toBeInTheDocument();
  });
});

describe("makeSafe", () => {
  it("removes scripts, frames, forms, event handlers, unsafe links and outside pictures", () => {
    const box = document.createElement("div");
    box.innerHTML = `<script>alert(1)</script><a href=" JavaScript:alert(1)">x</a><a href="mailto:team@example.org">m</a>
      <svg><a href="javascript:alert(1)"><text>s</text></a><image href="https://evil.test/a.png"></image></svg>
      <object data="x.swf"></object><embed src="x"><div onload="x()" style="color:red">ok</div>`;
    makeSafe(box);
    expect(box.querySelector("script, object, embed")).toBeNull();
    expect(box.querySelector("a").hasAttribute("href")).toBe(false);
    expect(box.querySelectorAll("a")[1].getAttribute("href")).toBe("mailto:team@example.org");
    expect(box.querySelector("svg a").hasAttribute("href")).toBe(false);
    expect(box.querySelector("image").hasAttribute("href")).toBe(false);
    expect(box.querySelector("div").hasAttribute("onload")).toBe(false);
    expect(box.querySelector("div").getAttribute("style")).toBe("color:red");
  });
});

describe("the viewer", () => {
  it("shows a PDF from a blob that is ALWAYS typed as PDF, and closes", async () => {
    const user = userEvent.setup();
    fakeBackend({ [`GET ${API}`]: { raw: "<html><script>alert(1)</script></html>" } });
    renderWithRoutes(<ViewFileButton apiPath={API} fileName="cv.pdf" />);

    await user.click(screen.getByRole("button", { name: "View" }));
    const frame = await screen.findByTitle("Preview of cv.pdf");
    expect(frame).toHaveAttribute("src", "blob:fake-1");
    expect(created[0].type).toBe("application/pdf"); // even though the content looks like a web page
    expect(screen.getByRole("link", { name: "Open in a new tab" })).toHaveAttribute("rel", "noopener noreferrer");

    await user.click(screen.getByRole("button", { name: "Close the viewer" }));
    await waitFor(() => expect(screen.queryByTitle("Preview of cv.pdf")).not.toBeInTheDocument());
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:fake-1");
  });

  it("draws a Word file, with everything dangerous removed", async () => {
    const user = userEvent.setup();
    fakeBackend({ [`GET ${API}`]: { raw: "PK fake docx" } });
    renderWithRoutes(<ViewFileButton apiPath={API} fileName="sop.docx" />);

    await user.click(screen.getByRole("button", { name: "View" }));
    expect(await screen.findByText("Statement of Purpose")).toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    expect(dialog.querySelector("#js")).not.toHaveAttribute("href");
    expect(dialog.querySelector("#web")).toHaveAttribute("target", "_blank");
    expect(dialog.querySelector("#web")).toHaveAttribute("rel", "noopener noreferrer");
    expect(dialog.querySelector("#toc")).toHaveAttribute("href", "#section-2");
    expect(dialog.querySelector("#tracker")).not.toHaveAttribute("src");
    expect(dialog.querySelector("#embedded")).toHaveAttribute("src");
    expect(dialog.querySelector("iframe, form, input")).toBeNull();
    expect(dialog.querySelector("#handler")).not.toHaveAttribute("onclick");
    expect(dialog.querySelector("#handler")).not.toHaveAttribute("onmouseover");
    expect(screen.getByText(/A preview: the layout may differ/)).toBeInTheDocument();
  });

  it("explains when the server refuses (for example an unpaid document)", async () => {
    const user = userEvent.setup();
    fakeBackend({ [`GET ${API}`]: { status: 402, body: { message: "Please pay for this service to download the document." } } });
    renderWithRoutes(<ViewFileButton apiPath={API} fileName="final.pdf" />);
    await user.click(screen.getByRole("button", { name: "View" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please pay for this service");
  });
});

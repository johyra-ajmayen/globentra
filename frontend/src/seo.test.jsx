// Module 27: what search engines read in the page <head>.
import { describe, it, expect } from "vitest";
import { waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { screen } from "@testing-library/react";
import { renderApp } from "./test/app";
import { shortText } from "./lib/pageMeta";

const meta = () => document.head.querySelector('meta[name="description"]')?.getAttribute("content");
const canonical = () => document.head.querySelector('link[rel="canonical"]')?.getAttribute("href");
const jsonLd = (id) => JSON.parse(document.getElementById(id)?.textContent || "null");

describe("search-engine details", () => {
  it("shortens long text at a word, with an ellipsis", () => {
    expect(shortText("one two three", 100)).toBe("one two three");
    const long = "word ".repeat(60);
    const short = shortText(long);
    expect(short.length).toBeLessThanOrEqual(156);
    expect(short.endsWith("word…")).toBe(true);
  });

  it("each page has its own description and a canonical address without filters", async () => {
    await renderApp("/opportunities?country=Germany&page=2");
    await waitFor(() => expect(meta()).toMatch(/^Search international scholarships/));
    expect(canonical()).toBe(`${window.location.origin}/opportunities`);
    expect(document.getElementById("ld-organization")).toBeNull(); // only on the homepage
  }, 20000);

  it("the homepage describes GLOBENTRA as an organisation", async () => {
    await renderApp("/");
    await waitFor(() => expect(jsonLd("ld-organization")).toMatchObject({
      "@type": "EducationalOrganization", name: "GLOBENTRA", url: `${window.location.origin}/`,
    }));
    expect(meta()).toMatch(/^GLOBENTRA is your gateway/);
  }, 20000);

  it("an opportunity's page uses its own text, and breadcrumbs that leave with the page", async () => {
    const user = userEvent.setup();
    await renderApp("/opportunities/o1");
    await waitFor(() => expect(meta()).toBe("A fully funded master's scholarship for testing accessibility."));
    const crumbs = jsonLd("ld-breadcrumbs");
    expect(crumbs["@type"]).toBe("BreadcrumbList");
    expect(crumbs.itemListElement.map((i) => i.name)).toEqual(["GLOBENTRA", "Explore opportunities", "DAAD Master Scholarship"]);
    expect(crumbs.itemListElement[2].item).toBe(`${window.location.origin}/opportunities/o1`);

    await user.click(screen.getAllByRole("link", { name: /All opportunities/ })[0]);
    await waitFor(() => expect(document.getElementById("ld-breadcrumbs")).toBeNull());
    expect(meta()).toMatch(/^Search international scholarships/);
  }, 20000);

  it("descriptions follow the language", async () => {
    await renderApp("/guidance", null, { lang: "bn" });
    await waitFor(() => expect(meta()).toMatch(/^বিদেশে পড়াশোনা/));
  }, 20000);
});

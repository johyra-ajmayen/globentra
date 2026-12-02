// Destination photos: which photo each country / opportunity gets, that every credited file
// exists, and that every credit is complete (licence requirements).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { countryPhoto, photoForOpportunity } from "./placePhotos";
import { PHOTOS } from "./photoCredits";
import OpportunityVisual from "../components/OpportunityVisual";
import PhotoCreditsPage from "../pages/PhotoCreditsPage";

const slugOf = (photo) => photo?.src.match(/places\/(.+)\.webp$/)?.[1] ?? null;

describe("which photo a place gets", () => {
  it("matches country names the way admins type them", () => {
    const cases = {
      Germany: "germany", "  germany ": "germany", UK: "united-kingdom", "United Kingdom": "united-kingdom",
      USA: "united-states", "United States of America": "united-states", Türkiye: "turkiye", Turkey: "turkiye",
      Czechia: "czech-republic", "Czech Republic": "czech-republic", "South Korea": "south-korea", Korea: "south-korea",
      "Hong Kong": "hong-kong", Holland: "netherlands", "Europe (multiple countries)": "europe",
      "Europe (partner universities)": "europe", "International (UN duty stations)": "international", Online: "online",
    };
    for (const [typed, slug] of Object.entries(cases)) expect(slugOf(countryPhoto(typed)), typed).toBe(slug);
    expect(countryPhoto("Atlantis")).toBeNull();
    expect(countryPhoto("")).toBeNull();
  });

  it("an opportunity gets its country's photo, otherwise one for its kind", () => {
    expect(slugOf(photoForOpportunity({ country: "Japan", type: "scholarship" }))).toBe("japan");
    expect(slugOf(photoForOpportunity({ country: "Atlantis", type: "scholarship" }))).toBe("scholarship");
    expect(slugOf(photoForOpportunity({ country: "Atlantis", type: "course" }))).toBe("online");
    expect(slugOf(photoForOpportunity({ country: "", type: "event" }))).toBe("event");
    expect(slugOf(photoForOpportunity({ country: "", type: "something-new" }))).toBe("university");
    expect(photoForOpportunity(null)).toBeNull();
  });
});

describe("every photo is present and properly credited", () => {
  const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public");
  it.each(Object.entries(PHOTOS))("%s", (slug, photo) => {
    expect(photo.src).toBe(`/images/places/${slug}.webp`);
    const file = path.join(publicDir, photo.src);
    expect(fs.existsSync(file), `${file} is missing`).toBe(true);
    expect(fs.statSync(file).size).toBeLessThan(300 * 1024); // small enough for fast pages
    expect(photo.author.length).toBeGreaterThan(1);
    expect(photo.place.length).toBeGreaterThan(1);
    expect(photo.alt.length).toBeGreaterThan(5);
    expect(photo.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    expect(photo.license).toMatch(/^(CC0|Public domain|CC BY(-SA)? \d\.\d)$/);
    // Creative Commons "BY" licences require a link to the licence
    if (/^CC BY/.test(photo.license)) expect(photo.licenseUrl).toMatch(/^https?:\/\/creativecommons\.org\/licenses\//);
  });
});

describe("opportunity covers", () => {
  const draw = (item) => render(<OpportunityVisual item={{ _id: "x1", type: "scholarship", ...item }} />);
  const coverImage = (container) => container.querySelector("img");

  it("use the country's photo when the opportunity has none", () => {
    const { container } = draw({ country: "Canada", image: "" });
    expect(coverImage(container)).toHaveAttribute("src", "/images/places/canada.webp");
  });

  it("an uploaded photo still comes first", () => {
    const { container } = draw({ country: "Canada", image: "/images/my-own.webp" });
    expect(coverImage(container)).toHaveAttribute("src", "/images/my-own.webp");
  });

  it("the photo is decorative (the title says what it is)", () => {
    const { container } = draw({ country: "Canada" });
    expect(coverImage(container)).toHaveAttribute("alt", "");
  });
});

describe("photo credits page", () => {
  it("names every photographer, licence and source", () => {
    render(<MemoryRouter><PhotoCreditsPage /></MemoryRouter>);
    const count = Object.keys(PHOTOS).length;
    expect(screen.getAllByRole("listitem")).toHaveLength(count);
    expect(screen.getAllByRole("link", { name: /^Source/ })).toHaveLength(count);
    expect(screen.getByText("Photo: Supanut Arunoprayote")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Brandenburg Gate, Berlin" })).toBeInTheDocument();
    expect(screen.getByAltText("The Brandenburg Gate in Berlin on a clear day")).toBeInTheDocument();
  });
});

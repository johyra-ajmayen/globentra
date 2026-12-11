# GLOBENTRA — Image & Illustration Requirements

This document describes every visual asset GLOBENTRA uses, what is already
implemented, and the optional photography that can replace or enrich the current
original artwork. Nothing in this list is required for the site to work: every
image slot has a designed fallback, so a missing file can never produce a broken
image or an empty box.

## 1. What is implemented today

| Visual | Where it appears | Current source | Fallback |
|---|---|---|---|
| Hero | Homepage top | `HeroPhotos`: a collage of real destination photos (credits on /photo-credits) | Soft brand-coloured frame |
| Opportunity cover | Cards, homepage spotlight, detail page, admin thumbnails | Record `image` if set, otherwise `OpportunityScene` + `CategoryMotif` | Original inline SVG |
| Destination tile | Homepage destinations | Flag emoji + `Landmark` silhouette | Neutral skyline |
| Final CTA background | Homepage bottom | `/images/graduation.svg` | Solid brand panel |
| Document studio preview | Homepage | `DocumentWorkspace` inline SVG | Panel background |
| Dashboard header | Admin dashboard | `DashboardWelcome` inline SVG | Brand-coloured panel |
| Empty / error states | Explorer, detail, dashboard | `EmptyStateArt` inline SVG | Text only |
| Explorer header | Public listing | `GlobeRoutes` inline SVG | Hidden on small screens |

All illustrations are original, drawn in code, use the GLOBENTRA palette
(`#7653B8`, `#A88AE0`, `#E9DCCB`), and inherit light/dark theme colours. They are
decorative (`aria-hidden`) because the surrounding text carries the meaning.

## 2. Optional photography

If real photography is added, use the existing admin **Cover image** picker. It
uploads through `POST /api/admin/uploads` and stores a `/uploads/<file>` path.
Recommended: 1200×675 (16:9), JPG/PNG/WebP, under 5 MB, no text baked into the
image, no university logos or identifiable students without consent.

### 2.1 Hero image (optional)

- **Filename:** `hero-global-students.webp`
- **Location:** uploaded through Admin → Homepage → Hero image (stored under `/uploads/`)
- **Dimensions:** 1600×1000 (8:5), safe crop to 4:3 on mobile
- **Usage:** the homepage hero only
- **Composition:** a wide, calm scene of diverse students walking on a campus
  path, soft late-afternoon light, space on the left for the headline, no text
- **Generation prompt:** "Wide editorial photograph of diverse international
  university students walking and talking on a modern campus path, warm late
  afternoon light, shallow depth of field, generous negative space on the left,
  natural colours, no text, no logos, 8:5 aspect ratio"

### 2.2 Scholarship cover (optional)

- **Filename:** `cover-scholarship.webp`
- **Location:** per opportunity record, Cover image field
- **Dimensions:** 1200×675 (16:9)
- **Composition:** a library desk with an open notebook, a pen and a soft-focus
  window; no faces, no readable text, muted lavender and warm tones
- **Prompt:** "Close-up editorial photo of a tidy scholarship application desk:
  open notebook, pen, folded glasses, soft window light, lavender and warm beige
  palette, shallow depth of field, no text, no logos, 16:9"

### 2.3 University cover (optional)

- **Filename:** `cover-university.webp`
- **Location:** per opportunity record, Cover image field
- **Dimensions:** 1200×675 (16:9)
- **Composition:** a historic university facade with an arch and green courtyard,
  symmetrical, no crest or signage
- **Prompt:** "Architectural photograph of a historic European university
  courtyard with stone arches and greenery, soft morning light, symmetrical
  composition, no crest, no signage, no people, 16:9"

### 2.4 Study destination cover (optional)

- **Filename:** `cover-destination.webp`
- **Location:** per opportunity record, Cover image field
- **Dimensions:** 1200×675 (16:9)
- **Composition:** an aerial or elevated view of a walkable city with a river,
  trees and warm rooftops; no landmark logos or flags
- **Prompt:** "Elevated travel photograph of a walkable European city with a
  river, tree-lined streets and warm rooftops, clear soft light, calm atmosphere,
  no text, no logos, 16:9"

### 2.5 Fellowship / exchange / course / event covers (optional)

Use the same 1200×675 ratio and keep the same rules: one clear subject, no text,
no logos, palette close to lavender/warm neutrals.

| Type | Filename | Composition | Prompt |
|---|---|---|---|
| Fellowship | `cover-fellowship.webp` | Small team collaborating around a table, bright room, hands and laptops only | "Editorial photo of a small diverse team collaborating at a bright table, hands and laptops, warm natural light, no faces, no text, 16:9" |
| Exchange | `cover-exchange.webp` | Train window / airport departure board abstracted, luggage and a passport, no readable text | "Travel still life with a suitcase, passport and window light in an airport, soft focus, no readable text, no logos, 16:9" |
| Course | `cover-course.webp` | Laptop with an online class interface abstracted into soft shapes, notebook beside it | "Overhead photo of a laptop showing an abstract online class, notebook and coffee, lavender tones, no readable text, 16:9" |
| Event | `cover-event.webp` | Lecture hall or conference stage from the back, warm lights, blurred audience | "Photo from the back of a modern lecture hall during a conference, warm stage light, blurred audience, no text, no logos, 16:9" |

### 2.6 Social share image (optional)

- **Filename:** `og-globentra.png`
- **Location:** `frontend/public/images/og-globentra.png` and referenced in `index.html`
- **Dimensions:** 1200×630
- **Composition:** brand background, the GLOBENTRA wordmark, the globe-route
  motif and one short line: "Your gateway to global opportunities"
- **Prompt:** "Clean social share card for GLOBENTRA, deep lavender background,
  white wordmark, delicate dotted globe routes, minimal academic icons, generous
  margins, no photographic elements, 1200×630"

## 3. Rules for any new asset

1. One image, one purpose. Do not add decoration that is unrelated to its card.
2. Keep the subject centred and leave breathing room at the edges; cards crop to
   16:9 with `object-fit: cover`.
3. Target under 200 KB per image; prefer WebP.
4. Do not use official university logos, crests, or identifiable minors.
5. Provide meaningful `alt` text only when the image adds information. Decorative
   covers use `alt=""` because the card title already names the item.
6. Upload through the admin picker so the file lands in `/uploads/` and is served
   by the backend. Do not hard-code local file paths.

## 4. Fallback behaviour (already implemented)

- A failed or missing cover image hides itself and the original illustrated scene
  remains visible.
- A hero photo that fails to load leaves its soft brand-coloured frame.
- Admin thumbnails use the same per-type icon and tint when no photo exists.
- Empty and error states use `EmptyStateArt` instead of a blank panel.

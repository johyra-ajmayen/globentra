# GLOBENTRA — Admin Image & Illustration Guide

The admin UI currently uses the GLOBENTRA design system (CSS/SVG, lucide icons)
with graceful fallbacks, so nothing is broken. This guide lists optional assets
that would meaningfully improve the admin experience. Provide them when you can;
until then the app keeps its built-in illustrations.

Rules: use local files in `frontend/public/images/admin/`, no external URLs, no
university logos, no fake certificates. Keep original SVG/CSS fallbacks.

---

## 1. Dashboard welcome banner
- **Filename:** `public/images/admin/welcome-banner.svg`
- **Page/component:** `pages/admin/AdminDashboard.jsx` (top banner)
- **Purpose:** A calm, premium header that makes the dashboard feel finished.
- **Search/create:** Abstract “global network + data” illustration, brand lavender.
- **Generation prompt:** “Minimal editorial illustration of a stylized globe connected to floating dashboard cards and a graduation cap, lavender and violet palette (#7653B8, #A88AE0), soft gradients, flat vector, lots of negative space, no text, 3:1 banner.”
- **Dimensions:** 1600×400 (4:1)
- **Priority:** Recommended
- **Type:** SVG illustration (banner)

## 2. Opportunity cover images (per type)
- **Filenames:** `public/images/defaults/scholarship.webp`, `university.webp`, `destination.webp`, `fellowship.webp`, `exchange.webp`, `course.webp`, `event.webp`
- **Page/component:** `components/OpportunityVisual.jsx` (card covers, admin + public)
- **Purpose:** Distinct, recognizable covers when a record has no photo.
- **Search/create:** Category-themed flat illustrations, consistent style.
- **Generation prompt (per type):** “Flat vector illustration for a {type} opportunity, centered subject ({e.g. graduation cap / campus building / globe / briefcase / swap arrows / laptop / presentation}), lavender-violet palette, soft shadow, no text, 16:9.”
- **Dimensions:** 1200×675 (16:9)
- **Priority:** Recommended
- **Type:** Image (WebP) or SVG illustration

## 3. Category visual assets
- **Filenames:** `public/images/admin/cat-scholarships.svg`, `cat-undergraduate.svg`, `cat-masters.svg`, `cat-phd.svg`, `cat-internships.svg`, `cat-exchange.svg`
- **Page/component:** `pages/admin/AdminCategories.jsx`, `components/admin/CategoryTabs.jsx`
- **Purpose:** A small icon/illustration per category for tabs and the category list.
- **Search/create:** Simple line icons matching lucide style.
- **Generation prompt:** “Minimal 1-color line icon of {subject}, rounded strokes, currentColor, 24×24 grid, transparent background.”
- **Dimensions:** 48×48 (square)
- **Priority:** Optional (lucide icons already used)
- **Type:** Icon / SVG

## 4. Empty-state illustrations
- **Filenames:** `public/images/admin/empty-opportunities.svg`, `empty-users.svg`, `empty-categories.svg`, `empty-search.svg`
- **Page/component:** Empty states in AdminOpportunities, AdminUsers, AdminCategories
- **Purpose:** Friendly, on-brand empty states instead of plain text.
- **Search/create:** Light line illustration with a magnifier / tray / folder.
- **Generation prompt:** “Soft line illustration of an empty {tray/folder/magnifier}, single accent color #7653B8 on transparent, minimal, friendly, no text.”
- **Dimensions:** 240×160 (3:2)
- **Priority:** Optional
- **Type:** SVG illustration

## 5. Admin login visual
- **Filename:** `public/images/admin/login-side.svg`
- **Page/component:** `pages/AuthPage.jsx` (if an admin-specific side panel is added)
- **Purpose:** A branded side illustration for the login screen.
- **Search/create:** Abstract campus/globe motif.
- **Generation prompt:** “Editorial illustration of a globe with a graduation cap and dotted travel routes, lavender gradient, flat vector, no text, portrait 3:4.”
- **Dimensions:** 900×1200 (3:4)
- **Priority:** Optional
- **Type:** SVG illustration

## 6. User avatars
- **Filenames:** `public/images/admin/avatar-placeholder.svg`
- **Page/component:** `pages/admin/AdminUsers.jsx`
- **Purpose:** A neutral placeholder avatar (initials are used now).
- **Search/create:** Simple geometric avatar.
- **Generation prompt:** “Neutral rounded avatar placeholder, soft lavender circle with a simple person glyph, flat, no text.”
- **Dimensions:** 96×96 (1:1)
- **Priority:** Optional (initials already work)
- **Type:** Avatar / SVG

---

## Implementation notes
- Add files under `frontend/public/images/admin/` (and `defaults/` for covers).
- Reference with root-absolute paths (`/images/admin/...`).
- Keep the existing `onError` fallbacks (Photo / OpportunityVisual) so missing
  files never break the UI.
- Do not duplicate large images; reuse the same cover across admin and public.

---

## Upload workflow (implemented)
- **Where:** Admin → Opportunities → New/Edit → **Cover image** dropzone (drag & drop or Browse).
- **Supported formats:** JPG, PNG, WebP. **Max size:** 5 MB.
- **Storage:** local `backend/uploads/`, served at `/uploads/<file>` (admin-only upload endpoint `POST /api/admin/uploads`).
- **Recommended:** 1200×675 (16:9), aim for < 200 KB.
- **Replace / Remove:** both supported. On save, the previous **local** upload is deleted; external `/images/...` paths are never touched.
- **Fallback:** if no image is set, cards use the built-in per-type illustration.

### Suggested content per opportunity type
| Type | Suggested subject | Prompt |
|------|------------------|--------|
| scholarship | Graduation cap + award/medal | “Flat vector, graduation cap with a gold medal, lavender palette, soft shadow, no text, 16:9.” |
| university | Campus building with columns | “Flat vector university hall with dome and columns, violet palette, no text, 16:9.” |
| destination | Globe with location pin | “Flat vector globe with a location pin, lavender gradient, no text, 16:9.” |
| fellowship | Briefcase | “Flat vector professional briefcase, brand violet, no text, 16:9.” |
| exchange | Two curved swap arrows / plane | “Flat vector exchange arrows with a paper plane, lavender, no text, 16:9.” |
| course | Laptop with a chart | “Flat vector laptop showing a simple chart, violet palette, no text, 16:9.” |
| event | Presentation board / microphone | “Flat vector presentation screen, brand palette, no text, 16:9.” |

### Production migration (no form rewrite)
The upload logic lives in `backend/src/middleware/uploadMiddleware.js` and the
`POST /api/admin/uploads` route. To move to production, replace only the storage
layer there (multer `diskStorage` → S3/Cloudinary stream upload) and return the
final URL in the same `image` field. The form, model, and public rendering stay
unchanged. Keep local disk for development.
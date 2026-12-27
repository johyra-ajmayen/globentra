# GLOBENTRA

**Your gateway to global opportunities.** GLOBENTRA is a bilingual (English and Bangla) guidance platform
for people in Bangladesh going abroad, with six services: **study abroad, medical treatment abroad,
travel and tourism, overseas jobs, academic careers, and relocation and family.** Asking is free, the
team aims to reply within 2 working days, and prices are shown before anyone pays. GLOBENTRA does not
guarantee visas, admissions, jobs or treatment outcomes.

Built with **React 19 + Vite + Tailwind CSS 4** (frontend) and **Node.js + Express 5 + MongoDB/Mongoose**
(backend), with JWT authentication, bcrypt password hashing and zod input validation.

---

## Features

### For everyone: the six services
- **Homepage and service pages** (`/services/<kind>`): what we help with, what to have ready, published options with estimated costs in taka, FAQs and safety notes (for example "call 999" in an emergency, and job-fraud warnings).
- **Ask for free help:** a short form, with optional questions per service (dates and budget for travel, who is moving for relocation…). Visitors can ask without an account; the confirmation shows a **reference** such as `MED-1001`.
- **What do you need help with?** right after sign-up: any of the six services. The dashboard shows those first; the study profile is asked only of people who choose Study abroad. Changeable in Profile & settings.
- **My enquiries** (`/enquiries`): status and progress, the next step, messages with the team (with an optional private picture or PDF), an **estimate** in taka with what it includes and excludes, accept or decline, then **pay** it on the checkout, and cancel.
- **AI guide** for all six services (demo or live mode, clearly labelled): no diagnosis, no legal decisions, no invented prices or vacancies.

### For students

**Finding opportunities**
- **Explore** (`/opportunities`): search and filter published scholarships, fellowships and programmes by country, kind, degree level, funding, category, subject and IELTS score, open ones only, or sorted by deadline. Save a search and get an **alert** when a new match is published (`/alerts`).
- **Opportunity pages:** description, eligibility, Bangladeshi eligibility status, required documents, English test minimums (IELTS, TOEFL, Duolingo), minimum CGPA, yearly tuition and living costs, the official link, and when the listing was last verified.
- **Deadlines in Bangladesh time:** each deadline has an exact time and time zone. Students see it in Bangladesh time, for example "1 Apr 2027, 3:59 am (Bangladesh time)", and hovering shows the provider's own wording. A listing closes at that exact moment.
- **Add to calendar:** a calendar file (.ics) for Google Calendar, Outlook or Apple Calendar. The event ends when applications close, with reminders one week and one day before.
- **Recommended for you** (`/recommendations`): open opportunities that fit the student's study profile, each with the reasons it fits (for example "Your CGPA 3.4 meets the 3.0 minimum").
- **Countries** (`/destinations`): every country with something listed, with photos, a search box, sorting and the same one-tap filters as the homepage (which shows the first seven).
- **Country pages** (`/destinations/<country>`): everything GLOBENTRA has in a country, in one place: scholarships, fellowships and other listings, plus medical, travel, jobs, academic and relocation options with estimated costs. One tap filters by kind; each option links to its service page with that option chosen. Below them, a practical guide written by the team in English and Bangla.
- **Saved** (`/saved`): bookmarked opportunities.

**Applying**
- **Welcome step:** for people who choose Study abroad, a short, skippable study profile right after sign-up (degree level, background, CGPA, English test and score, preferred countries, funding and budget). It powers the recommendations.
- **My Dashboard:** "Your next steps" (the 2–3 most urgent things to do now), saved deadlines, application progress, document requests and recommendations.
- **My Applications** (`/applications`): track each application from planning to result, with deadlines (date, time and time zone), notes, a link and a checklist built from the opportunity's required documents.
- **Free Templates** (`/document-templates`): 33 Word templates for all six services (study CVs and statements; a patient summary, hospital letter and medical travel checklist; travel itinerary, budget and visa letters; a skilled-worker CV and job-offer safety checklist; academic cover letter and teaching statement; family relocation checklist, cost-of-living budget, sponsorship letter and moving plan). Filter by purpose and type; tap one to see its description, checklist and a preview, then download it (.docx). `npm run seed:documents` adds any that are missing without changing existing ones.
- **Document Studio** (`/document-studio`):
  - Request a document check, a correction or a full draft from the team.
  - Uploads are private. The team can ask a question and the student replies. Results can be viewed on screen (PDF and Word .docx) or downloaded.
  - "My Requests" shows first what needs the student's action.
  - A **free first check** of a statement of purpose or CV gives instant feedback (by the live AI, or rule-based checks in demo mode).
- **Pricing, Orders & Payments:**
  - A public price list (`/pricing`).
  - Payment through **SSLCommerz** (cards, bKash, Nagad, Rocket, Upay, internet banking), or a simulated checkout when no payment account is set up.
  - Every paid order has a printable receipt (in English or Bangla).

**Help and account**
- **AI Guide:**
  - A floating chat on the public and student pages, and a full page at `/assistant`.
  - It answers questions about scholarships, documents and applications using GLOBENTRA's published listings and FAQs. A signed-in student also gets answers about their own applications and saved listings.
  - With `AI_PROVIDER=gemini` (Google, free tier) or `claude` (Anthropic), a live AI answers. Otherwise a demo guide answers from the same data, in English or Bangla. The page says "Demo" or "Live AI".
- **Notifications:** a bell in the top bar and a full list (`/notifications`) for review updates, payments, deadline reminders and new matches. Important ones (such as review results, payments and deadline reminders) also go by email when email is set up.
- **Community** (`/community`): questions answered by alumni and other students, and success stories from Bangladeshi students. Everything appears only after an admin approves it. Authors show as first name + initial (or anonymously); alumni get a badge. "My posts" shows each post's review status.
- **Guidance & FAQs** (`/guidance`), **About**, **Contact** (a message form; messages reach **Admin → Messages**), and a **Privacy Policy, Terms of Service and Refund Policy** written from what GLOBENTRA actually does.
- **Account** (`/settings`):
  - Profile, study profile, password change, password reset by email, email verification, and light/dark theme.
  - "Your data": download everything GLOBENTRA keeps about you, or delete the account (with its files).

**English and বাংলা (Bangla)**
- A switch in the top bar (also in Settings). Every student page is translated; the admin area stays in English.
- The choice is saved on the account, so notifications and emails are written in each person's language. Common server error messages are shown in Bangla too.
- Text typed by people (opportunity details, messages) is shown as written.
- Only the active language is downloaded: Bangla is fetched the first time it is used.

**Adding or translating text (developers):** student-facing text lives in `frontend/src/i18n/en.js` and
`bn.js` under the same key. In a component: `const { t } = useLanguage();` then `t("nav.signIn")`
(values: `t("explore.pageOf", { page, pages })`). A test fails if a key is missing in Bangla or the
`{placeholders}` differ.

### For admins
- **Dashboard** with real statistics and what needs attention; **Users** (activate/deactivate, alumni badges).
- **Community:** publish, reject (with a reason sent to the author) or delete questions, stories and answers. Admins always see the real author.
- **Opportunities:**
  - Create, edit, publish and archive listings.
  - Deadline time and time zone are entered as the provider writes them.
  - Each listing gets a completeness score, with a filter for incomplete ones.
  - A verification date is kept, and each listing's official-link status is shown.
- **Categories**, **Homepage** content, **FAQs & guidance**, **Country guides** (English and Bangla, draft or published).
- **Document templates** and the **review queue** (status, score, checklist, feedback, returned file). Applicants' files open on screen.
- **Service requests** (enquiry cases): filters (open, reply overdue, waiting for the customer, closed), a case page with the conversation and files, private notes, status with a reason, the next step, who handles it, an estimate or quote, and the full history.
- **Pricing** and **Orders** (including refunds, and a "Test SSLCommerz connection" button).
- **Messages** from the Contact page; **Site & contact info** (business name, email, phone and address, shown on the Contact page, footer and policies).
- **Email:** how emails are sent, a test email, and the test inbox in test mode.
- **Activity log:** who changed what, and when.
- **Two-step sign-in** (authenticator app codes and recovery codes) is **optional** for admins and staff: they can turn it on in Settings, and then every sign-in also asks for the code.

### Running by itself
- **Scheduled jobs:** deadline reminders (about two weeks, a week and three days before, then tomorrow and a few hours before; each sent once, in the app and by email), removal of unused private uploads older than a day, and a **daily check** that tests official links and archives long-expired listings.
- They run on the server's hourly timer while it is awake. A free GitHub Actions schedule (`.github/workflows/scheduled-jobs.yml`) wakes it every 6 hours, and `npm run jobs` runs them once.
- **Search engines:** page titles and descriptions, and a sitemap of published opportunities (`/api/sitemap.xml`).

## Demo modes (no external services needed)

| Part | Setting | Default | What it does |
|---|---|---|---|
| Payments | `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `PUBLIC_API_URL` | not set | Every payment goes through SSLCommerz: the customer pays on SSLCommerz's own page (cards, bKash, Nagad, Rocket, internet banking) and GLOBENTRA never sees card or wallet details. A test store moves no real money; `SSLCOMMERZ_LIVE=true` with a live store takes real payments. A live server will not start without these settings; on a developer PC the Pay button says payment is not set up. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), step 8. The live site uses an SSLCommerz test store. (The built-in practice payment page used until December 2026 has been removed.) |
| AI guide | `AI_PROVIDER` | `mock` | Rule-based guide using published opportunities, FAQs and fixed guidance, labelled "Demo". Set `gemini` (plus `GEMINI_API_KEY`, free tier) or `claude` (plus `ANTHROPIC_API_KEY`) for the live AI: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), step 10. |
| Email | `EMAIL_PROVIDER` | `mock` | Emails are not sent; they appear in **Admin → Email** (in production only with `ALLOW_DEV_INBOX=1`). Set `gmail` (plus `EMAIL_FROM`, `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` and `GMAIL_REFRESH_TOKEN` from `npm run gmail:token`) to send real emails from a Gmail account: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), step 9. |
| Files | `STORAGE_DRIVER` | `local` | Uploads are kept in two folders on this computer. `mongodb` keeps them inside the database (used on Render's free plan, which has no lasting disk); `s3` uses an S3-compatible bucket such as Cloudflare R2: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), step 7. |

The server prints the active modes when it starts. An unknown setting, or a real provider without its
keys, stops the server at start-up with a message naming what is missing; it never pretends. See
[docs/GLOBENTRA_SECURITY_AND_DEPLOYMENT.md](docs/GLOBENTRA_SECURITY_AND_DEPLOYMENT.md).

### Demo data for presentations

To show the full application journey (finding, tracking, interview, offer, after the offer),
GLOBENTRA has demo students and made-up universities and scholarships. They read like real data (no
"demo" labels on screen); the demo people have example.com emails, and the listings are found by
their demo-portal links, so `--remove` deletes exactly them. A listing's **Apply** button opens a
pretend university portal on your own site (`/demo-apply/<university>`): a full application form
whose details and files are never sent, ending with "Application done" and a reference number. For
a signed-in student it then marks that listing as Submitted in My Applications by itself (the only
thing saved), so you can show the whole journey from Apply to tracking.

Run the commands with `DEMO_SITE_URL=https://your-site` (e.g. `https://globentra.vercel.app`) when
your `CLIENT_URL` is localhost, so the Apply links point at the live site.

On the live site, with the fictional listings hidden until you publish them:

```bash
cd backend
npm run demo:live -- --add         # 4 demo students + 6 fictional listings as DRAFTS (hidden)
npm run demo:live -- --publish     # just before the presentation: everyone can see the listings
npm run demo:live -- --unpublish   # straight after: hidden again
npm run demo:live -- --pin         # the 6 listings always first on Explore (--unpin to undo)
npm run demo:live -- --remove      # when you no longer need the demo: removes all of it
npm run demo:live                  # shows what is there now
```

Students keep their tracked applications while the listings are hidden. Sign in to the admin side
with your own admin account. The demo adds no community posts; the Community has its own command:

```bash
npm run community:sample -- --add      # 6 success stories, 9 questions and 13 answers, published
npm run community:sample -- --remove   # removes those members and everything they wrote
npm run community:sample               # shows what is there now
```

The 10 community members are fictional (`community.<name>@example.com`) and have random
passwords, so nobody can sign in as them.

Set `DEMO_PASSWORD` in `backend/.env` first (at least 12 characters). Sign in with that password:

| Account | Shows |
|---|---|
| `nusrat.jahan@example.com` | An **offer** (with the after-offer checklists), an **interview** and a **submitted** application |
| `tanvir.ahmed@example.com` | Applications being **prepared** and **planned**, half-done checklists, saved listings |
| `rakib.hasan@example.com` | A new student (in **Bangla**): try "Track my application", **Apply**, then "Did you apply?" |
| `farhana.islam@example.com` | An **alumna** with the alumni badge and an earlier offer |

`--add` also adds five fictional **customers**, one per service beyond study abroad, each with a
service enquiry at a different stage (realistic, with no "demo" labels; a hidden flag lets `--remove` find them). On a site that already has
the demo students, add only these with `npm run demo:live -- --add-enquiries`. `--remove` removes
them with their enquiries.

| Account | Shows |
|---|---|
| `shirin.akter@example.com` | **Medical**: the team is waiting for her reply |
| `mahmudul.karim@example.com` | **Travel**: an estimate waiting for his decision |
| `jamal.uddin@example.com` | **Jobs** (in Bangla): a new enquiry with no reply yet |
| `sabrina.rahman@example.com` | **Academic**: an accepted quote, work in progress |
| `kamrul.hossain@example.com` | **Relocation**: a completed case with a document checklist |

The step-by-step customer and admin click-through is in
[docs/PRESENTATION_GUIDE.md](docs/PRESENTATION_GUIDE.md).

---

## Getting started (local development)

**Requirements:** Node.js 22+ and a MongoDB database (e.g. a free MongoDB Atlas cluster).

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env        # then fill in MONGODB_URI, JWT_SECRET, CLIENT_URL...
npm run seed:admin          # creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD
                            # (if that admin already exists, it RESETS its password)
npm run dev                 # http://localhost:5000  (health check: /api/health)

# 2. Frontend (in a second terminal)
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:5000/api
npm run dev                 # http://localhost:5173
```

Optional starter content (each one only ADDS data; run them only if you want sample data):

```bash
npm run seed:categories       # opportunity categories
npm run seed:documents        # starter document templates (.docx files)
npm run import:opportunities  # sample opportunities from src/seed/data
npm run import:country-guides # 7 starter country guides, added as drafts to check and publish
```

## Scripts

| Where | Command | What it does |
|---|---|---|
| backend | `npm run dev` | Start the API with auto-restart |
| backend | `npm start` | Start the API (production) |
| backend | `npm test` | Run the automated tests (in-memory database, never touches real data) |
| backend | `npm run jobs` | Run the scheduled jobs once |
| backend | `npm run cleanup:test` | List opportunities titled "(test data)"; add `-- --delete` to remove them |
| backend | `npm run migrate:deadlines` | One-off: give older date-only deadlines a time and time zone (dry run first; `-- --apply`, `-- --rollback <log>`) |
| backend | `npm run fill:after-offer` | Add the starter visa checklist, housing tips and before-you-fly lists to guides already in the database; fills only empty lists (dry run first; `-- --apply`, `-- --rollback <log>`) |
| backend | `npm run backup` | Encrypted backup of the whole database, uploads included, into `backups/` (needs `BACKUP_PASSPHRASE`). Runs weekly in GitHub Actions too: docs/DEPLOYMENT.md, "Backups" |
| backend | `npm run backup:restore -- <file>` | `--check` opens a backup and checks it is complete; without it, restores into the empty database in `RESTORE_MONGODB_URI` |
| backend | `npm run demo:live -- <--add, --add-enquiries, --publish, --unpublish or --remove>` | The presentation demo on the live site: demo students, fictional listings (hidden until published), and demo customers with a service enquiry each |
| backend | `npm run migrate:enquiries` (dry run), then `-- --apply`; undo with `-- --rollback <log>` | One-time upgrade of older service requests to enquiries with references |
| backend | `npm run cleanup:example-accounts` | List leftover test accounts (example.com emails, never admins); `-- --apply` removes them with their data, like "Delete my account" |
| backend | `npm run migrate:private-drafts` | One-off: move applicants' old drafts into private storage (dry run first) |
| backend | `npm run storage:copy-to-bucket` | Copy local upload folders into the database or the S3/R2 bucket (dry run first) |
| frontend | `npm run dev` | Start the website |
| frontend | `npm test` | Run the frontend tests (simulated browser, fake backend) |
| frontend | `npm run build` | Production build (adds the Content-Security-Policy) |
| frontend | `npm run lint` | Check the code with ESLint |
| e2e | `npm run build-site`, then `npm test` | Build the real website, then run the end-to-end tests |

## Tests

```bash
cd backend && npm test
```

The backend suite (Node's built-in test runner, supertest and mongodb-memory-server) covers:
- authentication, two-step sign-in and admin protection
- privacy between users
- uploads, private files and all three storage modes
- document requests, replies and the free first check
- the dashboard, next steps, recommendations and the applications tracker
- deadlines (time zones, reminders, the migration)
- pricing, orders, SSLCommerz payments (with a faked gateway), receipts and refunds
- the AI guide, notifications, search alerts and scheduled jobs
- password reset, email verification, account export and deletion
- start-up configuration

It uses a temporary in-memory database and temporary folders, and never reads `.env`. The first run
downloads a small MongoDB binary.

```bash
cd frontend && npm test
```

The frontend suite (Vitest, React Testing Library and jsdom) runs in a simulated browser with a fake
backend, so no server is needed. It covers:
- the student and admin pages
- the API helper (offline, error pages, expired sessions)
- English/Bangla translations, including that every key exists in both
- page titles and screen-reader announcements
- search-engine tags
- the calendar file and formatting helpers

**Accessibility:** `src/a11y.test.jsx` draws the real app on 41 pages (as a visitor, a student and an
admin) plus 7 opened dialogs and menus. It checks each with [axe-core](https://github.com/dequelabs/axe-core)
against WCAG 2.1 A/AA and best-practice rules. Colour contrast can't be measured in the simulated
browser; the end-to-end tests below do it.

```bash
cd e2e && npm install && npm run build-site && npm test
```

The end-to-end suite runs the **real website** (a production build) against the **real backend** in a
**real browser** (Edge or Chrome, found automatically; set `CHROME_PATH` to choose one), with an
in-memory database and made-up accounts. It covers:
- **Student journeys:** signing up from an opportunity, saving and tracking it; a document request with a question from the team; paying through SSLCommerz (faked inside the test); switching to Bangla.
- **Admin journeys:** signing in with two-step sign-in turned on, turning it on in Settings, and handling a Contact message.
- **Accessibility:** 24 pages in light and dark mode against WCAG 2.1 AA, **including colour contrast**.
- **Phones:** every main page fits 360px and 390px screens, and the AI chat head never covers a button.
- **The file viewer:** PDF and Word files open on screen.

It also fails on any script error or blocked request (for example by the security policy). It needs the
backend's packages installed first (`cd backend && npm install`).

Continuous integration (`.github/workflows/ci.yml`) runs all three test suites, the frontend lint and the
build on every push and pull request.

## Project structure

```
backend/
  src/
    app.js            Express app: middleware + routes (used by the server and the tests)
    server.js         start-up: settings check, database, listen, hourly jobs
    jobs.js, jobs/    the scheduled jobs (reminders, clean-up, daily check)
    config/           settings check, database connection
    models/           Mongoose models (User, Opportunity, Application, DocumentRequest, Order...)
    controllers/      request handlers
    routes/           URL -> handler mapping (admin routes are protected server-side)
    validators/       zod input rules
    middleware/       login check, uploads
    utils/            helpers (file storage, payments, AI guide, email, time zones...)
    seed/             one-off setup and migration scripts (run manually)
  tests/              automated tests
frontend/
  src/
    pages/            one file per page (admin pages in pages/admin)
    components/       shared building blocks
    context/          sign-in, language, saved items, theme, homepage content
    i18n/             English and Bangla texts
    lib/              API client, labels, helpers
    content/          fixed page content (policies, guides)
e2e/                  end-to-end tests in a real browser
docs/                 deployment guide, security notes, asset guides
```

## Deployment

The website goes on **Vercel** and the API on **Render** (`render.yaml`, `frontend/vercel.json`); the
database stays on MongoDB Atlas, which also keeps the uploaded files. Step-by-step guide:
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Security highlights

- Passwords are hashed with bcrypt. JWTs are invalidated on a password change or reset (`tokenVersion`).
- Every input is validated with zod, and query filters block MongoDB operators.
- Role checks happen on the server. Admins and staff can add two-step sign-in in Settings.
- Applicants' documents are stored privately. They are downloadable only by the owner or an admin, through 5-minute signed links.
- Rate limits on login, registration, uploads, payments, the AI guide and account recovery.
- Helmet security headers, CORS restricted to `CLIENT_URL`, and a Content-Security-Policy on the production build.
- Email links use one-time tokens; only their hashes are stored.

Details and the pre-launch checklist: [docs/GLOBENTRA_SECURITY_AND_DEPLOYMENT.md](docs/GLOBENTRA_SECURITY_AND_DEPLOYMENT.md).

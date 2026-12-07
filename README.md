# GLOBENTRA

**Your gateway to global opportunities.** GLOBENTRA helps students discover international
scholarships and programmes, prepare their application documents, track their applications,
and get guidance, all in one place.

Built with **React + Tailwind CSS** (frontend) and **Node.js + Express + MongoDB/Mongoose**
(backend), with JWT authentication and bcrypt password hashing.

---

## Features

**For students**
- **Opportunities:** search and filter published scholarships, fellowships and programmes, save favourites, and see verified official links and deadlines.
- **Country guides** (`/destinations/<country>`): what is open in each country right now, by kind, degree and funding, what closes soon, and how many listings confirm Bangladeshi applicants can apply. Built only from published listings.
- **My Dashboard:** saved deadlines, application progress, document requests, and alerts for anything waiting on you.
- **My Applications:** track every application from planning to result, with a checklist built from each opportunity's required documents.
- **Document templates:** tap any template to see its details (description, key checklist, file) and a **preview of the template itself** before downloading.
- **Document Studio:** download templates, or request a document check, correction or full draft from the team. Private uploads, replies when the team needs more information, and results that can be **viewed on screen** (PDF and Word .docx) or downloaded. "My Requests" shows what needs your action first, with a summary that doubles as a filter (Need your action · In progress · Ready).
- **About:** what GLOBENTRA is, how listings are kept trustworthy, and what it stands for.
- **Contact & policies:** a Contact page with the business details and a message form (messages go to **Admin → Messages**), plus a Privacy Policy, Terms of Service and Refund Policy written from what GLOBENTRA actually does, in English and Bangla.
- **Pricing:** a public page (in the top bar) with each service's price, urgent surcharge and what it includes, straight from the admin's price list.
- **Receipts:** every paid order has a printable receipt ("Download PDF" saves it as a PDF, in English or Bangla).
- **Orders & Payments:** pay for document services through **SSLCommerz** (card, bKash, Nagad, Rocket, bank), or the built-in simulated checkout when no payment account is set up.
- **AI Guide:** ask about scholarships, documents and applications. With `AI_PROVIDER=gemini` (Google, free tier) or `claude` (Anthropic), a live AI answers and looks facts up in GLOBENTRA's published listings and FAQs; otherwise the demo guide answers from the same data. The page says "Demo" or "Live AI · Gemini/Claude", and shows when the free limit is reached.
- **Account:** profile, password change, password reset by email, email verification, and light/dark theme.
- **Search alerts:** save an Explorer search and be told when a matching opportunity is published.
- **English and বাংলা (Bangla):** a switch in the top bar (also under Profile & settings). Every student page is translated; the admin area stays in English. The choice is saved on the account, so notifications and emails (review updates, payments, deadline reminders, new matches, verification and password reset) are written in each person's language, and common server error messages are shown in Bangla. Text typed by people (opportunity details, feedback) is shown as written, and the demo AI guide answers in English.

**Adding or translating text (developers):** student-facing text lives in `frontend/src/i18n/en.js` and
`bn.js` under the same key. In a component: `const { t } = useLanguage();` then `t("nav.signIn")`
(values: `t("explore.pageOf", { page, pages })`). A test fails if a key is missing in Bangla or the
`{placeholders}` differ. Text typed by admins (opportunity details, homepage editor) stays as written.

**For admins**
- Dashboard with real statistics; users (activate/deactivate); opportunities; categories; homepage content; FAQs & guidance.
- Document templates and the review queue (status, score, checklist, feedback, returned file); applicants' files open on screen with **View**, and tapping a template shows its details and preview (with Edit).
- Pricing and orders (refunds); **Email** (how emails are sent, a test email, and the test inbox in test mode).
- **Daily check** (automatic): official links are checked and long-expired listings archived; admins are told when something needs them.
- **Two-step sign-in** for admins (authenticator app codes and recovery codes), with a reminder on the dashboard until it is on.
- **Site & contact info** (business name, email, phone, address: shown on the Contact page, footer and policies) and **Messages** from the Contact page.

## Demo modes (no external services needed)

| Part | Setting | Default | What it does |
|---|---|---|---|
| Payments | `PAYMENT_PROVIDER` | `sandbox` | Simulated checkout with "success / fail" buttons. No real money and no card fields. Set `sslcommerz` (plus the store id and password) for real payments: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), step 8. |
| AI guide | `AI_PROVIDER` | `mock` | Rule-based guide using published opportunities, FAQs and fixed guidance, labelled "Demo". Set `gemini` (plus `GEMINI_API_KEY`, free tier) or `claude` (plus `ANTHROPIC_API_KEY`) for the live AI guide: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), step 10. |
| Email | `EMAIL_PROVIDER` | `mock` | Emails are not sent; they appear in **Admin → Email** (not available in production). Set `brevo` (plus `BREVO_API_KEY` and `EMAIL_FROM`) to send real emails: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), step 9. |

The server prints the active modes when it starts. Setting a real provider name before it is
implemented makes that feature refuse clearly (it never pretends). See
[docs/GLOBENTRA_SECURITY_AND_DEPLOYMENT.md](docs/GLOBENTRA_SECURITY_AND_DEPLOYMENT.md).

---

## Getting started (local development)

**Requirements:** Node.js 20+ and a MongoDB database (e.g. a free MongoDB Atlas cluster).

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
npm run seed:categories      # opportunity categories
npm run seed:documents       # starter document templates (.docx files)
npm run import:opportunities # sample opportunities from src/seed/data
npm run import:country-guides # 7 starter country guides, added as drafts to check and publish
```

## Scripts

| Where | Command | What it does |
|---|---|---|
| backend | `npm run dev` | Start the API with auto-restart |
| backend | `npm start` | Start the API (production) |
| backend | `npm test` | Run the automated tests (in-memory database, never touches real data) |
| frontend | `npm run dev` | Start the website |
| frontend | `npm test` | Run the frontend tests (simulated browser, fake backend) |
| frontend | `npm run build` | Production build (adds the Content-Security-Policy) |
| frontend | `npm run lint` | Check the code with ESLint |

## Tests

```bash
cd backend && npm test
```

The backend suite (Node's built-in test runner, supertest and mongodb-memory-server) covers:
- authentication and admin protection
- privacy between users
- uploads and private files
- document requests and replies
- the dashboard and applications tracker
- pricing, orders and the sandbox checkout
- the AI guide, password reset and email verification
- start-up configuration

It uses a temporary in-memory database and temporary folders, and never reads `.env`.
The first run downloads a small MongoDB binary.

```bash
cd frontend && npm test
```

The frontend suite (Vitest, React Testing Library and jsdom) runs in a simulated browser with a fake
backend, so no server is needed. It covers:
- the API helper (offline, error pages, expired sessions)
- signing in and protected pages
- the request form's prices, urgent option and checkout redirect
- the notification bell
- the sandbox checkout (no card fields)
- the dashboard banners
- the applications tracker
- formatting helpers

**Accessibility:** `src/a11y.test.jsx` draws the real app on 26 pages (as a visitor, a student and an admin) plus 6
opened dialogs and menus, and checks each with [axe-core](https://github.com/dequelabs/axe-core) against WCAG 2.1 A/AA
and best-practice rules. Colour contrast can't be measured in the simulated browser; the end-to-end tests below do it.

```bash
cd e2e && npm install && npm run build-site && npm test
```

The end-to-end suite runs the **real website** (a production build) against the **real backend** in a **real browser**
(Edge or Chrome, found automatically; set `CHROME_PATH` to choose one), with an in-memory database and made-up accounts.
It follows a student through signing up, saving and tracking an opportunity, a document request with a question from
the team, the sandbox checkout and switching to Bangla, signs an admin in, and checks 15 pages in light and dark mode
against WCAG 2.1 AA **including colour contrast**. It also fails on any script error or blocked request (for example
by the security policy). It needs the backend's packages installed first (`cd backend && npm install`).

Continuous integration (`.github/workflows/ci.yml`) runs all three test suites, the frontend lint and the build on every push and pull request.

## Project structure

```
backend/
  src/
    app.js            Express app: middleware + routes (used by the server and the tests)
    server.js         start-up: settings check, database, listen, cleanup job
    config/           settings check, database connection
    models/           Mongoose models (User, Opportunity, DocumentRequest, Application, Order...)
    controllers/      request handlers
    routes/           URL -> handler mapping (admin routes are protected server-side)
    validators/       zod input rules
    middleware/       login check, uploads
    utils/            helpers (files, payments, AI guide, email...)
    seed/             one-off setup scripts (run manually)
  tests/              automated tests
frontend/
  src/
    pages/            one file per page (admin pages in pages/admin)
    components/       shared building blocks
    context/          auth, saved items, theme, homepage content
    lib/              API client, labels, helpers
docs/                 security & deployment notes, asset guides
```

## Deployment

The website goes on **Vercel** and the API on **Render** (`render.yaml`, `frontend/vercel.json`); the
database stays on MongoDB Atlas. Step-by-step guide: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Security highlights

- Passwords are hashed with bcrypt. JWTs are invalidated on a password change or reset (`tokenVersion`).
- Every input is validated with zod, and query filters block MongoDB operators.
- Role checks happen on the server.
- Applicants' documents are stored privately and downloadable only by the owner or an admin.
- Rate limits on login, registration, uploads, payments, the AI guide and account recovery.
- Helmet security headers, CORS restricted to `CLIENT_URL`, and a Content-Security-Policy on the production build.
- Email links use one-time tokens; only their hashes are stored.

Details and the pre-launch checklist: [docs/GLOBENTRA_SECURITY_AND_DEPLOYMENT.md](docs/GLOBENTRA_SECURITY_AND_DEPLOYMENT.md).

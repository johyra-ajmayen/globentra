# GLOBENTRA status matrix

Audit of the repository against `CLAUDE.md` (the all-audience, six-service direction), made on
15 December 2026 from the code on `main`. The code is the source of truth; where the README says
something different, that is noted. "Done" items are marked as the work progresses.

Legend: ✅ in place · 🟡 partly in place · ❌ missing

| Area | Existing implementation | Gap for the all-audience GLOBENTRA direction | Recommended action |
|---|---|---|---|
| Brand and homepage | 🟡 Hero, "how it works", opportunities, destinations, AI guide, documents, a 5-card "Help for every step abroad" section with 3D art, final CTA. Light/dark mode. | The hero is study-only ("Discover international scholarships…"). Study abroad is not one of the service cards, and the services section sits near the bottom. | Make the hero all-audience with the free-to-ask and 2-working-day promise; show all **six** pillars right after the hero, study abroad as one of them. |
| Navigation and information architecture | 🟡 Top bar: Explore, Templates, Pricing, Community, Services. User menu grouped around studying. | No "free enquiry" action; customer menu has no "My enquiries". | Add "Ask for free help" and "My enquiries"; keep study links under a study group. |
| Study abroad | ✅ Opportunities, filters, Bangladesh time deadlines, saved, alerts, recommendations, applications tracker with checklists, document studio, interview practice, cost planner, consultations, demo university portal. | Not presented as one of six services. | Present it as the sixth pillar; no feature changes needed. |
| Medical treatment abroad | 🟡 Service page (what we help with, get-ready list, safety and emergency tip, FAQs), 4 published options with estimated BDT costs, free request form. | A request is one-off: no reference, no status for the customer, no follow-up questions, no proposal or decision. | Build the shared **enquiry case** (below); medical demo scenario. |
| Travel and tourism | 🟡 Same as medical; 5 options. | Same. Dates, travellers and budget are free text only. | Enquiry case; ask dates, travellers and budget; travel demo scenario. |
| Overseas jobs | 🟡 Same; 5 options incl. "Check a job offer before you pay" (free). Fraud warnings. | Same. No listings of real vacancies (on purpose: none are invented). | Enquiry case; jobs demo scenario with a clearly labelled DEMO listing check. |
| Academic careers | 🟡 Same; 4 options; links to fellowships in Explore. | Same. | Enquiry case; academic demo scenario. |
| Relocation and family | 🟡 Same; 5 options. | Same. No "who is moving" question. | Enquiry case; relocation demo scenario with a checklist and illustrative costs. |
| Customer account/dashboard | 🟡 Dashboard, notifications, settings, data export and deletion, support tickets. After sign-up a (skippable) study profile. | Dashboard and wording assume a student; service requests are not linked to the account at all. | "My enquiries" list and case page; dashboard panel; enquiries made before signing up are linked once the email is verified. |
| Enquiry/case management | ❌ `ServiceInterest`: one row per email per service, status "new"/"contacted", no reference, no history, no messages, no notes, no quote. | Everything in CLAUDE.md §3 "Service enquiry lifecycle". | Extend the existing model (keeps live data): reference ID, full status list with history, customer messages, private internal notes, next step, estimate/quote with accept/decline, assigned admin, notifications and audit. Guarded migration for existing rows. |
| Staff/admin workflows | 🟡 Admin area with required two-step sign-in, real statistics, users, content, document review, orders, messages, email, activity log, service requests list and options. Only two roles: applicant, admin. | No case page, no assignment, no internal notes, no overdue indicators. Separate staff roles do not exist. | Admin case page (status with reason, messages, notes, quote, assignment to an admin, overdue against the 2-working-day target). **Staff roles need the owner's approval** (not started). |
| AI assistant | 🟡 Demo (rule-based) and live (Gemini/Claude/OpenAI) modes, clearly labelled; grounded in published listings and FAQs. | Scope is study-only (greeting and fallbacks talk only about scholarships). | Teach it the six services, where to ask, and how to track an enquiry; keep the no-diagnosis/no-guarantee rules. |
| Pricing/orders/payments | ✅ Price list, orders, receipts, refunds, sandbox and SSLCommerz. | Orders exist only for document services. A service quote cannot be paid. | Done: accepting an enquiry estimate creates an order for that amount; paid/refunded shows on the enquiry. |
| English/Bangla localization | ✅ All customer pages; tests check every key exists in both; emails and notifications in the person's language. | New enquiry pages must follow. | Keep the rule: every customer text in `en.js` and `bn.js`. |
| Bangladesh-specific content | ✅ Asia/Dhaka times, taka with lakh grouping, +880 hint, BOESL/BMET, Bangla service options. | Working-day calendar (holidays) is not defined. | Show the reply target as "aim: 2 working days"; **holiday calendar needs the owner**. |
| Demo data and presentation journeys | 🟡 `demo:live` (4 students, fictional listings, demo portal), `community:sample`, `services:sample`. | No demo for the five non-study services; no presentation guide. | Extend `demo:live` with five fictional enquiry scenarios at different stages; write `docs/PRESENTATION_GUIDE.md`. |
| Security/privacy/accessibility | ✅ Server-side role checks, private files with 5-minute signed links, rate limits, CSP, two-step admin sign-in, axe tests (41 pages) and e2e contrast tests. | New case data (medical details) must be private to its owner and admins. | Owner-only case endpoints, cross-user tests, internal notes never sent to customers. |
| Tests/deployment/documentation | ✅ Backend (node:test, in-memory DB), frontend (Vitest), e2e (real browser), CI on every push, Vercel + Render. | README describes a student product. | Update README and add the presentation guide as features land. |

## Order of work

Chosen by dependency and presentation impact:

1. **Enquiry case foundation** (backend): reference, statuses and history, messages and internal
   notes, next step, quote and decision, linking to accounts, notifications, audit, migration.
2. **Admin case page** on top of Admin → Service requests.
3. **Customer "My enquiries"** list and case page, confirmation with the reference, dashboard panel.
4. **Homepage**: all-audience hero and six equal pillars.
5. **Demo scenarios** for the five non-study services, and the **presentation guide**.
6. **AI assistant** for all six services.
7. Later: paying an accepted quote; staff roles (owner decision); holiday calendar (owner decision).

## Progress (15 December 2026)

- [x] 1. Enquiry case foundation (backend), with tests and the live migration.
- [x] 2. Admin case page (Admin → Service requests).
- [x] 3. Customer "My enquiries", reference on the confirmation, service questions on the form, dashboard panel.
- [x] 4. Homepage: all-audience hero, six equal services right under it.
- [x] 5. Demo customers and enquiries for the five services; `docs/PRESENTATION_GUIDE.md`.
- [x] 6. AI guide for all six services (demo and live), with emergency, jobs-fraud and legal-limit rules.
- [x] 7a. Paying an accepted estimate through the existing orders (sandbox/SSLCommerz), with refunds shown on the enquiry.
- [x] 7b. Private files on enquiry messages (customer and team), signed links, removed with the enquiry or the account.
- [x] 7c. Universal account: "What do you need help with?" after sign-up (six services); the study profile only for Study abroad; a services-first dashboard; "Member" instead of "Applicant"; README rewritten for six services.
- [x] 7e. Homepage destinations by kind (opportunity types and the five services) with counts; service pages filter options by search, country (also from a link), budget and sort.
- [x] 7g. Country pages (`/destinations/<country>`) hold everything in a country: study and research listings and the five services' options, with photos, one filter row and a free "Ask about this" link. The homepage lists countries; its separate opportunities section moved into them. Every page is checked in a real browser (`e2e/tests/tap-and-overlap-phone.test.js` and `-desktop.test.js`): buttons and links work wherever they are tapped and no text overlaps, in English and Bangla, on phones and desktops, admin pages included.
- [x] 7f. More real content: 16 fellowships, exchanges, courses, events and programmes as unverified drafts (`npm run import:opportunities -- <file>`); 21 more service options in English and Bangla, priced "Ask us" (`npm run services:sample -- --more`, done on the live site 15 December 2026).
- [ ] 7d. Staff roles and the holiday calendar: waiting for owner decisions.

## Decisions that need the owner

- Separate staff roles (for example a medical-team account that sees only medical cases).
- The business calendar for "2 working days" (weekly days off and public holidays).
- ~~Running the enquiry migration on the live database~~: done on 15 December 2026 (no older requests needed upgrading; the old one-request-per-email index was removed).
- Reviewing and publishing the 16 imported drafts (Admin → Opportunities): six are marked "Needs verification" for Bangladesh eligibility.
- Adding the presentation demo to the live database (`npm run demo:live -- --add`, needs `DEMO_PASSWORD`).

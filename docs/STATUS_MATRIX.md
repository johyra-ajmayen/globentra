# GLOBENTRA status matrix

First audit of the repository against `CLAUDE.md` (the all-audience, six-service direction) on
15 December 2026; the table below is the state on **19 December 2026**, checked against the code on
`main`. The code is the source of truth. The first audit's gaps and the order they were closed in
are kept further down.

Legend: ✅ in place · 🟡 partly in place · ❌ missing

| Area | Current implementation | Remaining gap | Next action |
|---|---|---|---|
| Brand and homepage | ✅ All-audience hero with the free-to-ask and 2-working-day promise; six equal services right under it; countries by kind; AI guide; light and dark mode. | None known. | Keep new sections to the shared design tokens; dark mode is checked by the browser tests (text and icons). |
| Navigation and information architecture | ✅ Top bar: Services first, then Explore, Templates, Pricing, Community; a "Free help" button to the free enquiry form (also first in the phone menu); "My enquiries" in the member menu; countries page. | None known. | — |
| Study abroad | ✅ Opportunities, filters, Bangladesh-time deadlines, saved, alerts, recommendations, applications with checklists, Document Studio, interview practice, cost planner, consultations, demo university portal. | 16 imported drafts are unpublished (owner review). | Owner: review and publish in Admin → Opportunities. |
| Medical, travel, jobs, academic, relocation | ✅ Service pages with options, estimated BDT costs, filters, service-specific questions, free enquiry with a reference, case tracking, messages, private files, estimates to accept or decline, payment of an accepted estimate. | No real vacancies, hospitals or employers are listed (on purpose: nothing is invented). | Add verified options only, with sources and dates. |
| Customer account/dashboard | ✅ "What do you need help with?" after sign-up; services-first dashboard; My enquiries; notifications; settings, data export and deletion; Sign in with Google; Forgot password from the sign-in page. | None known. | — |
| Enquiry/case management | ✅ References, full status list with history, customer messages, private internal notes, next step, estimate with decision, assignment, notifications, audit log; overdue counted in working days (Sun–Thu, minus national holidays and the holidays an admin adds). | — | Admin: add each year's moving holidays (Eid, Puja…) in Site & contact info. |
| Staff/admin workflows | ✅ Admin case page, filters, overdue list; staff accounts limited to chosen services (server-checked), set in Admin → Users; the team is emailed about new enquiries, replies, estimate decisions and cancellations of their services (no private details in the email). | — | — |
| AI assistant | ✅ Demo and live modes, clearly labelled; all six services; emergency, job-fraud and legal-limit rules; grounded in published listings and FAQs. | — | — |
| Pricing/orders/payments | ✅ Price list, orders, receipts; payments through SSLCommerz (test store) after the customer accepts the Refund Policy; refunds in steps (request → admin approves → money sent in SSLCommerz → recorded with its reference); accepted enquiry estimates can be paid; **Apply and pay** from Pricing (study abroad and the five services): a detailed form, document uploads, a tracking number, an invoice before paying, customer stages, finished documents to download, a second open request for the same service refused, an admin "Check with SSLCommerz" for unpaid orders. | — | — |
| Email | ✅ Real email from a Gmail account through the Gmail API (works on Render's free plan); Admin → Email shows the sender, a test button and the recently sent emails. | About 500 emails a day (Gmail limit). | — |
| English/Bangla localization | ✅ All customer pages, emails and notifications; tests check that every key exists in both. | — | Keep the rule: every customer text in `en.js` and `bn.js`. |
| Bangladesh-specific content | ✅ Asia/Dhaka times, taka with lakh grouping, +880 numbers, BOESL/BMET, Bangla service options, Sunday–Thursday working week with Bangladesh holidays. | — | — |
| Demo data and presentation journeys | ✅ `demo:live` with students, five service scenarios and a staff member; `docs/PRESENTATION_GUIDE.md`. | — | Publish the fictional listings just before presenting; unpublish after. |
| Security/privacy/accessibility | ✅ Server-side role checks, private files with signed links, rate limits, CSP (only Google's sign-in addresses added); axe and icon-contrast checks in a real browser on every listed page, light and dark. | — | — |
| Tests/deployment/documentation | ✅ Backend (node:test), frontend (Vitest), e2e (real browser), CI on every push; Vercel + Render + Atlas; README, deployment, security and presentation guides. | — | — |

## First audit (15 December 2026)

The gaps found then: a study-only hero, no free-enquiry action or "My enquiries", one-off service
requests without references or follow-up, no admin case page, a study-only AI guide, no demo for the
five other services. All were closed in the order below.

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

## Progress (updated 19 December 2026)

- [x] 1. Enquiry case foundation (backend), with tests and the live migration.
- [x] 2. Admin case page (Admin → Service requests).
- [x] 3. Customer "My enquiries", reference on the confirmation, service questions on the form, dashboard panel.
- [x] 4. Homepage: all-audience hero, six equal services right under it.
- [x] 5. Demo customers and enquiries for the five services; `docs/PRESENTATION_GUIDE.md`.
- [x] 6. AI guide for all six services (demo and live), with emergency, jobs-fraud and legal-limit rules.
- [x] 7a. Paying an accepted estimate through the existing orders (SSLCommerz), with refunds shown on the enquiry.
- [x] 7b. Private files on enquiry messages (customer and team), signed links, removed with the enquiry or the account.
- [x] 7c. Universal account: "What do you need help with?" after sign-up (six services); the study profile only for Study abroad; a services-first dashboard; "Member" instead of "Applicant"; README rewritten for six services.
- [x] 7e. Homepage destinations by kind (opportunity types and the five services) with counts; service pages filter options by search, country (also from a link), budget and sort.
- [x] 7g. Country pages (`/destinations/<country>`) hold everything in a country: study and research listings and the five services' options, with photos, one filter row and a free "Ask about this" link. The homepage lists countries; its separate opportunities section moved into them. Every page is checked in a real browser (`e2e/tests/tap-and-overlap-phone.test.js` and `-desktop.test.js`): buttons and links work wherever they are tapped and no text overlaps, in English and Bangla, on phones and desktops, admin pages included.
- [x] 7f. More real content: 16 fellowships, exchanges, courses, events and programmes as unverified drafts (`npm run import:opportunities -- <file>`); 21 more service options in English and Bangla, priced "Ask us" (`npm run services:sample -- --more`, done on the live site 15 December 2026).
- [x] 8. Real email through Gmail (Brevo/Mailjet removed); admin email alerts; Sign in with Google live; Forgot password on the sign-in page; dark-mode icon fixes with an icon-contrast browser check; "Free help" in the top bar.
- [x] 7d. Staff roles (team members limited to chosen services) and the Bangladesh working-day calendar.

## Decisions that need the owner

- ~~Separate staff roles~~: decided 19 December 2026: staff accounts limited to chosen services.
- ~~The business calendar for "2 working days"~~: decided 19 December 2026: Sunday to Thursday, minus Bangladesh public holidays.
- ~~Running the enquiry migration on the live database~~: done on 15 December 2026 (no older requests needed upgrading; the old one-request-per-email index was removed).
- Reviewing and publishing the 16 imported drafts (Admin → Opportunities): six are marked "Needs verification" for Bangladesh eligibility.
- Adding the presentation demo to the live database (`npm run demo:live -- --add`, needs `DEMO_PASSWORD`).

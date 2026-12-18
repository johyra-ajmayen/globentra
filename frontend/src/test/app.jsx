// Draws the REAL app (all providers, routes, navbar, footer) with a fake backend and realistic data.
// Shared by the accessibility tests and the navigation tests.
import { render, waitFor } from "@testing-library/react";
import { expect } from "vitest";
import { MemoryRouter } from "react-router";
import App from "../App";
import { AuthProvider } from "../context/AuthContext";
import { ThemeProvider } from "../context/ThemeContext";
import { SavedProvider } from "../context/SavedContext";
import { HomepageProvider } from "../context/HomepageProvider";
import { LanguageProvider } from "../context/LanguageContext";
import { fakeBackend } from "./utils";

const now = new Date().toISOString();
const soon = new Date(Date.now() + 20 * 86400000).toISOString();

export const student = { id: "u1", fullName: "Amina Rahman", email: "amina@test.local", role: "applicant", emailVerified: false };
export const admin = { id: "a1", fullName: "Rahim Admin", email: "admin@test.local", role: "admin", emailVerified: true, twoFactorEnabled: true };

export const opportunity = {
  _id: "o1", title: "DAAD Master Scholarship", type: "scholarship", country: "Germany", organization: "DAAD",
  location: "Berlin", degreeLevels: ["master"], subjects: ["Engineering"], fundingType: "fully-funded",
  fundingDetails: "Monthly stipend.", description: "A fully funded master's scholarship for testing accessibility.",
  eligibility: "Graduates from developing countries.", requiredDocuments: ["CV", "Statement of purpose"],
  applicationProcess: "Apply online.", deadline: soon, importantDates: [], officialLink: "https://www.daad.de/example",
  sourceLinks: [{ label: "DAAD", url: "https://www.daad.de" }], categories: ["scholarships"], image: "",
  bangladeshEligibility: { status: "confirmed", note: "Open to Bangladesh." }, verified: true, lastVerifiedAt: now,
  status: "published", createdAt: now, updatedAt: now,
};
// The business details (Admin -> Site & contact info) and one Contact page message (Module 31).
const siteInfo = {
  operatorName: "GLOBENTRA Education Services", email: "support@globentra.example", phone: "+880 1700-000000",
  address: "House 1, Road 2, Dhanmondi, Dhaka 1205", officeHours: "Sun–Thu, 10am–6pm", tradeLicense: "", facebookUrl: "", linkedinUrl: "",
};
const contactMessage = {
  _id: "m1", name: "Amina Rahman", email: "amina@example.org", subject: "Question about SOP review",
  message: "How long does a review take?", status: "new", language: "en", createdAt: now,
};
const template = {
  _id: "t1", title: "Academic CV Template", description: "A clean CV.", documentType: "cv", purpose: "scholarship",
  category: "CV & Resume", versionLabel: "2026 Edition", guidelines: ["Use reverse chronological order"],
  fileUrl: "/uploads/cv.docx", fileName: "cv.docx", fileSize: 20480, isActive: true, isFeatured: true, updatedAt: now,
};
const docRequest = {
  _id: "r1", title: "My Harvard SOP", serviceType: "check", documentType: "sop", purpose: "masters", status: "needs-info",
  priority: "normal", paymentStatus: "not-required", userNotes: "Please check.", adminFeedback: "Add more detail about your goals.",
  userFile: { fileUrl: "/private/x.pdf", fileName: "sop.pdf", fileSize: 1000, fileType: "application/pdf" },
  correctedFile: null, checklist: [{ label: "Clear structure", passed: true, note: "" }], replies: [], score: 70,
  user: { _id: "u1", fullName: "Amina Rahman", email: "amina@test.local" }, createdAt: now, updatedAt: now,
};
// "After your offer" (task 14) for the same application, once it has an offer.
export const afterOffer = {
  application: { _id: "ap1", title: "DAAD Master Scholarship", organization: "DAAD", country: "Germany", status: "offer" },
  guide: { country: "Germany", checkedAt: "2026-11-01T00:00:00.000Z", sources: [{ label: "Federal Foreign Office", url: "https://www.auswaertiges-amt.de/" }] },
  sections: [
    { key: "visa", kind: "checklist", source: "country", items: [
      { id: "visa-aaaaaaaaaa", en: "Open a blocked account", bn: "ব্লকড অ্যাকাউন্ট খুলুন", done: true },
      { id: "visa-bbbbbbbbbb", en: "Book a visa appointment", bn: "", done: false },
    ] },
    { key: "housing", kind: "tips", source: "general", items: [
      { id: "housing-cccccccccc", en: "Apply for university housing early", bn: "আগেভাগে বিশ্ববিদ্যালয়ের আবাসনের জন্য আবেদন করুন", done: false },
    ] },
    { key: "departure", kind: "checklist", source: "general", items: [
      { id: "departure-dddddddddd", en: "Book your flight", bn: "ফ্লাইট বুক করুন", done: false },
    ] },
  ],
  progress: { done: 1, total: 3 },
};

const application = {
  _id: "ap1", title: "DAAD Master Scholarship", status: "preparing", organization: "DAAD", country: "Germany",
  deadline: soon, link: "https://www.daad.de/example", notes: "", opportunity: "o1", submittedAt: null,
  checklist: [{ label: "CV", done: true }, { label: "SOP", done: false }], createdAt: now, updatedAt: now,
};
const order = {
  _id: "o1", itemTitle: "Document Check: My Harvard SOP", status: "pending", baseAmount: 500, surchargeAmount: 0,
  amount: 500, currency: "BDT", createdAt: now, paymentRef: "", attempts: 0, documentRequest: { _id: "r1", title: "My Harvard SOP" },
  user: { _id: "u1", fullName: "Amina Rahman", email: "amina@test.local" },
};
const savedSearch = { _id: "s1", name: "Fully funded · Master's · Germany", filters: { funding: "fully-funded", degree: "master", country: "Germany" }, alertsEnabled: true, lastMatchedAt: null, createdAt: now };
const brokenLink = { status: "broken", httpStatus: 404, finalUrl: "https://www.daad.de/example", note: "The page was not found. It may have been removed or moved.", checkedAt: now };
const notification = { _id: "n1", type: "request-status", title: "We need more information: My Harvard SOP", message: "Please reply.", link: "/document-studio?tab=requests", readAt: null, createdAt: now };

// Community (Phase 3, task 15): one published question with one answer from an alumna.
export const communityPost = {
  _id: "cp1", kind: "question", title: "How long did the German visa take?", country: "Germany", programme: "",
  body: "I got my admission letter.\nHow many weeks did the student visa take for you in Dhaka?",
  author: { name: "Amina R.", alumniOf: "" }, publishedAt: now,
};
export const communityAnswer = { _id: "ca1", body: "About five weeks. Book the appointment early.", author: { name: "Karim H.", alumniOf: "Germany" }, publishedAt: now };

// Cost planner (Phase 5): Germany's published figures.
export const costGuide = {
  country: "Germany", costCurrency: "EUR", tuitionFrom: 0, tuitionTo: 3000, livingPerYear: 11904, checkedAt: now,
  oneTimeCosts: [
    { labelEn: "Visa fee", labelBn: "ভিসা ফি", amount: 75, currency: "EUR", proofOfFunds: false },
    { labelEn: "Flight from Dhaka", labelBn: "ঢাকা থেকে বিমান ভাড়া", amount: 90000, currency: "BDT", proofOfFunds: false },
    { labelEn: "Blocked account", labelBn: "ব্লকড অ্যাকাউন্ট", amount: 11904, currency: "EUR", proofOfFunds: true },
  ],
  sources: [{ label: "DAAD", url: "https://www.daad.de/en/" }],
};

// Phase 5: visa interview practice questions (as the student page gets them: no keywords).
export const interviewQuestions = [
  { key: "general-why-country", country: "", topic: "purpose", textEn: "Why do you want to study in {country}?", textBn: "আপনি কেন {country}-এ পড়তে চান?", points: [{ en: "A real reason linked to your subject", bn: "আপনার বিষয়ের সাথে যুক্ত একটি সত্যিকারের কারণ" }] },
  { key: "general-funding", country: "", topic: "funding", textEn: "How will you pay for your studies and living costs?", textBn: "পড়াশোনা ও থাকার খরচ আপনি কীভাবে দেবেন?", points: [{ en: "Who pays, and how much", bn: "কে খরচ দেবেন, আর কত" }] },
  { key: "de-blocked-account", country: "Germany", topic: "funding", textEn: "How will you cover your living costs in Germany?", textBn: "জার্মানিতে থাকার খরচ কীভাবে চালাবেন?", points: [{ en: "Your blocked account or other proof", bn: "আপনার ব্লকড অ্যাকাউন্ট বা অন্য প্রমাণ" }] },
  { key: "general-after", country: "", topic: "plans", textEn: "What will you do after you finish your studies?", textBn: "পড়াশোনা শেষে আপনি কী করবেন?", points: [{ en: "Your plan to come back to Bangladesh", bn: "বাংলাদেশে ফিরে আসার পরিকল্পনা" }] },
];
// Phase 5: a support ticket the team answered (as the student sees it: the team is "GLOBENTRA team").
export const supportTicket = {
  _id: "st1", number: 1001, subject: "Payment went through but order still pending", category: "payment", status: "answered",
  link: { kind: "order", id: "o1", label: "Document Check: My SOP" }, createdAt: now, lastMessageAt: now, closedAt: null,
  messages: [
    { _id: "m1", from: "student", authorName: "Amina Rahman", body: "I paid with bKash an hour ago.", createdAt: now, attachment: { fileName: "receipt.png", fileSize: 120000, fileType: "image/png" } },
    { _id: "m2", from: "team", authorName: "GLOBENTRA team", body: "We found your payment and marked the order as paid.", createdAt: now, attachment: null },
  ],
};
const ticketSummary = (t) => ({ _id: t._id, number: t.number, subject: t.subject, category: t.category, status: t.status, link: t.link, lastMessageAt: t.lastMessageAt, createdAt: t.createdAt, messageCount: t.messages.length, lastFrom: t.messages.at(-1).from });

const interviewCountries = ["United Kingdom", "United States", "Canada", "Australia", "Germany", "Japan", "Malaysia"];

// The student's own travel enquiry (My enquiries), with an estimate waiting for a decision (made up).
export const myEnquiry = {
  reference: "TRV-1002", service: "travel", status: "awaiting-decision", name: "Amina Rahman", email: "amina@test.local", phone: "", contactBy: "email",
  country: "Thailand", option: "", message: "A family trip to Bangkok in December", language: "en",
  details: { dates: "20-27 December", travellers: "2 adults, 1 child" },
  timeline: [{ status: "new", at: "2026-12-01T04:00:00Z" }, { status: "awaiting-decision", at: "2026-12-02T05:00:00Z" }],
  messages: [
    { _id: "em0", from: "team", auto: true, body: "Thank you. Your request TRV-1002 has reached our travel team.", createdAt: "2026-12-01T04:00:00Z" },
    { _id: "em1", from: "team", body: "Here is a 7-day plan with hotels near the river.", createdAt: "2026-12-02T05:00:00Z" },
  ],
  journey: { cancelled: false, steps: [
    { key: "received", state: "done", at: "2026-12-01T04:00:00Z", expected: null },
    { key: "reply", state: "done", at: "2026-12-02T05:00:00Z", expected: null },
    { key: "options", state: "done", at: "2026-12-02T05:00:00Z", expected: null },
    { key: "decision", state: "current", at: null, expected: null },
    { key: "work", state: "upcoming", at: null, expected: null },
    { key: "done", state: "upcoming", at: null, expected: null },
  ] },
  checklistDone: [2],
  nextStep: "Please look at the estimate and tell us if it suits you.",
  quote: { title: "Bangkok family itinerary", amount: 8000, kind: "estimate", includes: ["Day-by-day plan", "Hotel shortlist"], excludes: ["Flights", "Hotel bills"], note: "", validUntil: "2099-01-31T17:59:59Z", status: "proposed" },
  replyDueAt: "2026-12-03T04:00:00Z", firstReplyAt: "2026-12-02T05:00:00Z", needsAction: true, demo: false,
  createdAt: "2026-12-01T04:00:00Z", lastActivityAt: "2026-12-02T05:00:00Z",
};
export const servicePackage = {
  _id: "pk1", service: "travel", title: "Complete trip planner", price: 3000, separateTotal: 3700, sortOrder: 1, status: "published",
  summary: "A day-by-day plan, flight and hotel options and a visa document check.", duration: "About 3 working days", tag: "Popular with families",
  parts: [{ name: "Day-by-day itinerary", price: 1200 }, { name: "Flight and hotel options", price: 1000 }, { name: "Visa document check", price: 1200 }, { name: "Insurance guidance", price: 300 }],
  excludes: ["Visa fees, flights and hotels"],
  bn: { title: "সম্পূর্ণ ভ্রমণ পরিকল্পনা", summary: "দিনভিত্তিক পরিকল্পনা।", parts: ["দিনভিত্তিক ভ্রমণসূচি", "বিমান ও হোটেলের বিকল্প", "ভিসার কাগজপত্র যাচাই", "বিমা পরামর্শ"], excludes: ["ভিসা ফি, বিমান ভাড়া ও হোটেল"], duration: "প্রায় ৩ কর্মদিবস", tag: "" },
};
const myEnquirySummary = {
  reference: "TRV-1002", service: "travel", status: "awaiting-decision", option: "", message: myEnquiry.message, nextStep: myEnquiry.nextStep, needsAction: true,
  quote: { status: "proposed", amount: 8000, title: "Bangkok family itinerary" }, demo: false, createdAt: myEnquiry.createdAt, lastActivityAt: myEnquiry.lastActivityAt,
};

const commonRoutes = {
  "GET /homepage": { body: { published: false, homepage: null } },
  "GET /saved/ids": { body: { ids: [] } },
  "GET /saved": { body: { opportunities: [opportunity] } },
  "GET /notifications/unread-count": { body: { unreadCount: 1 } },
  "GET /notifications": { body: { notifications: [notification], unreadCount: 1 } },
  "GET /notifications/preferences": { body: { emailNotifications: true } },
  "GET /opportunities/filters": { body: { countries: ["Germany", "Japan"], destinations: [{ country: "Germany", total: 2, types: { scholarship: 1, fellowship: 1 } }, { country: "Japan", total: 1, types: { exchange: 1 } }] } },
  "GET /categories": { body: { categories: [{ _id: "c1", slug: "scholarships", name: "Scholarships", kind: "category", icon: "graduation-cap", order: 1 }] } },
  "GET /opportunities": { body: { opportunities: [opportunity], total: 1, page: 1, pages: 1 } },
  "GET /opportunities/o1": { body: { opportunity } },
  "GET /documents": { body: { documents: [template] } },
  "GET /guidance": { body: { entries: [{ _id: "g1", title: "Can I apply without GRE?", body: "Many programmes don't need it.", kind: "faq", category: "Admissions", order: 1, updatedAt: now }] } },
  "GET /auth/email-status": { body: { mode: "mock", devInbox: true } },
  "GET /services/packages": { body: { packages: [servicePackage] } },
  "GET /assistant/status": { body: { mode: "mock", demo: true, available: true } },
  "GET /site-info": { body: { info: siteInfo, complete: true } },
  "GET /pricing": { body: { prices: [{ serviceType: "check", amount: 500, urgentSurcharge: 0, currency: "BDT" }], testMode: true } },
  "GET /account/study-profile": { body: { profile: { currentLevel: "bachelor-done", backgroundSubject: "", degree: "master", fields: ["Computer Science"], countries: ["Germany"], ieltsScore: 6.5, englishTest: "ielts", englishScore: 6.5, cgpa: null, cgpaScale: 4, budgetBdt: null, funding: "fully-funded", onboardedAt: now, updatedAt: now }, complete: true, status: { done: false, missing: ["backgroundSubject", "cgpa"] } } },
  "GET /account/recommendations": { body: { profileSet: true, recommendations: [{ _id: "o1", title: "DAAD Master Scholarship", organization: "DAAD", country: "Germany", type: "scholarship", fundingType: "fully-funded", deadline: soon, reasons: [{ key: "field", value: "Computer Science" }, { key: "degree", value: "master" }, { key: "country", value: "Germany" }, { key: "funding", value: "fully-funded" }, { key: "english", value: "ielts", values: { test: "ielts", score: "6.5", min: "6" } }, { key: "cgpa", value: "3", values: { cgpa: "3.4", min: "3" } }, { key: "budget", value: "1666560", values: { cost: 1666560 } }, { key: "bangladesh", value: "" }] }] } },
  "GET /dashboard": {
    body: {
      user: { fullName: "Amina Rahman" },
      saved: { count: 1, upcomingDeadlines: [opportunity] },
      requests: { total: 1, pending: 0, inReview: 0, needsInfo: 1, completed: 0, readyFiles: 0, awaitingPayment: 1, needsReply: [docRequest], recent: [docRequest] },
      applications: { total: 1, active: 1, waiting: 0, offers: 0, upcomingDeadlines: [{ ...application, checklistDone: 1, checklistTotal: 2 }] },
      closingSoon: [opportunity],
      nextSteps: [
        { key: "reply", count: 1, title: docRequest.title, to: "/document-studio?tab=requests" },
        { key: "finish", title: application.title, deadline: soon, done: 1, total: 2, to: "/applications" },
        { key: "pay", count: 1, to: "/orders" },
      ],
    },
  },
  "GET /applications": { body: { applications: [application], counts: {}, total: 1 } },
  "GET /applications/ap1/after-offer": { body: afterOffer },
  "GET /document-requests": { body: { requests: [docRequest], total: 1, page: 1, pages: 1, summary: { action: 1, progress: 0, ready: 0, all: 1 } } },
  "GET /orders": { body: { orders: [order], testMode: true } },
  "GET /orders/o1": { body: { order, testMode: true } },
  "GET /orders/o2": { body: { order: { ...order, _id: "o2", status: "paid", paidAt: now, paymentRef: "SBX-1" }, testMode: true } },
  "GET /community": { body: { posts: [{ ...communityPost, body: undefined, excerpt: "I got my admission letter.", answerCount: 1 }], total: 1, page: 1, pages: 1, countries: ["Germany"] } },
  "GET /community/cp1": { body: { post: communityPost, answers: [communityAnswer] } },
  "GET /community/mine": { body: { posts: [{ _id: "cp2", kind: "story", title: "From Rajshahi to a DAAD scholarship", country: "Germany", status: "rejected", rejectReason: "Please remove your phone number.", anonymous: false, createdAt: now }], answers: [] } },
  "GET /saved-searches": { body: { searches: [savedSearch], max: 10 } },
  "GET /consultations/mine": { body: { upcoming: null, past: [] } },
  "GET /cost-plans": { body: { plans: [], max: 10 } },
  "GET /interview/questions": ({ url }) => {
    const country = new URL(url, "http://x").searchParams.get("country");
    return { body: country ? { countries: interviewCountries, country, questions: interviewQuestions } : { countries: interviewCountries } };
  },
  "GET /interview/practices": { body: { practices: [] } },
  "GET /support/tickets": { body: { tickets: [ticketSummary(supportTicket)], maxOpen: 5 } },
  "GET /support/tickets/st1": { body: { ticket: supportTicket, reopenDays: 30 } },
  "GET /support/link-options": { body: { orders: [{ id: "o1", label: "Document Check: My SOP", status: "pending" }], requests: [] } },
  "GET /cost-planner": { body: { countries: [costGuide], rates: { BDT: 1, EUR: 140, GBP: 163 }, ratesChecked: "2026-12" } },
  "GET /consultations/slots": { body: { slots: [{ _id: "sl1", startsAt: soon, durationMinutes: 30 }, { _id: "sl2", startsAt: new Date(new Date(soon).getTime() + 30 * 60000).toISOString(), durationMinutes: 30 }] } },
  "GET /services/options": { body: { options: [] } },
  "GET /services/options/places": { body: { places: [{ country: "Thailand", total: 2, services: { medical: 1, travel: 1 } }] } },
  "GET /services/enquiries": { body: { enquiries: [myEnquirySummary], waitingForVerification: 0 } },
  "GET /services/enquiries/TRV-1002": { body: { enquiry: myEnquiry } },
};

// Services: two made-up packages in different countries (costs in taka).
export const serviceOptions = [
  {
    _id: "so1", service: "medical", title: "Knee replacement in Chennai", country: "India", city: "Chennai",
    summary: "Planned knee surgery at a large private hospital, with a short stay after.",
    includes: ["Hospital shortlist", "Visa letter help"], costFrom: 600000, costTo: 900000,
    costNote: "Estimate; the hospital confirms the final price.", duration: "2–3 weeks", tag: "Popular",
    // Partly translated: the empty Bangla cost note shows the English one.
    bn: { title: "চেন্নাইয়ে হাঁটু প্রতিস্থাপন", city: "চেন্নাই", summary: "বড় একটি বেসরকারি হাসপাতালে পরিকল্পিত হাঁটুর অস্ত্রোপচার।", includes: ["হাসপাতালের তালিকা", "ভিসার চিঠিতে সহায়তা"], costNote: "", duration: "২–৩ সপ্তাহ", tag: "জনপ্রিয়" },
  },
  {
    _id: "so2", service: "medical", title: "Online second opinion", country: "", city: "",
    summary: "A specialist reviews your reports by video, without travelling.",
    includes: ["Report review"], costFrom: 0, costTo: 0, costNote: "", duration: "1 week", tag: "",
  },
];
// Phase 5: one booked consultation still waiting for its video link.
export const consultation = {
  _id: "cs1", startsAt: soon, durationMinutes: 30, status: "booked", topic: "funding",
  question: "Which scholarships fit a 3.4 CGPA?", meetingLink: "", cancelReason: "",
  student: { _id: "u1", fullName: "Amina Rahman", email: "amina@test.local" },
};

// Admin -> AI assistant: ChatGPT in use, Gemini as its backup; keys shown as yes/no only.
// Phase 6: someone on the medical-treatment waitlist (made-up details).
export const waitlistEntry = {
  _id: "wl1", service: "medical", name: "Rahim Uddin", email: "rahim@test.local", phone: "+880 1700-000000", country: "India",
  option: "Knee replacement in Chennai", message: "Knee surgery for my father", contactBy: "whatsapp", language: "bn", status: "new", contactedAt: null, createdAt: "2026-12-10T08:00:00Z",
  reference: "MED-1001", overdue: true, needsCustomer: false, messageCount: 1, replyDueAt: "2026-12-12T08:00:00Z",
};
// The same request opened as a case by an admin (Admin -> Service requests -> Open).
export const enquiryCase = {
  ...waitlistEntry, user: null, details: { patient: "My father, 67", area: "Knee" }, nextStep: "", assignedTo: null, firstReplyAt: null, demo: false,
  messages: [{ _id: "m1", from: "customer", body: "Knee surgery for my father", createdAt: "2026-12-10T08:00:00Z" }],
  notes: [{ _id: "n1", authorName: "Rahim Admin", body: "Prefers Chennai", createdAt: "2026-12-10T09:00:00Z" }],
  history: [{ _id: "h1", status: "new", byName: "Customer", reason: "", at: "2026-12-10T08:00:00Z" }],
  quote: null,
};

export const aiSettings = {
  provider: "openai", chosen: "openai", serverDefault: "mock", choiceIgnored: false, backup: "gemini",
  keys: { gemini: true, claude: false, openai: true },
  choices: [
    { id: "mock", label: "Built-in guide", ready: true, model: null },
    { id: "gemini", label: "Gemini", ready: true, model: "gemini-3.5-flash-lite" },
    { id: "claude", label: "Claude", ready: false, model: "claude-opus-5-5" },
    { id: "openai", label: "ChatGPT", ready: true, model: "gpt-5.4-mini" },
  ],
  status: { mode: "openai", demo: false, live: true, provider: "openai", model: "gpt-5.4-mini", busy: false, available: true },
};

export const adminRoutes = {
  "GET /admin/service-waitlist": { body: { entries: [waitlistEntry], total: 1, page: 1, pages: 1, counts: { medical: { total: 1, new: 1, open: 1 }, travel: { total: 0, new: 0, open: 0 }, jobs: { total: 2, new: 0, open: 2 }, academic: { total: 0, new: 0, open: 0 }, relocation: { total: 0, new: 0, open: 0 } } } },
  "GET /admin/service-waitlist/wl1": { body: { enquiry: enquiryCase, admins: [{ _id: "a1", fullName: "Rahim Admin" }] } },
  "GET /admin/service-options": { body: { options: [{ ...serviceOptions[0], status: "published", sortOrder: 0, sample: true }, { ...serviceOptions[1], status: "draft", sortOrder: 1 }], counts: { medical: { total: 2, published: 1 }, travel: { total: 0, published: 0 }, jobs: { total: 5, published: 5 }, academic: { total: 0, published: 0 }, relocation: { total: 0, published: 0 } } } },
  "GET /admin/ai": { body: aiSettings },
  "GET /admin/consultations": { body: { consultations: [consultation], view: "upcoming", counts: { upcoming: 1, open: 3, needsLink: 1 } } },
  "GET /admin/support": { body: { view: "open", page: 1, pages: 1, total: 1, counts: { open: 1, answered: 0, closed: 2 }, tickets: [{ ...ticketSummary(supportTicket), status: "open", user: { _id: "u1", fullName: "Amina Rahman", email: "amina@test.local" } }] } },
  "GET /admin/support/st1": { body: { ticket: { ...supportTicket, status: "open", user: { _id: "u1", fullName: "Amina Rahman", email: "amina@test.local" }, messages: [supportTicket.messages[0]] } } },
  "GET /admin/interview-questions": { body: { questions: [{ ...interviewQuestions[2], builtIn: true, edited: false, hidden: false, points: [{ en: "Your blocked account or other proof", bn: "", keywords: ["blocked account"], details: false }] }, { key: "custom-1", builtIn: false, edited: false, hidden: true, country: "", topic: "other", textEn: "Which city will you live in?", textBn: "", points: [] }], countries: interviewCountries, builtInCountries: interviewCountries, topics: ["purpose", "other"] } },
  "GET /admin/stats": {
    body: {
      stats: {
        totalUsers: 5, applicants: 4, admins: 1, inactive: 0, newThisWeek: 2,
        opportunities: { total: 3, published: 2, draft: 1, archived: 0, scholarships: 2 },
        byType: [{ type: "scholarship", count: 2 }], recentOpportunities: [opportunity], closingSoon: [opportunity],
        documents: { templatesTotal: 1, templatesActive: 1, requestsTotal: 1, requestsPending: 1, requestsInReview: 0 },
        verifiedApplicants: 3,
        business: { testMode: true, revenue: [{ currency: "BDT", amount: 500 }], revenueLast30Days: [], orders: { pending: 1, paid: 1, failed: 0, cancelled: 0, refunded: 0 } },
        reviews: { pending: 1, "in-review": 0, "needs-info": 1, completed: 0, completedLast90Days: 0, avgDaysToComplete: null },
        applications: { total: 1, inProgress: 1, awaitingDecision: 0, offers: 0, byStatus: {} },
        links: { problems: 1, unchecked: 2 },
      },
    },
  },
  "GET /admin/opportunities": { body: { opportunities: [{ ...opportunity, linkCheck: brokenLink }, { ...opportunity, _id: "o2", title: "Erasmus Mundus", linkCheck: null }], total: 2, page: 1, pages: 1 } },
  "GET /admin/opportunities/facets": { body: { total: 2, uncategorized: 0, categories: [{ slug: "scholarships", name: "Scholarships", count: 2 }], countries: [{ name: "Germany", count: 2 }] } },
  "GET /admin/opportunities/o1": { body: { opportunity: { ...opportunity, linkCheck: brokenLink } } },
  "GET /admin/users": { body: { users: [{ _id: "u1", fullName: "Amina Rahman", email: "amina@test.local", role: "applicant", isActive: true, emailVerified: false, createdAt: now }], total: 1, page: 1, pages: 1 } },
  "GET /admin/orders": { body: { orders: [order], total: 1, page: 1, pages: 1, counts: { pending: 1, paid: 0, failed: 0, cancelled: 0, refunded: 0 }, revenue: [], testMode: true } },
  "GET /admin/email/status": { body: { provider: "mock", real: false, from: null, devInbox: true, adminEmail: "admin@test.local" } },
  "GET /admin/site-info": { body: { info: siteInfo, complete: true } },
  "GET /admin/community": { body: { posts: [{ ...communityPost, status: "pending", anonymous: true, rejectReason: "", createdAt: now, author: { _id: "u1", fullName: "Amina Rahman", email: "amina@test.local", alumniOf: "" } }], answers: [{ ...communityAnswer, status: "pending", anonymous: false, rejectReason: "", createdAt: now, post: { _id: "cp1", title: communityPost.title, kind: "question", status: "published" }, author: { _id: "u2", fullName: "Karim Hossain", email: "karim@test.local", alumniOf: "Germany" } }], pending: { posts: 1, answers: 1 } } },
  "GET /admin/messages": { body: { messages: [contactMessage], total: 1, page: 1, pages: 1, counts: { new: 1, handled: 0 } } },
  "GET /admin/offers": { body: { offers: [] } },
  "GET /admin/pricing": { body: { services: [{ serviceType: "check", price: { serviceType: "check", title: "Document Check", amount: 500, urgentSurcharge: 0, currency: "BDT", isActive: true } }, { serviceType: "correction", price: null }, { serviceType: "make", price: null }], testMode: true } },
  "GET /admin/activity": { body: { entries: [{ _id: "e1", action: "price.update", targetType: "price", summary: "Changed the Document Check price: free → BDT 500", actorName: "Rahim Admin", actorEmail: "admin@test.local", createdAt: now, details: { amountAfter: 500 } }], total: 1, page: 1, pages: 1 } },
  "GET /admin/service-packages": { body: { packages: [servicePackage, { ...servicePackage, _id: "pk2", service: "jobs", title: "Safe job application pack", status: "draft", bn: {} }] } },
  "GET /admin/dev/emails": { body: { emails: [{ id: "m1", to: "amina@test.local", subject: "Verify your GLOBENTRA email", text: "Hello", sentAt: now }], mode: "mock" } },
  "GET /admin/documents": { body: { documents: [template], total: 1, page: 1, pages: 1, categories: ["CV & Resume"], summary: { totalAll: 1, active: 1, hidden: 0, byType: { cv: 1 }, byPurpose: { scholarship: 1 } } } },
  "GET /admin/document-requests": { body: { requests: [docRequest], total: 1, page: 1, pages: 1, counts: { total: 1, pending: 0, inReview: 0, needsInfo: 1, completed: 0, byService: { check: 1, correction: 0, make: 0 } } } },
};

// Waits until a page heading is shown and no loading placeholders remain.
export async function waitForPage() {
  await waitFor(() => {
    expect(document.querySelector("h1")).not.toBeNull();
    expect(document.querySelector(".animate-pulse, [aria-busy='true']")).toBeNull();
  }, { timeout: 12000 }); // generous: a busy computer can be slow, and the tests allow 15-20 s
}

// Draws the real app at `route` as a visitor (null), student or admin, and waits until it has loaded.
// lang: "en" (default) or "bn" to start in Bangla, as if the visitor had chosen it before.
// routes: extra or replacement fake-server answers for this test, e.g. { "GET /opportunities/o1": ... }.
export async function renderApp(route, who = null, { lang = "en", routes = {} } = {}) {
  localStorage.clear();
  document.documentElement.lang = "en";
  if (lang !== "en") localStorage.setItem("globentra_lang", lang);
  if (who) localStorage.setItem("globentra_token", "saved");
  const fake = fakeBackend({ ...commonRoutes, ...(who === admin ? adminRoutes : {}), "GET /auth/me": who ? { body: { user: who } } : { status: 401, body: {} }, ...routes });
  render(
    <MemoryRouter initialEntries={[route]}>
      <ThemeProvider>
        <LanguageProvider>
        <AuthProvider>
          <SavedProvider>
            <HomepageProvider>
              <App />
            </HomepageProvider>
          </SavedProvider>
        </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
  await waitForPage();
  return fake;
}

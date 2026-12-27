// Demo data for presentations, on the LIVE site (Phase 4; the owner's choice). The command line
// is src/seed/demoLive.js (npm run demo:live). Tested in tests/demoSeed.test.js.
//
// Everything is made up: universities, scholarships, people. The listings are added as DRAFTS
// (hidden) and published only when the owner asks.
//
// Emails: with SEED_INBOX set to GLOBENTRA's own mailbox (e.g. team@gmail.com), each account gets
// an alias of it ("team+shirin.akter@gmail.com"), so every email the site sends them lands in
// that one inbox and never reaches a stranger. Without it, they use example.com (a domain reserved
// for examples: tests and local runs). Never use made-up addresses at real email providers: they
// may belong to real people.
import User from "../models/user.js";
import Opportunity from "../models/opportunity.js";
import Application from "../models/application.js";
import SavedOpportunity from "../models/savedOpportunity.js";
import Notification from "../models/notification.js";
import Order, { PAYABLE_STATUSES } from "../models/order.js";
import { zonedToUtc } from "./timeZones.js";

export function seedEmail(name) {
  const inbox = String(process.env.SEED_INBOX || "").trim().toLowerCase();
  const match = inbox.match(/^([a-z0-9._-]+)@([a-z0-9.-]+\.[a-z]{2,})$/);
  return match ? `${match[1]}+${name}@${match[2]}` : `${name}@example.com`;
}
import { primaryClientUrl } from "../config/env.js";

const DAY = 24 * 60 * 60 * 1000;

// "in N days at 23:59 in that time zone"
const closesIn = (days, timeZone) => {
  const date = new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
  return zonedToUtc(date, "23:59", timeZone);
};
const ago = (days) => new Date(Date.now() - days * DAY);


export const DEMO_OPPORTUNITIES = [
  {
    key: "rheinwald", title: "Rheinwald Excellence Scholarship for International Master's Students", type: "scholarship",
    organization: "Rheinwald University of Applied Sciences", country: "Germany", location: "Rheinwald, North Rhine-Westphalia",
    degreeLevels: ["master"], subjects: ["Computer Science", "Data Science", "Electrical Engineering"],
    fundingType: "fully-funded", fundingDetails: "Monthly stipend of 934 euros, tuition waiver, health insurance and a one-off travel allowance.",
    ieltsMin: 6.5, toeflMin: 88, cgpaMin: 3.0, cgpaScale: 4, costCurrency: "EUR", tuitionPerYear: 0, livingCostPerYear: 11904,
    requiredDocuments: ["CV (Europass format)", "Statement of purpose", "Bachelor's transcript and certificate", "IELTS certificate", "Two academic reference letters"],
    applicationProcess: "Apply online through the university portal, upload your documents, then attend a short online interview if shortlisted.",
    deadlineDays: 45, timeZone: "Europe/Berlin", bd: "confirmed", image: "/images/places/germany.webp",
  },
  {
    key: "northbridge", title: "Northbridge Global Leaders Scholarship", type: "scholarship",
    organization: "Northbridge University", country: "United Kingdom", location: "Northbridge, England",
    degreeLevels: ["master"], subjects: ["Public Health", "Business Administration", "Development Studies"],
    fundingType: "partially-funded", fundingDetails: "A 50% tuition fee reduction for the one-year master's programme.",
    ieltsMin: 6.5, cgpaMin: 3.2, cgpaScale: 4, costCurrency: "GBP", tuitionPerYear: 21500, livingCostPerYear: 13300,
    requiredDocuments: ["CV", "Personal statement", "Transcripts", "IELTS certificate", "One reference letter"],
    applicationProcess: "Apply for the master's programme first; your application is then considered for the scholarship automatically.",
    deadlineDays: 20, timeZone: "Europe/London", bd: "confirmed", image: "/images/places/united-kingdom.webp",
  },
  {
    key: "eastmoor", title: "Eastmoor Graduate Entrance Award", type: "scholarship",
    organization: "University of Eastmoor", country: "Canada", location: "Eastmoor, Ontario",
    degreeLevels: ["master", "phd"], subjects: ["Civil Engineering", "Environmental Science", "Computer Science"],
    fundingType: "partially-funded", fundingDetails: "15,000 Canadian dollars a year, plus a paid teaching assistantship.",
    ieltsMin: 7, cgpaMin: 3.3, cgpaScale: 4, costCurrency: "CAD", tuitionPerYear: 24000, livingCostPerYear: 20635,
    requiredDocuments: ["CV", "Research statement", "Transcripts", "IELTS certificate", "Three reference letters", "Writing sample"],
    applicationProcess: "Contact a possible supervisor first, then apply online. Shortlisted applicants are interviewed by the department.",
    deadlineDays: 70, timeZone: "America/Toronto", bd: "needs-verification", image: "/images/places/canada.webp",
  },
  {
    key: "kitamura", title: "Kitamura International Research Fellowship", type: "fellowship",
    organization: "Kitamura Institute of Technology", country: "Japan", location: "Sendai area",
    degreeLevels: ["phd"], subjects: ["Robotics", "Materials Science", "Mechanical Engineering"],
    fundingType: "fully-funded", fundingDetails: "Monthly stipend of 180,000 yen, tuition waiver and a return flight.",
    ieltsMin: 6, cgpaMin: 3.0, cgpaScale: 4, costCurrency: "JPY", tuitionPerYear: 0, livingCostPerYear: 1800000,
    requiredDocuments: ["CV", "Research proposal", "Master's transcript", "Letter of acceptance from a supervisor", "Passport copy"],
    applicationProcess: "Find a supervisor at the institute, send your research proposal, then apply with their letter of acceptance.",
    deadlineDays: 12, timeZone: "Asia/Tokyo", bd: "confirmed", image: "/images/places/japan.webp",
  },
  {
    key: "scmu", title: "SCMU Bangladesh Merit Scholarship", type: "scholarship",
    organization: "Southern Cross Metropolitan University", country: "Australia", location: "Sydney, New South Wales",
    degreeLevels: ["bachelor", "master"], subjects: ["Information Technology", "Accounting", "Nursing"],
    fundingType: "partially-funded", fundingDetails: "A 25% tuition reduction for the whole course, for students from Bangladesh.",
    ieltsMin: 6.5, cgpaMin: 3.0, cgpaScale: 4, costCurrency: "AUD", tuitionPerYear: 42000, livingCostPerYear: 29710,
    requiredDocuments: ["Passport", "Academic transcripts", "IELTS certificate", "Statement of purpose"],
    applicationProcess: "Apply for admission online; eligible Bangladeshi applicants are offered the scholarship with their offer letter.",
    deadlineDays: 100, timeZone: "Australia/Sydney", bd: "confirmed", image: "/images/places/australia.webp",
  },
  {
    key: "selatan", title: "Bachelor of Engineering (Hons): International Intake", type: "university",
    organization: "Selatan University Malaysia", country: "Malaysia", location: "Johor Bahru",
    degreeLevels: ["bachelor"], subjects: ["Mechanical Engineering", "Electrical Engineering", "Chemical Engineering"],
    fundingType: "self-funded", fundingDetails: "",
    ieltsMin: 5.5, costCurrency: "MYR", tuitionPerYear: 32000, livingCostPerYear: 18000,
    requiredDocuments: ["Passport", "SSC and HSC certificates and transcripts", "IELTS certificate", "Passport photos"],
    applicationProcess: "Apply online; the university arranges your student pass through EMGS after you accept the offer.",
    rolling: true, timeZone: "Asia/Kuala_Lumpur", bd: "confirmed", image: "/images/places/malaysia.webp",
  },
];

export const DEMO_PEOPLE = {
  nusrat: {
    fullName: "Nusrat Jahan", email: seedEmail("nusrat.jahan"),
    studyProfile: { currentLevel: "bachelor-done", backgroundSubject: "Computer Science and Engineering", degree: "master", fields: ["Computer Science", "Data Science"], countries: ["Germany", "United Kingdom"], englishTest: "ielts", englishScore: 7, ieltsScore: 7, cgpa: 3.62, cgpaScale: 4, funding: "fully-funded", budgetBdt: 800000 },
  },
  tanvir: {
    fullName: "Tanvir Ahmed", email: seedEmail("tanvir.ahmed"),
    studyProfile: { currentLevel: "master-student", backgroundSubject: "Civil Engineering", degree: "phd", fields: ["Civil Engineering", "Environmental Science"], countries: ["Canada", "Australia"], englishTest: "ielts", englishScore: 7.5, ieltsScore: 7.5, cgpa: 3.45, cgpaScale: 4, funding: "partially-funded", budgetBdt: 1500000 },
  },
  farhana: {
    fullName: "Farhana Islam", email: seedEmail("farhana.islam"), alumniOf: "Germany",
    studyProfile: { currentLevel: "master-done", backgroundSubject: "Electrical Engineering", degree: "phd", fields: ["Electrical Engineering"], countries: ["Germany"], englishTest: "ielts", englishScore: 7, ieltsScore: 7, cgpa: 3.7, cgpaScale: 4, funding: "fully-funded" },
  },
  rakib: {
    fullName: "Rakib Hasan", email: seedEmail("rakib.hasan"), language: "bn",
    studyProfile: { currentLevel: "bachelor-student", backgroundSubject: "Electrical and Electronic Engineering", degree: "master", fields: ["Electrical Engineering", "Computer Science"], countries: ["Germany", "Japan"], englishTest: "ielts", englishScore: 6.5, ieltsScore: 6.5, cgpa: 3.35, cgpaScale: 4, funding: "fully-funded", budgetBdt: 600000 },
  },
};

// ---------- the parts ----------

// The demo people (keys of DEMO_PEOPLE). Passwords are hashed by the user model; their emails
// count as verified.
async function createDemoPeople(password, keys) {
  const people = {};
  for (const key of keys) {
    const { studyProfile, ...rest } = DEMO_PEOPLE[key];
    people[key] = await User.create({
      ...rest, password, emailVerified: true,
      studyProfile: studyProfile ? { ...studyProfile, onboardedAt: ago(30), updatedAt: ago(30) } : undefined,
    });
  }
  return people;
}

// The fictional opportunities, verified, with a clear "fictional" note. "Apply" opens the site's
// own demonstration portal (/apply/<key>), a pretend university form that sends nothing.
async function createDemoOpportunities(createdBy, status) {
  const opps = {};
  for (const o of DEMO_OPPORTUNITIES) {
    const { key, deadlineDays, timeZone, bd, rolling, ...fields } = o;
    opps[key] = await Opportunity.create({
      ...fields,
      categories: [fields.type === "fellowship" ? "fellowships-internships" : fields.type === "university" ? "university-programs" : "scholarships"],
      description: `${fields.organization} offers this ${fields.type === "university" ? "programme" : fields.type} to international students, with teaching in English and support for applicants from South Asia.`,
      aboutOrganization: `${fields.organization} is a public university with an international office that helps admitted students with housing and visas.`,
      eligibility: "International applicants with a good academic record and the English level below.",
      englishRequirements: fields.ieltsMin ? `IELTS ${fields.ieltsMin} overall, or an equivalent test.` : "",
      deadline: rolling ? null : closesIn(deadlineDays, timeZone), deadlineTimeZone: rolling ? "" : timeZone, rollingDeadline: Boolean(rolling),
      officialLink: `${demoLink()}${key}`,
      bangladeshEligibility: { status: bd, note: bd === "confirmed" ? "Bangladeshi applicants are eligible." : "" },
      verified: true, lastVerifiedAt: ago(5), pinned: true, status, createdBy,
    });
  }
  return opps;
}

// Applications at every stage (copied from the opportunities like the "Track" button does),
// saved listings and a few notifications for the demo students.
async function createDemoActivity(people, opps) {
  const track = (who, key, status, extra = {}) => {
    const o = opps[key];
    return Application.create({
      user: people[who]._id, opportunity: o._id, title: o.title, organization: o.organization, country: o.country,
      link: o.officialLink, deadline: o.deadline, deadlineTimeZone: o.deadlineTimeZone, status,
      checklist: o.requiredDocuments.map((label, i) => ({ label, done: status !== "planning" && (status !== "preparing" || i < 2) })),
      ...extra,
    });
  };
  const applications = await Promise.all([
    track("nusrat", "rheinwald", "offer", { submittedAt: ago(60), notes: "Interview on 3 November went well. Offer received!" }),
    track("nusrat", "northbridge", "interview", { submittedAt: ago(25), notes: "Online interview next Tuesday, 3 pm UK time." }),
    track("nusrat", "kitamura", "submitted", { submittedAt: ago(4) }),
    track("tanvir", "eastmoor", "preparing", { notes: "Emailed Prof. Mahmud about supervision; waiting for a reply." }),
    track("tanvir", "scmu", "planning"),
    track("farhana", "rheinwald", "offer", { submittedAt: ago(400) }),
  ]);
  for (const [who, key] of [["tanvir", "kitamura"], ["rakib", "rheinwald"], ["rakib", "kitamura"]]) {
    await SavedOpportunity.create({ user: people[who]._id, opportunity: opps[key]._id });
  }
  await Notification.create([
    { user: people.nusrat._id, type: "application-deadline", title: `Deadline in 20 days: ${opps.northbridge.title}`, message: "Check your checklist in My Applications.", link: "/applications" },
    { user: people.tanvir._id, type: "opportunity-match", title: `New match: ${opps.kitamura.title}`, message: "A new opportunity matches your saved search.", link: `/opportunities/${opps.kitamura._id}` },
  ]);
  return applications;
}

// ---------- the demo on the LIVE site (the owner's choice, for presentations) ----------
// Demo students and the fictional listings, added as DRAFTS so the public sees
// nothing until the owner publishes them for a presentation. No community posts (those would be
// public), no fake admin (the owner uses their own), no other data is touched.

// DEMO_SITE_URL (optional) is the website the demo portal lives on, e.g. https://globentra.vercel.app
// when the command runs on a laptop whose CLIENT_URL is localhost.
const demoLink = () => `${(process.env.DEMO_SITE_URL || primaryClientUrl()).trim().replace(/\/+$/, "")}/apply/`;
// Finds the fictional listings: the portal links (/apply/<key>; /demo-apply/<key> before), and the
// example.com links of the first version.
// Only these exact portal keys, so a real listing whose link ends in "/apply/online" never matches.
const DEMO_LINK_MATCH = /(^https:\/\/example\.com\/demo\/|\/(demo-)?apply\/(rheinwald|northbridge|eastmoor|kitamura|scmu|selatan)$)/;
const LIVE_STUDENTS = ["nusrat", "tanvir", "farhana", "rakib"];
const studentEmails = () => LIVE_STUDENTS.map((key) => DEMO_PEOPLE[key].email);

export async function liveDemoStatus() {
  const [students, published, drafts] = await Promise.all([
    User.countDocuments({ email: { $in: studentEmails() } }),
    Opportunity.countDocuments({ officialLink: DEMO_LINK_MATCH, status: "published" }),
    Opportunity.countDocuments({ officialLink: DEMO_LINK_MATCH, status: { $ne: "published" } }),
  ]);
  return { students, published, drafts };
}

export async function addLiveDemo({ password }) {
  if (!password || password.length < 8) throw new Error("The demo password must be at least 8 characters");
  const status = await liveDemoStatus();
  if (status.students || status.published || status.drafts) throw new Error("The demo is already on this site. Use --remove first to add it again.");
  const admin = await User.findOne({ role: "admin" }).select("_id");
  const people = await createDemoPeople(password, LIVE_STUDENTS);
  const opps = await createDemoOpportunities(admin?._id, "draft");
  const applications = await createDemoActivity(people, opps);
  return { students: LIVE_STUDENTS.map((key) => DEMO_PEOPLE[key].email), opportunities: Object.keys(opps).length, applications: applications.length };
}

// Only the 4 students, for a site that already has the fictional listings (published or not).
// Their applications and saved items point at those listings; the listings are only read, never
// changed. Refuses if the students are there already or a listing they need is missing.
export async function addLiveStudents({ password }) {
  if (!password || password.length < 8) throw new Error("The demo password must be at least 8 characters");
  if (await User.exists({ email: { $in: studentEmails() } })) throw new Error("The students are already on this site.");
  const found = await Opportunity.find({ officialLink: DEMO_LINK_MATCH }).lean();
  const opps = {};
  for (const o of found) opps[o.officialLink.split("/").pop()] = o;
  const missing = ["rheinwald", "northbridge", "eastmoor", "kitamura", "scmu"].filter((key) => !opps[key]);
  if (missing.length) throw new Error(`These listings are missing: ${missing.join(", ")}. Use --add instead.`);
  const people = await createDemoPeople(password, LIVE_STUDENTS);
  const applications = await createDemoActivity(people, opps);
  return { students: studentEmails(), applications: applications.length };
}

// Pins ONLY the fictional listings to the top of the Opportunities page (or unpins them).
export async function setLiveDemoPinned(pinned) {
  const result = await Opportunity.updateMany({ officialLink: DEMO_LINK_MATCH }, { $set: { pinned: Boolean(pinned) } });
  return result.matchedCount;
}

// Publishes or hides (back to draft) ONLY the fictional listings.
export async function setLiveDemoPublished(published) {
  const result = await Opportunity.updateMany({ officialLink: DEMO_LINK_MATCH }, { $set: { status: published ? "published" : "draft" } });
  return result.matchedCount;
}

// Removes the demo students (like "Delete my account") and the fictional listings, with any saved
// bookmarks of them. A real student's own tracker entry is kept: it holds its own copy of the
// details and works without the listing.
export async function removeLiveDemo() {
  const { removeUserAndData } = await import("./accountDeletion.js");
  await removeUnpaidDemoOrders(); // before the accounts: deleting an account would only cancel them
  const users = await User.find({ email: { $in: studentEmails() } }).select("_id").lean();
  for (const u of users) await removeUserAndData(u._id);
  const ids = (await Opportunity.find({ officialLink: DEMO_LINK_MATCH }).select("_id").lean()).map((o) => o._id);
  await SavedOpportunity.deleteMany({ opportunity: { $in: ids } });
  const { deletedCount } = await Opportunity.deleteMany({ _id: { $in: ids } });
  return { students: users.length, opportunities: deletedCount };
}

// ---------- service enquiries (cases): one fictional customer per service ----------
// Five made-up customers from different districts, each with an enquiry at a different stage, so
// a presentation can show the customer's "My enquiries" and the admin's case page for the same
// record. Marked demo: true (shown as "DEMO" on both sides); prices are sample prices. They can
// sign in with DEMO_PASSWORD like the demo students. No real medical, job or visa facts.
const TEAM = "GLOBENTRA team";
const QUOTE_NOTE = "This price is for our help only. Anything paid to others (hospitals, hotels, airlines, embassies) is separate and paid directly to them.";

export const DEMO_CUSTOMERS = {
  shirin: { fullName: "Shirin Akter", email: seedEmail("shirin.akter"), district: "Dhaka" },
  mahmud: { fullName: "Mahmudul Karim", email: seedEmail("mahmudul.karim"), district: "Chattogram" },
  jamal: { fullName: "Jamal Uddin", email: seedEmail("jamal.uddin"), district: "Cumilla", language: "bn" },
  sabrina: { fullName: "Dr Sabrina Rahman", email: seedEmail("sabrina.rahman"), district: "Rajshahi" },
  kamrul: { fullName: "Kamrul Hossain", email: seedEmail("kamrul.hossain"), district: "Sylhet" },
};

// The story of each enquiry: what the customer asked, then the steps the team took.
// at: days ago. Each step may add a team or customer message, a status, a next step or an estimate.
export const DEMO_ENQUIRIES = [
  {
    who: "shirin", service: "medical", option: "Knee replacement in Chennai", country: "India", contactBy: "whatsapp", phone: "+880 1711-000101",
    details: { patient: "My father, 64", area: "Knee replacement" },
    message: "My father has severe knee pain and our doctor in Dhaka suggested a knee replacement. Which hospitals in Chennai could we consider, and roughly what would it cost?",
    at: 3,
    steps: [
      { at: 2.5, status: "acknowledged", team: "Thank you, Shirin. We have received your request about your father's knee. We will look at hospital options and come back to you." },
      { at: 1, status: "waiting-customer", team: "To suggest suitable hospitals, could you share a short summary of your father's latest X-ray report and tell us whether he has diabetes or heart problems? Please don't send the full report here; a summary is enough for now.",
        nextStep: "Please reply with a short summary of the latest X-ray report and any other health conditions." },
    ],
  },
  {
    who: "mahmud", service: "travel", option: "Malaysia family holiday: Kuala Lumpur and Langkawi", country: "Malaysia", contactBy: "email",
    details: { dates: "Around 15-22 January", travellers: "2 adults, 2 children (8 and 12)", budget: "About ৳4 lakh in total" },
    message: "We are a family of four from Chattogram and want a first holiday abroad in January. Could you help us plan Kuala Lumpur and Langkawi?",
    at: 6,
    steps: [
      { at: 5.5, status: "under-review", team: "Thanks, Mahmudul. A January trip for four sounds lovely. We'll prepare a day-by-day plan and a budget." },
      { at: 4, customer: "Thank you! The children would love a beach day and the aquarium." },
      { at: 2, status: "awaiting-decision", team: "We've prepared a 7-day plan: 4 nights in Kuala Lumpur (aquarium, Batu Caves, city park) and 3 in Langkawi (beach day, cable car). Planning help is below; flights and hotels are paid separately to the airline and hotels.",
        nextStep: "Look at the estimate for planning help and accept or decline it.",
        quote: { title: "Family itinerary and visa document checklist", amount: 6000, kind: "estimate", includes: ["Day-by-day plan for 7 days", "Hotel shortlist in 2 cities", "Visa document checklist for 4 people"], excludes: ["Flights", "Hotel bills", "Visa fees"], validDays: 14 } },
    ],
  },
  {
    who: "jamal", service: "jobs", option: "Check a job offer before you pay", country: "United Arab Emirates", contactBy: "phone", phone: "+880 1811-000202",
    details: { field: "Electrician", experience: "6 years in building wiring" },
    message: "একজন দালাল দুবাইয়ে ইলেকট্রিশিয়ানের চাকরির কথা বলছে এবং আগে ৩ লাখ টাকা চাইছে। অফারটা আসল কি না যাচাই করতে চাই।",
    at: 0.5, language: "bn",
    steps: [],
  },
  {
    who: "sabrina", service: "academic", option: "Postdoc in Germany", country: "Germany", contactBy: "email",
    details: { position: "Postdoc", field: "Environmental chemistry" },
    message: "I am a lecturer in Rajshahi with a PhD in environmental chemistry. I want to apply for postdoc positions in Germany and need help with my research statement and CV.",
    at: 12,
    steps: [
      { at: 11, status: "under-review", team: "Thank you, Dr Rahman. Could you send your current CV and a list of 3-5 groups you are interested in?" },
      { at: 9, customer: "I have emailed my CV. I'm interested in groups working on water pollution and microplastics." },
      { at: 7, status: "awaiting-decision", team: "We can review your CV and research statement and help you write to the groups.",
        quote: { title: "CV and research statement review, with two cover letters", amount: 4500, kind: "quote", includes: ["CV review with comments", "Research statement edit", "Two cover letters"], excludes: ["Application fees", "Translation of certificates"], validDays: 30 } },
      { at: 6, decision: "accepted", status: "in-progress", nextStep: "We are reviewing your CV. Expect our comments within 5 working days." },
      { at: 2, team: "Your CV comments are ready: we emailed them today. Next we will work on the research statement." },
    ],
  },
  {
    who: "kamrul", service: "relocation", option: "Canada: join your spouse or parent", country: "Canada", contactBy: "email",
    details: { moving: "My wife and our daughter (5)", purpose: "Joining me; I work in Toronto" },
    message: "I work in Toronto on a work permit and want my wife and daughter from Sylhet to join me. What documents do they need and what does it cost to live there as a family?",
    at: 30,
    steps: [
      { at: 29, status: "under-review", team: "Thank you, Kamrul. We'll prepare general information from the official Canadian government website and a document checklist. This is guidance, not legal advice." },
      { at: 25, status: "proposal", team: "Here is a checklist: passports, marriage certificate, your daughter's birth certificate, proof of your job and income, and police certificates where asked. Always check the official IRCC website for the current list and fees.",
        nextStep: "Gather the documents on the checklist. Ask us if anything is unclear." },
      { at: 20, customer: "Thank you, this is very clear. We have everything ready now." },
      { at: 18, status: "completed", reason: "Checklist delivered; customer has what they need", team: "Wonderful. We're closing this enquiry; you can always send a new one. We wish your family a happy move!",
        nextStep: "" },
    ],
  },
];

const customerEmails = () => Object.values(DEMO_CUSTOMERS).map((c) => c.email);

// Adds the demo customers and their enquiries (if they are not there yet). Returns what was added.
export async function addDemoEnquiries({ password }) {
  const { default: ServiceInterest, REFERENCE_PREFIX, FIRST_ENQUIRY_NUMBER } = await import("../models/serviceInterest.js");
  if (await User.exists({ email: { $in: customerEmails() } })) return { customers: [], enquiries: [] };
  const people = {};
  for (const [key, c] of Object.entries(DEMO_CUSTOMERS)) {
    people[key] = await User.create({ fullName: c.fullName, email: c.email, password, emailVerified: true, language: c.language || "en" });
  }
  const last = await ServiceInterest.findOne({ number: { $type: "number" } }).sort({ number: -1 }).select("number").lean();
  let number = Math.max(last?.number || 0, FIRST_ENQUIRY_NUMBER - 1);
  const references = [];
  for (const story of DEMO_ENQUIRIES) {
    number += 1;
    const user = people[story.who];
    const createdAt = ago(story.at);
    const entry = new ServiceInterest({
      number, reference: `${REFERENCE_PREFIX[story.service]}-${number}`, user: user._id, service: story.service,
      name: user.fullName, email: user.email, phone: story.phone || "", contactBy: story.contactBy, country: story.country,
      option: story.option, message: story.message, details: story.details, language: story.language || "en",
      status: "new", history: [{ status: "new", byName: "Customer", at: createdAt }], demo: true,
      createdAt, lastActivityAt: createdAt,
    });
    for (const step of story.steps) {
      const at = ago(step.at);
      if (step.customer) entry.messages.push({ from: "customer", author: user._id, body: step.customer, createdAt: at });
      if (step.team) {
        entry.messages.push({ from: "team", body: step.team, createdAt: at });
        if (!entry.firstReplyAt) entry.firstReplyAt = at;
      }
      if (step.quote) {
        const { validDays, ...q } = step.quote;
        entry.quote = { ...q, currency: "BDT", note: QUOTE_NOTE, validUntil: new Date(Date.now() + validDays * DAY), status: "proposed", sentAt: at };
      }
      if (step.decision) Object.assign(entry.quote, { status: step.decision, decidedAt: at });
      if ("nextStep" in step) entry.nextStep = step.nextStep;
      if (step.status) {
        entry.status = step.status;
        entry.history.push({ status: step.status, reason: step.reason || "", byName: step.decision ? "Customer" : TEAM, at });
        if (["completed", "closed", "cancelled"].includes(step.status)) entry.closedAt = at;
      }
      entry.lastActivityAt = at;
    }
    await entry.save();
    // Keep the story's dates (Mongoose sets createdAt itself on the first save).
    await ServiceInterest.collection.updateOne({ _id: entry._id }, { $set: { createdAt } });
    references.push(entry.reference);
    if (entry.status === "waiting-customer" || entry.quote?.status === "proposed") {
      await Notification.create({
        user: user._id, type: "service-enquiry", link: `/enquiries/${entry.reference}`,
        title: entry.quote?.status === "proposed" ? `An estimate for your enquiry ${entry.reference}` : `New message about your enquiry ${entry.reference}`,
        message: "Open it in My enquiries to read it and reply.",
      });
    }
  }
  return { customers: customerEmails(), enquiries: references };
}

export async function demoEnquiryStatus() {
  const { default: ServiceInterest } = await import("../models/serviceInterest.js");
  const [customers, enquiries] = await Promise.all([
    User.countDocuments({ email: { $in: customerEmails() } }),
    ServiceInterest.countDocuments({ demo: true }),
  ]);
  return { customers, enquiries };
}

// Removes the demo customers (like "Delete my account", which also removes their enquiries) and
// any enquiry still marked demo.
export async function removeDemoEnquiries() {
  const { default: ServiceInterest } = await import("../models/serviceInterest.js");
  const { removeUserAndData } = await import("./accountDeletion.js");
  await removeUnpaidDemoOrders();
  const users = await User.find({ email: { $in: customerEmails() } }).select("_id").lean();
  for (const u of users) await removeUserAndData(u._id);
  const { deletedCount } = await ServiceInterest.deleteMany({ demo: true });
  return { customers: users.length, enquiries: deletedCount };
}

// ---------- the staff team, for the "team" part of the presentation ----------
// Every service has a staff member: Mehnaz handles medical and travel requests, the others one
// service each (Admin -> Users shows "staff · <service>"; Work board -> <service> shows the team).
// Like every team account, the first sign-in asks them to turn on two-step sign-in with an
// authenticator app; there is no way around it, so these accounts are as safe as real ones.
export const DEMO_STAFF = { fullName: "Mehnaz Chowdhury", email: seedEmail("mehnaz.chowdhury"), staffServices: ["medical", "travel"] };
export const DEMO_STAFF_TEAM = [
  DEMO_STAFF,
  { fullName: "Sabbir Rahman", email: seedEmail("sabbir.rahman"), staffServices: ["jobs"] },
  { fullName: "Farzana Haque", email: seedEmail("farzana.haque"), staffServices: ["academic"] },
  { fullName: "Arif Hasan", email: seedEmail("arif.hasan"), staffServices: ["relocation"] },
];
const teamEmails = () => DEMO_STAFF_TEAM.map((m) => m.email);

// Adds the members not there yet (never twice). An email already used by another kind of account
// is left alone ("taken"). -> { added: [emails], existing: [emails], taken: [emails] }
export async function addDemoStaff({ password }) {
  const result = { added: [], existing: [], taken: [] };
  for (const member of DEMO_STAFF_TEAM) {
    const found = await User.findOne({ email: member.email }).select("role").lean();
    if (found) { result[found.role === "staff" ? "existing" : "taken"].push(member.email); continue; }
    await User.create({ ...member, password, role: "staff", emailVerified: true, language: "en" });
    result.added.push(member.email);
  }
  return result;
}

export const demoStaffStatus = async () => User.countDocuments({ email: { $in: teamEmails() }, role: "staff" });

// Removes the staff team (cases they were handling become "not assigned"). Only these emails,
// and only while they are staff accounts: a real account is never touched.
export async function removeDemoStaff() {
  const { default: ServiceInterest } = await import("../models/serviceInterest.js");
  const { removeUserAndData } = await import("./accountDeletion.js");
  const team = await User.find({ email: { $in: teamEmails() }, role: "staff" }).select("_id").lean();
  for (const staff of team) {
    await ServiceInterest.updateMany({ assignedTo: staff._id }, { $set: { assignedTo: null } });
    await removeUserAndData(staff._id);
  }
  return team.length;
}

// ---------- unpaid orders, to pay during the presentation ----------
// Orders exist only for an ACCEPTED price, as on the site itself: the customer accepts an estimate
// or a package quote, and the order to pay it is made at that moment. So this adds:
//   - the order for Dr Sabrina Rahman's accepted quote (ACA-…, added without one),
//   - two new requests where a customer chose a published package and accepted it:
//     Kamrul Hossain (relocation; his earlier request is completed) and Farhana Islam (academic).
// Each customer can then pay on "My orders" through the real payment page (SSLCommerz test store).
// Nothing here is paid: a paid record must come from a real payment through SSLCommerz.
// Mahmudul Karim's travel estimate stays "waiting for your decision", to accept live.
export const UNPAID_PACKAGE_REQUESTS = [
  {
    email: () => DEMO_CUSTOMERS.kamrul.email, service: "relocation", country: "Canada", contactBy: "email",
    message: "My wife and daughter have their documents ready now. We would like help putting the family's application file together and planning our first months in Toronto.",
  },
  {
    email: () => DEMO_PEOPLE.farhana.email, service: "academic", country: "Germany", contactBy: "email",
    message: "I finished my master's and want to apply for PhD and research assistant positions in Germany. I'd like help with my CV and my applications.",
  },
];

const acceptQuote = (entry) => {
  entry.quote.status = "accepted";
  entry.quote.decidedAt = new Date();
  entry.status = "in-progress";
  entry.history.push({ status: "in-progress", reason: "The customer accepted the estimate", byName: "Customer", at: new Date() });
  entry.lastActivityAt = new Date();
};

async function orderFor(entry) {
  const { createOrderForEnquiry } = await import("./payments.js");
  const order = await createOrderForEnquiry(entry);
  if (!order) return null;
  entry.quote.order = order._id;
  entry.quote.paymentStatus = "unpaid";
  entry.markModified("quote");
  await entry.save();
  return order;
}

export async function addUnpaidOrders() {
  const { default: ServiceInterest, FINAL_STATUSES, REFERENCE_PREFIX, FIRST_ENQUIRY_NUMBER } = await import("../models/serviceInterest.js");
  const { default: ServicePackage } = await import("../models/servicePackage.js");
  const { acknowledge, attachPackage } = await import("../controllers/enquiryController.js");
  const added = [];

  // 1. The accepted quote that has no order yet.
  const sabrina = await User.findOne({ email: DEMO_CUSTOMERS.sabrina.email }).select("_id").lean();
  const accepted = sabrina && (await ServiceInterest.findOne({ user: sabrina._id, demo: true, "quote.status": "accepted", "quote.order": null }));
  if (accepted) {
    const order = await orderFor(accepted);
    if (order) added.push({ reference: accepted.reference, amount: order.amount });
  }

  // 2. Package requests, accepted, waiting for payment (skipped when the customer already has an
  // open request for that service, exactly as the site would add to it instead).
  for (const spec of UNPAID_PACKAGE_REQUESTS) {
    const email = spec.email();
    const user = await User.findOne({ email }).lean();
    if (!user) continue;
    if (await ServiceInterest.exists({ service: spec.service, email, status: { $nin: FINAL_STATUSES } })) continue;
    const pkg = await ServicePackage.findOne({ service: spec.service, status: "published" }).sort({ sortOrder: 1, createdAt: 1 }).lean();
    if (!pkg) continue;
    const last = await ServiceInterest.findOne({ number: { $type: "number" } }).sort({ number: -1 }).select("number").lean();
    const number = Math.max(last?.number || 0, FIRST_ENQUIRY_NUMBER - 1) + 1;
    const language = user.language || "en";
    const entry = await ServiceInterest.create({
      number, reference: `${REFERENCE_PREFIX[spec.service]}-${number}`, user: user._id, service: spec.service,
      name: user.fullName, email, contactBy: spec.contactBy, country: spec.country, option: pkg.title,
      message: spec.message, language, status: "new", history: [{ status: "new", byName: "Customer", at: new Date() }],
      lastActivityAt: new Date(), demo: true,
    });
    await acknowledge(entry, language);
    if (!(await attachPackage(entry, pkg, language))) continue;
    acceptQuote(entry);
    entry.markModified("quote");
    await entry.save();
    const order = await orderFor(entry);
    if (order) added.push({ reference: entry.reference, amount: order.amount });
  }
  return added;
}

// Unpaid orders of the seeded requests are deleted with them (nothing was paid, so they are not
// financial records). An order that was really paid during a presentation is kept, like any other.
export async function removeUnpaidDemoOrders() {
  const { default: ServiceInterest } = await import("../models/serviceInterest.js");
  const ids = (await ServiceInterest.find({ demo: true }).select("_id").lean()).map((e) => e._id);
  const { deletedCount } = await Order.deleteMany({ enquiry: { $in: ids }, status: { $in: PAYABLE_STATUSES } });
  return deletedCount;
}

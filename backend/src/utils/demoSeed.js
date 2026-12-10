// Demo data for showing GLOBENTRA to a supervisor or examiner (Phase 4).
//
// It goes ONLY into a separate demo database (by default "globentra-demo" on the same Atlas
// cluster), never the live one: the universities and scholarships are fictional, and real
// students must never see them. The command line is src/seed/demoSeed.js; the site is run
// against that database with src/seed/demoServer.js.
//
// Everything is made up: universities, scholarships, people. The emails use example.com, a
// domain reserved for examples, so no email can ever reach a real person.
import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import User from "../models/user.js";
import Category from "../models/category.js";
import Opportunity from "../models/opportunity.js";
import Application from "../models/application.js";
import SavedOpportunity from "../models/savedOpportunity.js";
import CountryGuide from "../models/countryGuide.js";
import CommunityPost from "../models/communityPost.js";
import CommunityAnswer from "../models/communityAnswer.js";
import Notification from "../models/notification.js";
import DocumentTemplate from "../models/documentTemplate.js";
import { DOCX_MIME, TEMPLATES, starterTemplateFile } from "../seed/templateLibrary.js";
import { CATEGORY_ITEMS } from "../seed/seedCategories.js";
import { zonedToUtc } from "./timeZones.js";

export const DEMO_DATABASE = "globentra-demo";
const DAY = 24 * 60 * 60 * 1000;

// The connection string of the demo database: DEMO_MONGODB_URI if set, otherwise the live
// MONGODB_URI with its database name changed to "globentra-demo" (same cluster, separate data).
// Refuses anything whose database name does not contain "demo", or that is the live database.
export function demoUri(env = process.env) {
  let uri = env.DEMO_MONGODB_URI;
  if (!uri) {
    if (!env.MONGODB_URI) throw new Error("Set DEMO_MONGODB_URI (or MONGODB_URI, to use a \"globentra-demo\" database next to it)");
    const url = new URL(env.MONGODB_URI);
    url.pathname = `/${DEMO_DATABASE}`;
    uri = url.toString();
  }
  const name = databaseName(uri);
  if (!/demo/i.test(name)) throw new Error(`The demo database name must contain "demo" (it is "${name || "(none)"}")`);
  if (env.MONGODB_URI && databaseName(env.MONGODB_URI) === name && sameCluster(env.MONGODB_URI, uri)) {
    throw new Error("The demo database is the live database. Use a separate one.");
  }
  return uri;
}
export function databaseName(uri) {
  return decodeURIComponent(new URL(uri).pathname.replace(/^\//, ""));
}
const sameCluster = (a, b) => new URL(a).host === new URL(b).host;

// "in N days at 23:59 in that time zone"
const closesIn = (days, timeZone) => {
  const date = new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
  return zonedToUtc(date, "23:59", timeZone);
};
const ago = (days) => new Date(Date.now() - days * DAY);

const FICTIONAL = "This is a fictional listing used to demonstrate GLOBENTRA. The university and the scholarship do not exist.";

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
  admin: { fullName: "Demo Admin", email: "admin@example.com", role: "admin" },
  nusrat: {
    fullName: "Nusrat Jahan", email: "nusrat.jahan@example.com",
    studyProfile: { currentLevel: "bachelor-done", backgroundSubject: "Computer Science and Engineering", degree: "master", fields: ["Computer Science", "Data Science"], countries: ["Germany", "United Kingdom"], englishTest: "ielts", englishScore: 7, ieltsScore: 7, cgpa: 3.62, cgpaScale: 4, funding: "fully-funded", budgetBdt: 800000 },
  },
  tanvir: {
    fullName: "Tanvir Ahmed", email: "tanvir.ahmed@example.com",
    studyProfile: { currentLevel: "master-student", backgroundSubject: "Civil Engineering", degree: "phd", fields: ["Civil Engineering", "Environmental Science"], countries: ["Canada", "Australia"], englishTest: "ielts", englishScore: 7.5, ieltsScore: 7.5, cgpa: 3.45, cgpaScale: 4, funding: "partially-funded", budgetBdt: 1500000 },
  },
  farhana: {
    fullName: "Farhana Islam", email: "farhana.islam@example.com", alumniOf: "Germany",
    studyProfile: { currentLevel: "master-done", backgroundSubject: "Electrical Engineering", degree: "phd", fields: ["Electrical Engineering"], countries: ["Germany"], englishTest: "ielts", englishScore: 7, ieltsScore: 7, cgpa: 3.7, cgpaScale: 4, funding: "fully-funded" },
  },
  rakib: {
    fullName: "Rakib Hasan", email: "rakib.hasan@example.com", language: "bn",
    studyProfile: { currentLevel: "bachelor-student", backgroundSubject: "Electrical and Electronic Engineering", degree: "master", fields: ["Electrical Engineering", "Computer Science"], countries: ["Germany", "Japan"], englishTest: "ielts", englishScore: 6.5, ieltsScore: 6.5, cgpa: 3.35, cgpaScale: 4, funding: "fully-funded", budgetBdt: 600000 },
  },
};

// Fills an EMPTY demo database (the caller makes sure it is the demo one).
// Returns a summary of what was created.
export async function seedDemo({ password }) {
  if (!password || password.length < 8) throw new Error("The demo password must be at least 8 characters");
  if (await User.estimatedDocumentCount() > 0 || await Opportunity.estimatedDocumentCount() > 0) {
    throw new Error("The demo database is not empty. Run again with --reset to start it over.");
  }

  const people = await createDemoPeople(password, Object.keys(DEMO_PEOPLE));

  for (const { slug, ...rest } of CATEGORY_ITEMS) await Category.create({ slug, ...rest });

  // The free starter templates (records only: the demo server writes their files when it starts).
  for (const item of TEMPLATES) {
    const { fileName, buffer } = starterTemplateFile(item);
    await DocumentTemplate.create({
      slug: item.slug, title: item.title, description: item.description, category: item.category,
      documentType: item.documentType, purpose: item.purpose, versionLabel: item.versionLabel, guidelines: item.guidelines,
      fileUrl: `/uploads/${fileName}`, fileName, fileSize: buffer.length, fileType: DOCX_MIME,
      order: item.order, isActive: true, isFeatured: Boolean(item.isFeatured),
    });
  }

  const opps = await createDemoOpportunities(people.admin._id, "published");
  const applications = await createDemoActivity(people, opps);

  // Country guides: the starter guides, published in the demo database so "After your offer"
  // and the country pages show their full content.
  const guides = JSON.parse(await readFile(new URL("../seed/guides/country-guides.json", import.meta.url), "utf8"));
  for (const guide of guides) await CountryGuide.create({ ...guide, isPublished: true, checkedAt: ago(7), updatedBy: people.admin._id });

  // Community: a published question with an alumni answer, a published story, one waiting for review.
  const question = await CommunityPost.create({
    kind: "question", author: people.rakib._id, status: "published", publishedAt: ago(10), reviewedBy: people.admin._id, reviewedAt: ago(10),
    title: "How long did the German student visa take in Dhaka?", country: "Germany",
    body: "I am finishing my EEE degree and plan to apply for master's programmes in Germany next year. For those who went recently: how many weeks did the visa take after the embassy appointment?",
  });
  await CommunityAnswer.create({
    post: question._id, author: people.farhana._id, status: "published", publishedAt: ago(9), reviewedBy: people.admin._id, reviewedAt: ago(9),
    body: "It took me about six weeks after the appointment. Book the appointment as early as you can, and have the blocked account confirmation ready before you go.",
  });
  await CommunityPost.create({
    kind: "story", author: people.farhana._id, status: "published", publishedAt: ago(20), reviewedBy: people.admin._id, reviewedAt: ago(20),
    title: "From Khulna to a fully funded master's in Germany", country: "Germany", programme: "Rheinwald Excellence Scholarship",
    body: "I applied to six programmes and got two offers. What made the difference was rewriting my statement of purpose around one clear research interest, and asking my thesis supervisor for a detailed reference letter.\n\nStart your IELTS early and keep every document scanned in one folder.",
  });
  await CommunityPost.create({
    kind: "question", author: people.tanvir._id, status: "pending", anonymous: true,
    title: "Is a research proposal needed for a Canadian PhD?", country: "Canada",
    body: "Some Canadian universities ask for a research statement and others do not. Should I contact supervisors before applying, and how long should the statement be?",
  });

  await Notification.create({ user: people.admin._id, type: "community", title: "New community question to review", message: "A member wrote \"Is a research proposal needed for a Canadian PhD?\".", link: "/admin/community" });

  return {
    people: Object.values(people).map((p) => ({ name: p.fullName, email: p.email, role: p.role })),
    opportunities: Object.keys(opps).length,
    applications: applications.length,
    guides: guides.length,
  };
}

// ---------- the parts, shared by the demo database and the live-site demo ----------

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

// The fictional opportunities, verified, with a clear "fictional" note and example.com links.
async function createDemoOpportunities(createdBy, status) {
  const opps = {};
  for (const o of DEMO_OPPORTUNITIES) {
    const { key, deadlineDays, timeZone, bd, rolling, ...fields } = o;
    opps[key] = await Opportunity.create({
      ...fields,
      categories: [fields.type === "fellowship" ? "fellowships-internships" : fields.type === "university" ? "university-programs" : "scholarships"],
      description: `${fields.organization} offers this ${fields.type === "university" ? "programme" : fields.type} to international students. ${FICTIONAL}`,
      aboutOrganization: `${fields.organization} is a fictional university created for GLOBENTRA demonstrations.`,
      eligibility: "International applicants with a good academic record and the English level below.",
      englishRequirements: fields.ieltsMin ? `IELTS ${fields.ieltsMin} overall, or an equivalent test.` : "",
      deadline: rolling ? null : closesIn(deadlineDays, timeZone), deadlineTimeZone: rolling ? "" : timeZone, rollingDeadline: Boolean(rolling),
      officialLink: `${DEMO_LINK}${key}`,
      bangladeshEligibility: { status: bd, note: bd === "confirmed" ? "Bangladeshi applicants are eligible (demo)." : "" },
      verified: true, lastVerifiedAt: ago(5), status, createdBy,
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
// Demo students (example.com) and the fictional listings, added as DRAFTS so the public sees
// nothing until the owner publishes them for a presentation. No community posts (those would be
// public), no fake admin (the owner uses their own), no other data is touched.

const DEMO_LINK = "https://example.com/demo/";
const DEMO_LINK_MATCH = /^https:\/\/example\.com\/demo\//;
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
  const users = await User.find({ email: { $in: studentEmails() } }).select("_id").lean();
  for (const u of users) await removeUserAndData(u._id);
  const ids = (await Opportunity.find({ officialLink: DEMO_LINK_MATCH }).select("_id").lean()).map((o) => o._id);
  await SavedOpportunity.deleteMany({ opportunity: { $in: ids } });
  const { deletedCount } = await Opportunity.deleteMany({ _id: { $in: ids } });
  return { students: users.length, opportunities: deletedCount };
}

// Empties the demo database (only ever called after demoUri() approved its name).
export async function resetDemo() {
  const name = mongoose.connection.db.databaseName;
  if (!/demo/i.test(name)) throw new Error(`Refusing to empty "${name}": not a demo database`);
  await mongoose.connection.db.dropDatabase();
}

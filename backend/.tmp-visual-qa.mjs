// Temporary visual-QA server. Runs against a throwaway database (name ends "_uiqa")
// and listens on port 5000 so the existing frontend can talk to it. Deleted after use.
import "dotenv/config";
import assert from "node:assert/strict";

const realUri = process.env.MONGODB_URI;
const withoutQuery = realUri.split("?")[0];
const query = realUri.includes("?") ? `?${realUri.split("?").slice(1).join("?")}` : "";
const at = withoutQuery.indexOf("@");
const slashAfterHost = withoutQuery.indexOf("/", at === -1 ? 0 : at);
const baseUri = slashAfterHost === -1 ? withoutQuery : withoutQuery.slice(0, slashAfterHost);
const TEST_DB = "globentra_uiqa";
process.env.MONGODB_URI = `${baseUri}/${TEST_DB}${query}`;
process.env.PORT = "5000";
process.env.CLIENT_URL = "http://localhost:5173";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

await import("./src/server.js");
for (let i = 0; i < 40; i += 1) {
  try {
    const res = await fetch("http://127.0.0.1:5000/api/health");
    if (res.ok) break;
  } catch { /* not ready */ }
  await wait(250);
}

const mongoose = (await import("mongoose")).default;
assert.ok(mongoose.connection.name.endsWith("_uiqa"), "refusing to seed outside the QA database");
await mongoose.connection.dropDatabase();

const { default: User } = await import("./src/models/user.js");
const { default: Opportunity } = await import("./src/models/opportunity.js");
const { default: Category } = await import("./src/models/category.js");
const { default: Homepage } = await import("./src/models/homepage.js");

const admin = await User.create({ fullName: "Amina Rahman", email: "qa-admin@example.test", password: "Qa!Test12345", role: "admin" });
await User.create({ fullName: "Tanvir Ahmed", email: "qa-user@example.test", password: "Qa!Test12345", role: "applicant" });
await User.create({ fullName: "Nusrat Jahan", email: "qa-user2@example.test", password: "Qa!Test12345", role: "applicant" });

await Category.create([
  { name: "Scholarships", slug: "scholarships", kind: "category", order: 1 },
  { name: "Fellowships and Internships", slug: "fellowships-internships", kind: "category", order: 2 },
  { name: "Exchange Programs", slug: "exchange-programs", kind: "category", order: 3 },
  { name: "Online Courses and Certifications", slug: "online-courses", kind: "category", order: 4 },
  { name: "International Conferences and Grants", slug: "conferences-grants", kind: "category", order: 5 },
  { name: "University Programs", slug: "university-programs", kind: "category", order: 6 },
]);

const base = {
  description: "A detailed description used only in the disposable visual-QA database. It explains who the opportunity is for and what it covers.",
  officialLink: "https://example.com/apply",
  createdBy: admin._id,
  verified: true,
  bangladeshEligibility: { status: "confirmed", note: "Open to Bangladeshi applicants." },
};
const day = 24 * 60 * 60 * 1000;
const pub1 = await Opportunity.create({
  ...base, title: "Swedish Institute Scholarship for Global Professionals 2027/28",
  type: "scholarship", country: "Sweden", organization: "Swedish Institute",
  categories: ["scholarships"], fundingType: "fully-funded", degreeLevels: ["master"],
  deadline: new Date(Date.now() + 12 * day), image: "/images/hero-campus.svg", status: "published",
});
const pub2 = await Opportunity.create({
  ...base, title: "Erasmus Mundus Joint Masters Scholarships 2027/28",
  type: "scholarship", country: "Europe (multiple countries)", organization: "Erasmus+ (European Union)",
  categories: ["scholarships"], fundingType: "fully-funded", degreeLevels: ["master", "phd"],
  deadline: new Date(Date.now() + 45 * day), status: "published",
});
const pub3 = await Opportunity.create({
  ...base, title: "Erasmus+ International Credit Mobility (Study Exchange in Europe)",
  type: "exchange", country: "Europe (partner universities)", organization: "Erasmus+ (European Union)",
  categories: ["exchange-programs"], fundingType: "partially-funded", status: "published",
});
const pub4 = await Opportunity.create({
  ...base, title: "Introduction to Computer Science (Harvard)",
  type: "course", country: "Online", organization: "Harvard University",
  categories: ["online-courses"], fundingType: "not-applicable",
  deadline: new Date(Date.now() + 5 * day), status: "published",
});
const draft1 = await Opportunity.create({
  ...base, title: "Chevening Scholarships 2027/28",
  type: "scholarship", country: "United Kingdom", organization: "UK Government",
  categories: ["scholarships"], fundingType: "fully-funded", degreeLevels: ["master"],
  deadline: new Date(Date.now() + 60 * day), status: "draft", verified: false,
});
const draft2 = await Opportunity.create({
  ...base, title: "DAAD Helmut-Schmidt-Programme",
  type: "scholarship", country: "Germany", organization: "DAAD",
  categories: ["scholarships"], fundingType: "fully-funded", degreeLevels: ["master"],
  status: "draft", verified: false,
});
await Opportunity.create({
  ...base, title: "Global Youth Summit 2026",
  type: "event", country: "France", organization: "Global Youth Network",
  categories: ["conferences-grants"], status: "archived",
});

await Homepage.create({
  _id: "homepage",
  status: "published",
  heroHeading: "Your dreams deserve a global destination.",
  heroSubtitle: "Discover international scholarships, explore universities and prepare your application documents with guidance designed around your future.",
  primaryCtaText: "Explore opportunities",
  primaryCtaLink: "/opportunities",
  secondaryCtaText: "Meet your AI guide",
  secondaryCtaLink: "#ai-assistant",
  featuredOpportunityIds: [pub1._id, pub2._id, pub3._id],
  featuredDestinations: [
    { country: "Sweden", label: "Sweden" },
    { country: "Germany", label: "Germany" },
    { country: "United Kingdom", label: "United Kingdom" },
    { country: "Canada", label: "Canada" },
  ],
});

console.log("QA VISUAL SERVER READY");
console.log("login: qa-admin@example.test / Qa!Test12345");
console.log("ids:", { pub1: String(pub1._id), draft1: String(draft1._id), draft2: String(draft2._id) });

// A starter set of service options (Phase 6): realistic packages of help for each service, so the
// service pages show what GLOBENTRA can do. The command line is src/seed/serviceOptionsSample.js
// (npm run services:sample); tested in tests/serviceOptions.test.js.
//
// Honest by design:
// - options describe help by PLACE ("recognised private hospitals in Chennai"), never a named
//   hospital, agency or employer: GLOBENTRA has no partnerships to advertise;
// - real public programmes are named where they exist (Japan's Specified Skilled Worker visa,
//   South Korea's EPS through BOESL, Canada's family sponsorship, WES), because those are facts;
// - every cost is an ESTIMATE in taka and says what it covers; admins can edit or hide any option.
import ServiceOption from "../models/serviceOption.js";
import { SAMPLE_OPTIONS_BANGLA } from "./serviceOptionsBangla.js";
import { MORE_SERVICE_OPTIONS } from "./serviceOptionsMore.js";

export const SAMPLE_SERVICE_OPTIONS = [
  // ---------------------------------------------------------------- medical
  {
    service: "medical", tag: "Popular", title: "Knee replacement in Chennai", country: "India", city: "Chennai",
    summary: "Chennai is one of the most visited cities for orthopaedic surgery from Bangladesh. We compare recognised private hospitals for you and arrange everything from the first video consultation to your follow-up at home.",
    includes: ["A shortlist of 3 recognised hospitals with their written estimates", "A video consultation with the surgeon before you travel", "The hospital's invitation letter for your medical visa", "A room near the hospital, airport pickup and an interpreter", "Follow-up calls after you return home"],
    costFrom: 600000, costTo: 900000, costNote: "One knee: surgery and hospital stay. Flights and your stay are extra.", duration: "2 to 3 weeks in India",
  },
  {
    service: "medical", title: "Full heart check-up in Bangkok", country: "Thailand", city: "Bangkok",
    summary: "A complete cardiac check-up (ECG, echo, stress test and a specialist's review) in internationally accredited hospitals, with results explained to you in Bangla by our team.",
    includes: ["Choosing a hospital and the right check-up package", "Booking the appointment and your visa papers", "A hotel near the hospital and airport transfers", "Your reports translated and explained"],
    costFrom: 60000, costTo: 150000, costNote: "The check-up itself. Flights and hotel are extra.", duration: "3 to 5 days",
  },
  {
    service: "medical", title: "Second opinion on a cancer diagnosis (online)", country: "", city: "",
    summary: "Not sure about a diagnosis or treatment plan? Specialists abroad review your reports and scans online and send a written opinion. No travel needed.",
    includes: ["Collecting and translating your reports and scans", "Choosing a specialist hospital in India or Singapore", "A written opinion, explained to you by our team", "Help planning the next step, at home or abroad"],
    costFrom: 15000, costTo: 40000, costNote: "The hospital's review fee.", duration: "7 to 10 days", sortOrder: 1,
  },
  {
    service: "medical", title: "Eye surgery (cataract or LASIK) in Kolkata", country: "India", city: "Kolkata",
    summary: "A short trip for cataract or LASIK surgery at well-known eye hospitals, a few hours from Dhaka.",
    includes: ["Comparing eye hospitals and their prices", "Booking tests and surgery on the same trip", "Medical visa papers and a nearby hotel", "Post-surgery check-up reminders"],
    costFrom: 80000, costTo: 200000, costNote: "Both eyes, depending on the lens or method.", duration: "5 to 7 days", sortOrder: 2,
  },

  // ---------------------------------------------------------------- travel
  {
    service: "travel", tag: "Popular", title: "Malaysia family holiday: Kuala Lumpur and Langkawi", country: "Malaysia", city: "Kuala Lumpur",
    summary: "A relaxed 7-day family trip: city sights, the Petronas Towers and Genting, then beaches and cable cars in Langkawi.",
    includes: ["A day-by-day plan made for your family", "eVisa application help", "Choosing flights and family-friendly hotels", "Travel insurance information"],
    costFrom: 120000, costTo: 180000, costNote: "Per person: flights, hotels and visa. Meals and shopping extra.", duration: "7 days",
  },
  {
    service: "travel", title: "Umrah with your family", country: "Saudi Arabia", city: "Makkah and Madinah",
    summary: "We help you compare licensed Umrah agencies, understand the visa and plan hotels close to the Haram, so the journey is about worship, not worry.",
    includes: ["Comparing licensed agencies and what their packages really include", "Visa and vaccination requirements", "Hotels close to the Haram in Makkah and Madinah", "Help for elderly travellers (wheelchairs, ground floors)"],
    costFrom: 160000, costTo: 250000, costNote: "Per person, depending on the season and hotel.", duration: "10 to 14 days",
  },
  {
    service: "travel", title: "Thailand: Bangkok and Phuket", country: "Thailand", city: "Bangkok",
    summary: "Temples and markets in Bangkok, then islands and beaches around Phuket. Good for couples and friends.",
    includes: ["An itinerary with island trips", "Thai visa papers and bank statement checklist", "Flights and hotels within your budget", "Safety tips and emergency numbers"],
    costFrom: 90000, costTo: 140000, costNote: "Per person: flights, hotels and visa.", duration: "6 days", sortOrder: 1,
  },
  {
    service: "travel", title: "Nepal: Kathmandu and Pokhara", country: "Nepal", city: "Kathmandu",
    summary: "Mountains, lakes and old temples, one short flight from Dhaka. A good first trip abroad.",
    includes: ["A plan for Kathmandu, Pokhara and a sunrise view of the Himalayas", "What you need for the visa on arrival", "Hotels, local transport and a trusted guide", "Budget for the whole trip"],
    costFrom: 55000, costTo: 85000, costNote: "Per person: flights, hotels and local travel.", duration: "5 days", sortOrder: 2,
  },
  {
    service: "travel", title: "First trip to Europe (Schengen visa)", country: "France", city: "Paris",
    summary: "Paris, Rome and the Swiss Alps in one trip. The hard part is the Schengen visa: we help you prepare a strong, honest application.",
    includes: ["A route through 3 or 4 countries", "Schengen visa document checklist and appointment help", "Travel insurance that meets the visa rules", "Hotels and trains booked in the right order for the visa"],
    costFrom: 450000, costTo: 650000, costNote: "Per person, for 10 days.", duration: "10 days", sortOrder: 3,
  },

  // ---------------------------------------------------------------- jobs
  {
    service: "jobs", tag: "Popular", title: "Japan: Specified Skilled Worker jobs", country: "Japan", city: "",
    summary: "Japan's Specified Skilled Worker (SSW) visa is open to Bangladeshis in fields such as caregiving, food service, construction and manufacturing. You need basic Japanese (JLPT N4 or JFT-Basic) and a skills test.",
    includes: ["Choosing a field that matches your experience", "A plan for the Japanese language and skills tests", "Checking that an employer or agency is genuine", "Contract and salary review before you sign"],
    costFrom: 40000, costTo: 80000, costNote: "Language course and test fees. A genuine job offer is never sold.", duration: "6 to 12 months to get ready",
  },
  {
    service: "jobs", title: "South Korea: EPS jobs through BOESL", country: "South Korea", city: "",
    summary: "Korea's Employment Permit System (EPS) recruits Bangladeshi workers only through the government agency BOESL, at a low official cost. You pass the EPS-TOPIK Korean test, then wait to be chosen by an employer.",
    includes: ["How to register for EPS-TOPIK when BOESL announces it", "A study plan for the Korean test", "What happens after you pass, step by step", "Warnings about agents who promise a Korea visa for money"],
    costFrom: 5000, costTo: 40000, costNote: "Test fee and a Korean course. Official migration costs are low.", duration: "6 to 18 months", sortOrder: 1,
  },
  {
    service: "jobs", title: "Skilled trades in the UAE and Saudi Arabia", country: "United Arab Emirates", city: "Dubai",
    summary: "Electricians, plumbers, welders, drivers and technicians are in demand in the Gulf. We help you find real employers, read the contract and complete BMET clearance.",
    includes: ["Checking the employer and the recruiting agency's licence", "Reading your contract: salary, hours, housing, return ticket", "BMET registration and clearance", "What to expect when you arrive"],
    costFrom: null, costTo: null, costNote: "Ask us: costs depend on the employer and visa.", duration: "2 to 4 months", sortOrder: 2,
  },
  {
    service: "jobs", title: "Nurses: working in the UK", country: "United Kingdom", city: "",
    summary: "The UK's NHS hires nurses from abroad. You need nursing registration with the NMC, which means an English test (IELTS or OET), a computer test (CBT) and a practical exam (OSCE) in the UK.",
    includes: ["The NMC registration steps in order", "English test targets and preparation", "Finding NHS trusts that recruit internationally", "Health and Care Worker visa guidance"],
    costFrom: 150000, costTo: 300000, costNote: "Tests and registration fees. Many employers pay back the OSCE and visa.", duration: "6 to 12 months", sortOrder: 3,
  },
  {
    service: "jobs", tag: "Free", title: "Check a job offer before you pay", country: "", city: "",
    summary: "Got an offer for Romania, Croatia, Poland, Malaysia or anywhere else? Send it to us before you pay anyone. We check the employer, the agency and the visa, and tell you honestly what we find.",
    includes: ["Does the employer exist, and is it really hiring?", "Is the agency licensed in Bangladesh?", "Does the visa match the job?", "Red flags in the contract"],
    costFrom: 0, costTo: 0, costNote: "Free.", duration: "2 to 3 working days", sortOrder: 4,
  },

  // ---------------------------------------------------------------- academic
  {
    service: "academic", tag: "Popular", title: "Postdoc in Germany", country: "Germany", city: "",
    summary: "Germany funds many postdoctoral researchers, for example through the Humboldt Research Fellowship and positions paid from professors' grants. We help you find a host and write a strong proposal.",
    includes: ["Finding a host professor in your field", "Your research proposal and academic CV", "Fellowship and position deadlines", "Research visa and moving with family"],
    costFrom: null, costTo: null, costNote: "Positions and fellowships are paid: you don't pay to apply.", duration: "6 to 12 months from first contact",
  },
  {
    service: "academic", title: "Marie Skłodowska-Curie Postdoctoral Fellowships (Europe)", country: "", city: "",
    summary: "The European Union's MSCA fellowships pay experienced researchers to work at a host in Europe for 1 to 2 years. One call a year, usually closing in September.",
    includes: ["Checking that you are eligible", "Finding a host and supervisor", "Planning and reviewing your proposal", "Timeline for the yearly call"],
    costFrom: null, costTo: null, costNote: "A funded fellowship: you don't pay to apply.", duration: "About 1 year from idea to start", sortOrder: 1,
  },
  {
    service: "academic", title: "University lecturer jobs in Malaysia and the Gulf", country: "Malaysia", city: "",
    summary: "Universities in Malaysia, Saudi Arabia, the UAE and Qatar hire lecturers with a master's or PhD. We help you find openings and prepare a strong teaching portfolio.",
    includes: ["Where these universities advertise jobs", "Your academic CV and teaching statement", "Interview practice", "Contract, salary and housing review"],
    costFrom: null, costTo: null, costNote: "Ask us for help with your application.", duration: "3 to 6 months", sortOrder: 2,
  },
  {
    service: "academic", title: "Credential evaluation (WES and others)", country: "Canada", city: "",
    summary: "Applying for jobs, study or immigration in Canada or the US often needs your degree evaluated by WES or a similar service. We help you send the right documents the first time.",
    includes: ["Which evaluation you need, and which type", "Getting sealed transcripts from your university", "Tracking your file until the report arrives"],
    costFrom: 25000, costTo: 35000, costNote: "The evaluation fee and courier, estimated.", duration: "4 to 8 weeks", sortOrder: 3,
  },

  // ---------------------------------------------------------------- relocation
  {
    service: "relocation", tag: "Popular", title: "Canada: join your spouse or parent", country: "Canada", city: "",
    summary: "Canadian citizens and permanent residents can sponsor a spouse and dependent children. We explain the process, make your document checklist and check your forms before you apply online.",
    includes: ["Is family sponsorship the right pathway for you?", "A document checklist for your family", "Proof of a genuine relationship: what helps", "Checking your forms before you submit"],
    costFrom: 100000, costTo: 140000, costNote: "Government fees for one adult, estimated. Each child adds a small fee.", duration: "About 12 months",
  },
  {
    service: "relocation", title: "UK family visa (partner)", country: "United Kingdom", city: "",
    summary: "Join a partner who is British or settled in the UK. There are financial and English rules to meet, and the costs are high, so it pays to get the application right.",
    includes: ["Checking the income and English rules for your case", "Your document checklist and translations", "The Immigration Health Surcharge explained", "Preparing for the biometrics appointment"],
    costFrom: 700000, costTo: 1000000, costNote: "Visa fee and health surcharge, estimated.", duration: "3 to 6 months", sortOrder: 1,
  },
  {
    service: "relocation", title: "Australia: skilled migration", country: "Australia", city: "",
    summary: "Skilled workers can move to Australia permanently through the points-tested visas (subclass 189 and 190). We help you understand your points and the steps.",
    includes: ["A first estimate of your points", "Skills assessment for your occupation", "English test targets", "The order of the steps and their costs"],
    costFrom: 500000, costTo: 800000, costNote: "Assessment, test and visa fees for one adult, estimated.", duration: "1 to 2 years", sortOrder: 2,
  },
  {
    service: "relocation", title: "Parents visiting their children abroad", country: "", city: "",
    summary: "Help for parents visiting children in Canada, the UK, the US or Australia: the visitor visa, insurance and a comfortable journey.",
    includes: ["The right visitor visa and its documents", "Invitation letter and proof of funds", "Health insurance for older travellers", "Wheelchair and airport assistance"],
    costFrom: 20000, costTo: 60000, costNote: "Visa fees per person, depending on the country.", duration: "1 to 3 months", sortOrder: 3,
  },
  {
    service: "relocation", tag: "Quick", title: "Document translation and attestation", country: "Bangladesh", city: "Dhaka",
    summary: "Birth, marriage and education certificates translated and attested by the right offices in Bangladesh, ready for any embassy.",
    includes: ["Which documents need attestation, and by whom", "Certified English translations", "Ministry of Foreign Affairs attestation steps", "Embassy attestation where needed"],
    costFrom: 3000, costTo: 15000, costNote: "Per set of documents, estimated.", duration: "1 to 2 weeks", sortOrder: 4,
  },
];

export async function serviceOptionsSampleStatus() {
  const [sample, total, bangla] = await Promise.all([
    ServiceOption.countDocuments({ sample: true }),
    ServiceOption.countDocuments(),
    ServiceOption.countDocuments({ sample: true, "bn.title": { $nin: ["", null] } }),
  ]);
  return { sample, total, bangla };
}

// Adds the starter options (published), with their Bangla versions. Refuses if they are already there.
export async function addServiceOptionsSample() {
  if (await ServiceOption.exists({ sample: true })) throw new Error("The starter options are already on this site. Use --remove first to add them again.");
  const created = await ServiceOption.insertMany(SAMPLE_SERVICE_OPTIONS.map((o) => ({
    sortOrder: 0, ...o, bn: SAMPLE_OPTIONS_BANGLA[o.title] || {}, status: "published", sample: true,
  })));
  return { options: created.length };
}

// For a site that got the starter options before they had Bangla versions: adds the Bangla
// version to each starter option that still has the English title and no Bangla title yet.
// Options an admin renamed or already translated are left alone.
export async function addBanglaToServiceOptionsSample() {
  let updated = 0;
  for (const [title, bn] of Object.entries(SAMPLE_OPTIONS_BANGLA)) {
    const result = await ServiceOption.updateOne(
      { sample: true, title, $or: [{ "bn.title": { $in: ["", null] } }, { bn: { $exists: false } }] },
      { $set: { bn } },
    );
    updated += result.modifiedCount;
  }
  return { options: updated };
}

// Adds the second set of options (serviceOptionsMore.js), published, with their Bangla versions.
// Safe to run again: an option whose title is already on the site (even edited or hidden by an
// admin) is skipped, so nothing is duplicated or overwritten.
export async function addMoreServiceOptions() {
  const existing = new Set((await ServiceOption.find({}, "title").lean()).map((o) => o.title));
  const fresh = MORE_SERVICE_OPTIONS.filter((o) => !existing.has(o.title));
  if (fresh.length) {
    await ServiceOption.insertMany(fresh.map((o) => ({ sortOrder: 0, ...o, status: "published", sample: true })));
  }
  return { options: fresh.length, skipped: MORE_SERVICE_OPTIONS.length - fresh.length };
}

// Removes only the starter options (ones an admin added stay, edited starter ones go too).
export async function removeServiceOptionsSample() {
  const { deletedCount } = await ServiceOption.deleteMany({ sample: true });
  return { options: deletedCount };
}

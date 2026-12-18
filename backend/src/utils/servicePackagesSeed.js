import ServicePackage from "../models/servicePackage.js";

// The starting service packages: one for each enquiry service, with GLOBENTRA's own fee in taka.
// The prices are starting points chosen for the business: admins change them, or hide or delete a
// package, in Admin -> Pricing. Each part has the price it has on its own, so the site can show
// the honest "one by one" total. Third-party costs (visa fees, hospital bills, tickets) are never
// included, and each package says so.
// Used by "npm run packages" (src/seed/servicePackages.js); tested in tests/servicePackages.test.js.
export const STARTER_PACKAGES = [
  {
    service: "medical", sortOrder: 1, title: "Treatment trip planning", price: 4500, duration: "About 7 working days", tag: "Most complete",
    summary: "We send your reports to suitable hospitals abroad, compare their replies and costs for you, and plan the medical visa, travel and stay for the patient and one companion.",
    parts: [
      { name: "Your reports sent to up to 3 suitable hospitals, and their replies collected", price: 2000 },
      { name: "A clear comparison of the hospitals' treatment plans and cost estimates", price: 1500 },
      { name: "Medical visa document checklist and appointment letter follow-up", price: 1500 },
      { name: "Travel and stay plan for the patient and one companion", price: 1000 },
    ],
    excludes: ["Hospital and doctor bills", "Visa fees, flights and hotel bills", "Medical advice or diagnosis: only doctors can give these"],
    bn: {
      title: "চিকিৎসা ভ্রমণের পরিকল্পনা", duration: "প্রায় ৭ কর্মদিবস", tag: "সবচেয়ে পূর্ণাঙ্গ",
      summary: "আপনার রিপোর্ট বিদেশের উপযুক্ত হাসপাতালে পাঠাই, তাদের উত্তর ও খরচ আপনার জন্য তুলনা করি, আর রোগী ও একজন সঙ্গীর মেডিকেল ভিসা, যাতায়াত ও থাকার পরিকল্পনা করি।",
      parts: [
        "আপনার রিপোর্ট সর্বোচ্চ ৩টি উপযুক্ত হাসপাতালে পাঠানো ও তাদের উত্তর সংগ্রহ",
        "হাসপাতালগুলোর চিকিৎসা পরিকল্পনা ও আনুমানিক খরচের সহজ তুলনা",
        "মেডিকেল ভিসার কাগজপত্রের তালিকা ও অ্যাপয়েন্টমেন্ট চিঠির খোঁজখবর",
        "রোগী ও একজন সঙ্গীর যাতায়াত ও থাকার পরিকল্পনা",
      ],
      excludes: ["হাসপাতাল ও ডাক্তারের বিল", "ভিসা ফি, বিমান ভাড়া ও হোটেলের বিল", "চিকিৎসা পরামর্শ বা রোগনির্ণয়: এগুলো শুধু ডাক্তার দিতে পারেন"],
    },
  },
  {
    service: "travel", sortOrder: 1, title: "Complete trip planner", price: 3000, duration: "About 3 working days", tag: "Popular with families",
    summary: "A day-by-day plan for your dates and budget, flight and hotel options to choose from, and a check of your visa documents before you apply.",
    parts: [
      { name: "A day-by-day itinerary for your dates and budget", price: 1200 },
      { name: "Flight and hotel options within your budget", price: 1000 },
      { name: "Visa document checklist and a review of your application before you submit it", price: 1200 },
      { name: "Travel insurance guidance", price: 300 },
    ],
    excludes: ["Visa fees, flights, hotels and insurance premiums", "Bookings are confirmed only when you pay the airline or hotel"],
    bn: {
      title: "সম্পূর্ণ ভ্রমণ পরিকল্পনা", duration: "প্রায় ৩ কর্মদিবস", tag: "পরিবারের পছন্দ",
      summary: "আপনার তারিখ ও বাজেট অনুযায়ী দিনভিত্তিক পরিকল্পনা, বেছে নেওয়ার মতো বিমান ও হোটেলের বিকল্প, আর আবেদনের আগে ভিসার কাগজপত্র যাচাই।",
      parts: [
        "আপনার তারিখ ও বাজেট অনুযায়ী দিনভিত্তিক ভ্রমণসূচি",
        "বাজেটের মধ্যে বিমান ও হোটেলের বিকল্প",
        "ভিসার কাগজপত্রের তালিকা ও জমা দেওয়ার আগে আবেদন যাচাই",
        "ভ্রমণ বিমা নিয়ে পরামর্শ",
      ],
      excludes: ["ভিসা ফি, বিমান ভাড়া, হোটেল ও বিমার প্রিমিয়াম", "বিমান সংস্থা বা হোটেলে টাকা দিলে তবেই বুকিং নিশ্চিত হয়"],
    },
  },
  {
    service: "jobs", sortOrder: 1, title: "Safe job application pack", price: 2500, duration: "About 5 working days", tag: "",
    summary: "A CV that overseas employers understand, a check of the job offer or recruiter before you pay anyone, and interview practice.",
    parts: [
      { name: "Your CV rewritten for overseas employers", price: 1200 },
      { name: "A check of one job offer or recruiter: licence, contract and warning signs", price: 800 },
      { name: "One online interview practice session (45 minutes)", price: 800 },
      { name: "Work permit document checklist", price: 500 },
    ],
    excludes: ["Fees to employers or recruiting agencies", "Visa and work permit fees", "We don't promise a job or a visa"],
    bn: {
      title: "নিরাপদ চাকরির আবেদন প্যাকেজ", duration: "প্রায় ৫ কর্মদিবস", tag: "",
      summary: "বিদেশি নিয়োগকর্তারা বোঝেন এমন সিভি, কাউকে টাকা দেওয়ার আগে চাকরির প্রস্তাব বা রিক্রুটার যাচাই, আর ইন্টারভিউয়ের অনুশীলন।",
      parts: [
        "বিদেশি নিয়োগকর্তাদের জন্য আপনার সিভি নতুন করে লেখা",
        "একটি চাকরির প্রস্তাব বা রিক্রুটার যাচাই: লাইসেন্স, চুক্তি ও সতর্কসংকেত",
        "একটি অনলাইন ইন্টারভিউ অনুশীলন (৪৫ মিনিট)",
        "ওয়ার্ক পারমিটের কাগজপত্রের তালিকা",
      ],
      excludes: ["নিয়োগকর্তা বা রিক্রুটিং এজেন্সির ফি", "ভিসা ও ওয়ার্ক পারমিটের ফি", "আমরা চাকরি বা ভিসার প্রতিশ্রুতি দিই না"],
    },
  },
  {
    service: "academic", sortOrder: 1, title: "Academic application pack", price: 4000, duration: "About 7 working days", tag: "",
    summary: "A list of fellowships and positions that fit your field, with deadlines, plus a review of your academic CV and cover letter and interview preparation.",
    parts: [
      { name: "10 fellowships or positions matched to your field, with deadlines", price: 1200 },
      { name: "Academic CV review", price: 1200 },
      { name: "Cover letter or research statement editing", price: 1500 },
      { name: "One interview preparation session", price: 1000 },
    ],
    excludes: ["Application fees", "Travel and visa fees", "We don't promise selection"],
    bn: {
      title: "একাডেমিক আবেদন প্যাকেজ", duration: "প্রায় ৭ কর্মদিবস", tag: "",
      summary: "আপনার বিষয়ের সঙ্গে মেলে এমন ফেলোশিপ ও পদের তালিকা, শেষ তারিখসহ, আর আপনার একাডেমিক সিভি ও কভার লেটার যাচাই এবং ইন্টারভিউয়ের প্রস্তুতি।",
      parts: [
        "আপনার বিষয়ের সঙ্গে মেলে এমন ১০টি ফেলোশিপ বা পদ, শেষ তারিখসহ",
        "একাডেমিক সিভি যাচাই",
        "কভার লেটার বা গবেষণা বিবৃতি সম্পাদনা",
        "একটি ইন্টারভিউ প্রস্তুতি সেশন",
      ],
      excludes: ["আবেদন ফি", "যাতায়াত ও ভিসা ফি", "আমরা নির্বাচিত হওয়ার প্রতিশ্রুতি দিই না"],
    },
  },
  {
    service: "relocation", sortOrder: 1, title: "Family move starter pack", price: 5000, duration: "About 10 working days", tag: "",
    summary: "The main ways to move to your chosen country, with official sources, a document checklist for every family member, a first-year cost plan and a consultation.",
    parts: [
      { name: "Overview of the main pathways for your country, with official sources", price: 1500 },
      { name: "Document checklist for every family member", price: 1500 },
      { name: "Cost-of-living plan for your first year", price: 1500 },
      { name: "One 45-minute consultation", price: 1500 },
    ],
    excludes: ["Visa and government fees", "Lawyers' fees", "This is general guidance, not legal advice"],
    bn: {
      title: "পরিবার নিয়ে বিদেশে যাওয়ার প্রাথমিক প্যাকেজ", duration: "প্রায় ১০ কর্মদিবস", tag: "",
      summary: "আপনার পছন্দের দেশে যাওয়ার প্রধান পথগুলো, সরকারি উৎসসহ, পরিবারের প্রত্যেকের কাগজপত্রের তালিকা, প্রথম বছরের খরচের পরিকল্পনা আর একটি পরামর্শ সেশন।",
      parts: [
        "আপনার দেশের জন্য প্রধান পথগুলোর সারসংক্ষেপ, সরকারি উৎসসহ",
        "পরিবারের প্রত্যেক সদস্যের কাগজপত্রের তালিকা",
        "প্রথম বছরের জীবনযাত্রার খরচের পরিকল্পনা",
        "একটি ৪৫ মিনিটের পরামর্শ সেশন",
      ],
      excludes: ["ভিসা ও সরকারি ফি", "আইনজীবীর ফি", "এটি সাধারণ নির্দেশনা, আইনি পরামর্শ নয়"],
    },
  },
];

// Adds the starting packages that are not there yet (same service and title), published.
export async function addStarterPackages() {
  let added = 0;
  let skipped = 0;
  for (const pkg of STARTER_PACKAGES) {
    if (await ServicePackage.exists({ service: pkg.service, title: pkg.title })) { skipped += 1; continue; }
    await ServicePackage.create({ ...pkg, status: "published", starter: true });
    added += 1;
  }
  return { added, skipped };
}

// Removes only the packages this script added (admins' own packages stay).
export async function removeStarterPackages() {
  const { deletedCount } = await ServicePackage.deleteMany({ starter: true });
  return { removed: deletedCount };
}

export async function starterPackagesStatus() {
  const [total, published, starter] = await Promise.all([
    ServicePackage.countDocuments({}),
    ServicePackage.countDocuments({ status: "published" }),
    ServicePackage.countDocuments({ starter: true }),
  ]);
  return { total, published, starter };
}

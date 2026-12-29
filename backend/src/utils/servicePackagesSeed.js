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
  // ---- Paid, start-to-finish help ("Apply and pay" on the Pricing page) ----
  {
    service: "study", sortOrder: 1, title: "Complete university application file", price: 12000, duration: "About 10 working days", tag: "Most complete",
    summary: "We prepare your whole application for one university programme: a document checklist, your SOP and CV, a check of every form and file, and a final review before you submit.",
    parts: [
      { name: "Document checklist for your chosen university and programme", price: 1500 },
      { name: "Statement of purpose written with you, up to 2 rounds of changes", price: 4000 },
      { name: "Academic CV prepared in the university's preferred format", price: 2000 },
      { name: "Check of the application form, transcripts and certificates", price: 3000 },
      { name: "Final review call before you submit", price: 2500 },
    ],
    excludes: ["University application fees", "Translation and notarisation costs", "An admission decision: only the university decides"],
    requirements: ["Passport (photo page)", "SSC and HSC certificates and transcripts", "Bachelor's transcript, if you have one", "English test result (IELTS, TOEFL, Duolingo), if you have one", "Your CV or a list of your activities"],
    bn: {
      title: "সম্পূর্ণ বিশ্ববিদ্যালয় আবেদন ফাইল", duration: "প্রায় ১০ কর্মদিবস", tag: "সবচেয়ে পূর্ণাঙ্গ",
      summary: "একটি বিশ্ববিদ্যালয়ের প্রোগ্রামের জন্য আপনার পুরো আবেদন তৈরি করি: কাগজপত্রের তালিকা, এসওপি ও সিভি, প্রতিটি ফর্ম ও ফাইল যাচাই, আর জমা দেওয়ার আগে শেষবার দেখে দেওয়া।",
      parts: [
        "আপনার বেছে নেওয়া বিশ্ববিদ্যালয় ও প্রোগ্রামের কাগজপত্রের তালিকা",
        "আপনার সঙ্গে মিলে লেখা স্টেটমেন্ট অব পারপাস, সর্বোচ্চ ২ বার সংশোধন",
        "বিশ্ববিদ্যালয়ের পছন্দের ধরনে একাডেমিক সিভি",
        "আবেদন ফর্ম, ট্রান্সক্রিপ্ট ও সনদ যাচাই",
        "জমা দেওয়ার আগে শেষ পর্যালোচনা কল",
      ],
      excludes: ["বিশ্ববিদ্যালয়ের আবেদন ফি", "অনুবাদ ও নোটারির খরচ", "ভর্তির সিদ্ধান্ত: এটি শুধু বিশ্ববিদ্যালয় নেয়"],
      requirements: ["পাসপোর্ট (ছবির পাতা)", "এসএসসি ও এইচএসসি সনদ ও ট্রান্সক্রিপ্ট", "স্নাতকের ট্রান্সক্রিপ্ট, থাকলে", "ইংরেজি পরীক্ষার ফল (IELTS, TOEFL, Duolingo), থাকলে", "আপনার সিভি বা কার্যক্রমের তালিকা"],
    },
  },
  {
    service: "study", sortOrder: 2, title: "Scholarship application assistance", price: 8000, duration: "About 7 working days", tag: "",
    summary: "Help with one scholarship application: we check that you are eligible, plan the documents, write the scholarship essay with you and review the whole application.",
    parts: [
      { name: "Eligibility check against the scholarship's official rules", price: 1000 },
      { name: "Scholarship essay or motivation letter written with you", price: 3500 },
      { name: "Recommendation letter guidance for your referees", price: 1500 },
      { name: "Review of the full application before you submit", price: 2500 },
    ],
    excludes: ["Any scholarship fee", "A scholarship decision: only the provider decides"],
    requirements: ["The scholarship's name or link", "Your transcripts and certificates", "Your CV", "English test result, if you have one"],
    bn: {
      title: "বৃত্তির আবেদনে সহায়তা", duration: "প্রায় ৭ কর্মদিবস", tag: "",
      summary: "একটি বৃত্তির আবেদনে সাহায্য: আপনি যোগ্য কি না দেখি, কাগজপত্রের পরিকল্পনা করি, আপনার সঙ্গে বৃত্তির প্রবন্ধ লিখি এবং পুরো আবেদন পর্যালোচনা করি।",
      parts: [
        "বৃত্তির সরকারি নিয়ম অনুযায়ী যোগ্যতা যাচাই",
        "আপনার সঙ্গে মিলে লেখা বৃত্তির প্রবন্ধ বা মোটিভেশন লেটার",
        "সুপারিশকারীদের জন্য রেকমেন্ডেশন লেটারের নির্দেশনা",
        "জমা দেওয়ার আগে পুরো আবেদনের পর্যালোচনা",
      ],
      excludes: ["বৃত্তির যেকোনো ফি", "বৃত্তির সিদ্ধান্ত: এটি শুধু প্রদানকারী নেয়"],
      requirements: ["বৃত্তির নাম বা লিংক", "আপনার ট্রান্সক্রিপ্ট ও সনদ", "আপনার সিভি", "ইংরেজি পরীক্ষার ফল, থাকলে"],
    },
  },
  {
    service: "study", sortOrder: 3, title: "CV, SOP and motivation letter package", price: 5500, duration: "About 5 working days", tag: "Popular",
    summary: "Your three main application documents written or improved with you, for one target programme or scholarship.",
    parts: [
      { name: "Academic CV", price: 1500 },
      { name: "Statement of purpose", price: 2500 },
      { name: "Motivation letter", price: 2000 },
    ],
    excludes: ["Documents for more than one target (each extra target is quoted separately)"],
    requirements: ["Your current CV, if you have one", "Your transcripts", "The programme or scholarship you are applying to"],
    bn: {
      title: "সিভি, এসওপি ও মোটিভেশন লেটার প্যাকেজ", duration: "প্রায় ৫ কর্মদিবস", tag: "জনপ্রিয়",
      summary: "একটি প্রোগ্রাম বা বৃত্তির জন্য আপনার তিনটি প্রধান আবেদন-কাগজ আপনার সঙ্গে মিলে লেখা বা উন্নত করা।",
      parts: ["একাডেমিক সিভি", "স্টেটমেন্ট অব পারপাস", "মোটিভেশন লেটার"],
      excludes: ["একাধিক লক্ষ্যের জন্য কাগজ (প্রতিটি বাড়তি লক্ষ্যের দাম আলাদা জানানো হয়)"],
      requirements: ["আপনার বর্তমান সিভি, থাকলে", "আপনার ট্রান্সক্রিপ্ট", "যে প্রোগ্রাম বা বৃত্তিতে আবেদন করছেন"],
    },
  },
  {
    service: "study", sortOrder: 4, title: "Study abroad documentation", price: 5500, duration: "About 7 working days", tag: "",
    summary: "After you get an offer: the document list for your student visa, a check of your financial documents and offer letter, and help with the visa application form.",
    parts: [
      { name: "Student visa document checklist for your country", price: 1500 },
      { name: "Check of bank statements, sponsor letter and offer letter", price: 2000 },
      { name: "Help filling in the student visa application form", price: 1500 },
      { name: "Visa interview practice session", price: 1000 },
    ],
    excludes: ["Visa, embassy and VFS fees", "Health insurance and travel costs", "A visa decision: only the embassy decides"],
    requirements: ["Passport (photo page)", "University offer letter", "Bank statements or sponsor documents", "Academic certificates"],
    bn: {
      title: "বিদেশে পড়াশোনার কাগজপত্র", duration: "প্রায় ৭ কর্মদিবস", tag: "",
      summary: "অফার পাওয়ার পর: আপনার স্টুডেন্ট ভিসার কাগজপত্রের তালিকা, আর্থিক কাগজ ও অফার লেটার যাচাই এবং ভিসা আবেদন ফর্ম পূরণে সাহায্য।",
      parts: [
        "আপনার দেশের স্টুডেন্ট ভিসার কাগজপত্রের তালিকা",
        "ব্যাংক স্টেটমেন্ট, স্পন্সর লেটার ও অফার লেটার যাচাই",
        "স্টুডেন্ট ভিসা আবেদন ফর্ম পূরণে সাহায্য",
        "ভিসা ইন্টারভিউ অনুশীলন সেশন",
      ],
      excludes: ["ভিসা, দূতাবাস ও ভিএফএস ফি", "স্বাস্থ্যবিমা ও যাতায়াতের খরচ", "ভিসার সিদ্ধান্ত: এটি শুধু দূতাবাস নেয়"],
      requirements: ["পাসপোর্ট (ছবির পাতা)", "বিশ্ববিদ্যালয়ের অফার লেটার", "ব্যাংক স্টেটমেন্ট বা স্পন্সরের কাগজ", "শিক্ষাগত সনদ"],
    },
  },
  {
    service: "travel", sortOrder: 2, title: "Visa application assistance", price: 3000, duration: "About 5 working days", tag: "",
    summary: "Help with one visit or tourist visa application: the official document list, a check of your documents and form, and a cover letter.",
    parts: [
      { name: "Official document checklist for your destination", price: 800 },
      { name: "Check of your documents and application form", price: 1500 },
      { name: "Cover letter for the embassy", price: 1200 },
    ],
    excludes: ["Visa, embassy and VFS fees", "Flights and hotel bookings", "A visa decision: only the embassy decides"],
    requirements: ["Passport (photo page)", "Bank statement for the last 6 months", "Job, business or study proof", "Your travel dates and plan"],
    bn: {
      title: "ভিসা আবেদনে সহায়তা", duration: "প্রায় ৫ কর্মদিবস", tag: "",
      summary: "একটি ভ্রমণ বা ট্যুরিস্ট ভিসার আবেদনে সাহায্য: সরকারি কাগজপত্রের তালিকা, আপনার কাগজ ও ফর্ম যাচাই এবং একটি কভার লেটার।",
      parts: ["আপনার গন্তব্যের সরকারি কাগজপত্রের তালিকা", "আপনার কাগজপত্র ও আবেদন ফর্ম যাচাই", "দূতাবাসের জন্য কভার লেটার"],
      excludes: ["ভিসা, দূতাবাস ও ভিএফএস ফি", "বিমান ও হোটেল বুকিং", "ভিসার সিদ্ধান্ত: এটি শুধু দূতাবাস নেয়"],
      requirements: ["পাসপোর্ট (ছবির পাতা)", "গত ৬ মাসের ব্যাংক স্টেটমেন্ট", "চাকরি, ব্যবসা বা পড়াশোনার প্রমাণ", "ভ্রমণের তারিখ ও পরিকল্পনা"],
    },
  },
  {
    service: "medical", sortOrder: 2, title: "Medical treatment abroad documentation", price: 2500, duration: "About 5 working days", tag: "",
    summary: "Your medical papers made ready for a hospital abroad and the medical visa: a summary of your reports, the visa document list and a check of the hospital's letter.",
    parts: [
      { name: "Your reports organised into one clear summary file", price: 1200 },
      { name: "Medical visa document checklist", price: 800 },
      { name: "Check of the hospital's invitation or appointment letter", price: 1000 },
    ],
    excludes: ["Hospital, doctor and visa fees", "Medical advice or diagnosis: only doctors can give these"],
    requirements: ["Recent medical reports and prescriptions", "Passport of the patient and companion", "Any letter from a hospital abroad"],
    bn: {
      title: "বিদেশে চিকিৎসার কাগজপত্র", duration: "প্রায় ৫ কর্মদিবস", tag: "",
      summary: "বিদেশের হাসপাতাল ও মেডিকেল ভিসার জন্য আপনার চিকিৎসার কাগজ প্রস্তুত: রিপোর্টের সারসংক্ষেপ, ভিসার কাগজপত্রের তালিকা ও হাসপাতালের চিঠি যাচাই।",
      parts: ["আপনার রিপোর্টগুলো একটি সহজ সারসংক্ষেপ ফাইলে সাজানো", "মেডিকেল ভিসার কাগজপত্রের তালিকা", "হাসপাতালের আমন্ত্রণ বা অ্যাপয়েন্টমেন্ট চিঠি যাচাই"],
      excludes: ["হাসপাতাল, ডাক্তার ও ভিসা ফি", "চিকিৎসা পরামর্শ বা রোগনির্ণয়: এগুলো শুধু ডাক্তার দিতে পারেন"],
      requirements: ["সাম্প্রতিক মেডিকেল রিপোর্ট ও প্রেসক্রিপশন", "রোগী ও সঙ্গীর পাসপোর্ট", "বিদেশের হাসপাতালের যেকোনো চিঠি"],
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

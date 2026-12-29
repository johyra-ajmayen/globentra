// The DEMO guide's answers about GLOBENTRA's five services beyond study abroad (medical treatment,
// travel, overseas jobs, academic careers, relocation), a medical emergency, and the person's own
// enquiries. English and Bangla. Used by utils/aiAssistant.js (mockReply).
//
// Honest by design: the guide explains what the team can help with and how to ask (free, a
// reference, a reply within 2 working days). It never diagnoses, never names hospitals, employers,
// prices or visa rules of its own: the only options it lists are the ones the admin published on
// the service's page (Admin -> Service options), with their own estimates.
import ServiceInterest, { FINAL_STATUSES, statusOf } from "../models/serviceInterest.js";
import ServiceOption from "../models/serviceOption.js";

const has = (text, patterns) => patterns.some((p) => p.test(text));

// A medical emergency: send the person to emergency care first, never to a form.
const EMERGENCY = [
  /\bemergency\b/, /\bchest pain\b/, /\bcan'?t breathe\b/, /\b(not|isn'?t) breathing\b/, /\bunconscious\b/, /\bheavy bleeding\b/,
  /\bstroke\b/, /\bheart attack\b/, /\bsuicid\w*/, /\bpoison\w*/,
  /জরুরি/, /বুকে ব্যথা/, /শ্বাস নিতে পারছ/, /অজ্ঞান/, /রক্তক্ষরণ/, /স্ট্রোক/, /হার্ট অ্যাটাক/, /আত্মহত্যা/, /বিষ খে/,
];

// Which service a question is about. Academic first: "lecturer job" is an academic question.
const SERVICE_WORDS = [
  ["academic", [/\bpost-?docs?\b/, /\blecturer\w*/, /\bprofessor\w*/, /\bresearch (position|job|post|grant)s?\b/, /\bfaculty (position|job)s?\b/, /\bacademic (career|job|position)s?\b/, /পোস্টডক/, /প্রভাষক/, /গবেষণার (পদ|চাকরি)/, /একাডেমিক/]],
  ["medical", [/\btreatment\b/, /\bhospitals?\b/, /\bdoctors?\b/, /\bsurger(y|ies)\b/, /\bmedical\b/, /\bpatients?\b/, /\boperation\b/, /\bcheck-?up\b/, /চিকিৎসা/, /হাসপাতাল/, /ডাক্তার/, /অপারেশন/, /রোগী/]],
  ["jobs", [/\bjobs?\b/, /\bwork (abroad|overseas|permit)\b/, /\bemployers?\b/, /\brecruit\w*/, /\bmanpower\b/, /\bdalal\b/, /\bagents?\b/, /\bsalar(y|ies)\b/, /চাকরি/, /দালাল/, /রিক্রুটিং/, /বেতন/]],
  ["relocation", [/\brelocat\w*/, /\bmov(e|ing) (abroad|overseas|to [a-z]+) with\b/, /\bmigrat\w*/, /\bfamily visa\b/, /\bspouse\b/, /\bdependants?\b/, /\bsettle\b/, /\bpermanent residen\w*/, /\bcitizenship\b/, /স্থানান্তর/, /স্থায়ী/, /পরিবার নিয়ে/, /নাগরিকত্ব/]],
  ["travel", [/\btour\w*/, /\bholiday\b/, /\btrip\b/, /\btravel\w*/, /\bitinerar(y|ies)\b/, /\bhotels?\b/, /\bflights?\b/, /\bumrah\b/, /\bhoneymoon\b/, /ভ্রমণ/, /ঘুরতে/, /ট্যুর/, /হোটেল/, /উমরাহ/]],
];

const MY_ENQUIRIES = [/\bmy (service )?(enquir\w*|inquir\w*|requests?)\b/, /\b(enquiry|request) (status|reference)\b/, /\b(med|trv|job|aca|rel|stu)-\d{3,}\b/, /আমার অনুরোধ/, /রেফারেন্স/];

const TEXT = {
  en: {
    names: { medical: "Medical treatment abroad", travel: "Travel and tourism", jobs: "Overseas jobs", academic: "Academic careers", relocation: "Relocation and family", study: "Study abroad help" },
    status: { new: "received", acknowledged: "acknowledged", "under-review": "under review", "waiting-customer": "waiting for your reply", proposal: "options ready", "awaiting-decision": "waiting for your decision", "in-progress": "in progress", completed: "completed", closed: "closed", cancelled: "cancelled" },
    emergency: "If this is an emergency, please don't wait for an online reply: call 999 (Bangladesh's national emergency number) or go to the nearest hospital now.\n\nGLOBENTRA can help plan treatment abroad later, but it can't give medical advice or emergency care. When the person is safe, you can ask our team about treatment options.",
    service: {
      medical: "GLOBENTRA can help you plan treatment abroad: which hospitals and doctors to consider, estimated costs (with what they include), appointments, report translation and the medical-visa paperwork.\n\nI can't diagnose, suggest medicines or promise a result: please keep following your own doctor's advice. Share only a short summary of reports at first, never full documents in a chat.",
      travel: "GLOBENTRA can help you plan a trip: destination ideas, a day-by-day plan, a hotel shortlist, a budget in taka and the documents a visa application usually needs.\n\nNothing is booked or confirmed until you agree to a price, and visa decisions are always the embassy's.",
      jobs: "GLOBENTRA can help you check a job offer before you pay anyone, prepare your CV, practise for interviews and understand the work-permit steps.\n\nA warning: never pay an agent or \"dalal\" before the employer and the offer are checked. Government-approved routes (for example through BOESL) and licensed recruiting agencies are safer. We never promise a job or a visa.",
      academic: "GLOBENTRA can help researchers and lecturers find postdoc, fellowship, teaching and research positions, and improve a CV, research statement or cover letter for them.\n\nSome positions are also listed under Explore opportunities (fellowships). Selection is always the university's or funder's decision.",
      relocation: "GLOBENTRA can help families plan a move abroad: general information about family and dependant visas from official sources, document checklists and cost-of-living planning.\n\nThis is general guidance, not legal advice: for your own case, check the official immigration website or a licensed adviser. Nobody can guarantee a visa or residence.",
    },
    options: (list) => `Options the team has published on this service's page:\n${list}`,
    ask: "To ask, use \"Ask for free help\" on the service page. It's free, you get a reference number, and the team aims to reply within 2 working days. Signed in, you can follow it in My enquiries.",
    mine: (lines) => `Your enquiries:\n${lines}\n\nOpen one in My enquiries to read the team's messages and reply.`,
    mineNone: "You have no service enquiries yet. Choose a service and use \"Ask for free help\": you'll get a reference number to follow here.",
    mineSignIn: "Sign in to see your enquiries. If you asked as a visitor, the reference number is in the confirmation email: reply to that email, or create an account with the same email address to follow it online.",
    link: { service: (name) => `${name}: options and free help`, all: "All services", mine: "My enquiries", signIn: "Sign in" },
    suggest: { medical: "How can you help with treatment abroad?", jobs: "How do I check a job offer?", travel: "Can you plan a family trip?", mine: "What's happening with my enquiry?" },
    source: "Options published by the GLOBENTRA team",
  },
  bn: {
    names: { medical: "বিদেশে চিকিৎসা", travel: "ভ্রমণ ও পর্যটন", jobs: "বিদেশে চাকরি", academic: "একাডেমিক ক্যারিয়ার", relocation: "স্থানান্তর ও পরিবার" , study: "বিদেশে পড়াশোনার সহায়তা" },
    status: { new: "পেয়েছি", acknowledged: "দেখা হয়েছে", "under-review": "যাচাই চলছে", "waiting-customer": "আপনার উত্তরের অপেক্ষায়", proposal: "বিকল্প তৈরি", "awaiting-decision": "আপনার সিদ্ধান্তের অপেক্ষায়", "in-progress": "কাজ চলছে", completed: "সম্পন্ন", closed: "বন্ধ", cancelled: "বাতিল" },
    emergency: "এটি জরুরি অবস্থা হলে অনলাইনে উত্তরের অপেক্ষা করবেন না: এখনই ৯৯৯-এ (বাংলাদেশের জাতীয় জরুরি নম্বর) ফোন করুন বা নিকটস্থ হাসপাতালে যান।\n\nGLOBENTRA পরে বিদেশে চিকিৎসার পরিকল্পনায় সাহায্য করতে পারে, কিন্তু চিকিৎসা পরামর্শ বা জরুরি সেবা দিতে পারে না। রোগী নিরাপদ হলে চিকিৎসার বিকল্প নিয়ে আমাদের টিমকে জিজ্ঞেস করতে পারেন।",
    service: {
      medical: "GLOBENTRA বিদেশে চিকিৎসার পরিকল্পনায় সাহায্য করতে পারে: কোন হাসপাতাল ও ডাক্তার বিবেচনা করবেন, আনুমানিক খরচ (কী কী তাতে আছে সহ), অ্যাপয়েন্টমেন্ট, রিপোর্ট অনুবাদ আর মেডিকেল ভিসার কাগজপত্র।\n\nআমি রোগ নির্ণয়, ওষুধের পরামর্শ বা ফলাফলের নিশ্চয়তা দিতে পারি না: আপনার নিজের ডাক্তারের পরামর্শ মেনে চলুন। শুরুতে রিপোর্টের শুধু একটি ছোট সারাংশ দিন, চ্যাটে কখনো পুরো কাগজপত্র নয়।",
      travel: "GLOBENTRA ভ্রমণের পরিকল্পনায় সাহায্য করতে পারে: কোথায় যাবেন, দিনভিত্তিক পরিকল্পনা, হোটেলের তালিকা, টাকায় বাজেট আর ভিসার আবেদনে সাধারণত যে কাগজপত্র লাগে।\n\nআপনি কোনো দামে রাজি না হওয়া পর্যন্ত কিছু বুক বা নিশ্চিত করা হয় না, আর ভিসার সিদ্ধান্ত সবসময় দূতাবাসের।",
      jobs: "GLOBENTRA টাকা দেওয়ার আগে চাকরির অফার যাচাই, সিভি তৈরি, ইন্টারভিউয়ের প্রস্তুতি আর ওয়ার্ক পারমিটের ধাপগুলো বুঝতে সাহায্য করতে পারে।\n\nসাবধান: নিয়োগকর্তা ও অফার যাচাই না করে কোনো এজেন্ট বা দালালকে টাকা দেবেন না। সরকার-অনুমোদিত পথ (যেমন বোয়েসেল) ও লাইসেন্সধারী রিক্রুটিং এজেন্সি বেশি নিরাপদ। আমরা কখনো চাকরি বা ভিসার নিশ্চয়তা দিই না।",
      academic: "GLOBENTRA গবেষক ও শিক্ষকদের পোস্টডক, ফেলোশিপ, শিক্ষকতা ও গবেষণার পদ খুঁজতে, আর সেগুলোর জন্য সিভি, রিসার্চ স্টেটমেন্ট বা কভার লেটার উন্নত করতে সাহায্য করতে পারে।\n\nকিছু পদ \"সুযোগ খুঁজুন\" পাতায় ফেলোশিপ হিসেবেও আছে। নির্বাচনের সিদ্ধান্ত সবসময় বিশ্ববিদ্যালয় বা অর্থদাতার।",
      relocation: "GLOBENTRA পরিবার নিয়ে বিদেশে যাওয়ার পরিকল্পনায় সাহায্য করতে পারে: অফিসিয়াল উৎস থেকে ফ্যামিলি ও ডিপেনডেন্ট ভিসার সাধারণ তথ্য, কাগজপত্রের তালিকা আর জীবনযাত্রার খরচের পরিকল্পনা।\n\nএটি সাধারণ নির্দেশনা, আইনি পরামর্শ নয়: নিজের ক্ষেত্রে অফিসিয়াল ইমিগ্রেশন ওয়েবসাইট বা লাইসেন্সধারী পরামর্শকের সঙ্গে মিলিয়ে নিন। কেউ ভিসা বা বসবাসের নিশ্চয়তা দিতে পারে না।",
    },
    options: (list) => `এই সেবার পাতায় টিমের প্রকাশ করা বিকল্পগুলো:\n${list}`,
    ask: "জিজ্ঞেস করতে সেবার পাতায় \"ফ্রি সাহায্য চান\" ব্যবহার করুন। এটি ফ্রি, আপনি একটি রেফারেন্স নম্বর পাবেন, আর টিম ২ কর্মদিবসের মধ্যে উত্তর দেওয়ার চেষ্টা করে। সাইন ইন করা থাকলে \"আমার অনুরোধ\" পাতায় অগ্রগতি দেখতে পাবেন।",
    mine: (lines) => `আপনার অনুরোধগুলো:\n${lines}\n\nটিমের বার্তা পড়তে ও উত্তর দিতে \"আমার অনুরোধ\" পাতায় একটি খুলুন।`,
    mineNone: "আপনি এখনো কোনো সেবার অনুরোধ পাঠাননি। একটি সেবা বেছে নিয়ে \"ফ্রি সাহায্য চান\" ব্যবহার করুন: এখানে অনুসরণ করার জন্য একটি রেফারেন্স নম্বর পাবেন।",
    mineSignIn: "আপনার অনুরোধ দেখতে সাইন ইন করুন। ভিজিটর হিসেবে জিজ্ঞেস করে থাকলে রেফারেন্স নম্বরটি নিশ্চিতকরণ ইমেইলে আছে: সেই ইমেইলের উত্তর দিন, অথবা অনলাইনে দেখতে একই ইমেইল দিয়ে অ্যাকাউন্ট খুলুন।",
    link: { service: (name) => `${name}: বিকল্প ও ফ্রি সাহায্য`, all: "সব সেবা", mine: "আমার অনুরোধ", signIn: "সাইন ইন" },
    suggest: { medical: "বিদেশে চিকিৎসায় কীভাবে সাহায্য করেন?", jobs: "চাকরির অফার কীভাবে যাচাই করব?", travel: "পারিবারিক ভ্রমণের পরিকল্পনা করে দেবেন?", mine: "আমার অনুরোধের কী অবস্থা?" },
    source: "GLOBENTRA টিমের প্রকাশ করা বিকল্প",
  },
};

const textFor = (language) => (language === "bn" ? TEXT.bn : TEXT.en);
const taka = (amount, language) => `৳${new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-IN").format(amount)}`;

// Up to 3 options the admin published for this service, in the reader's language where translated.
async function publishedOptions(service, language) {
  const options = await ServiceOption.find({ service, status: "published" }).sort({ sortOrder: 1, createdAt: 1 }).limit(3).lean();
  return options.map((o) => {
    const title = (language === "bn" && o.bn?.title) || o.title;
    const cost = o.costFrom ? ` (${language === "bn" ? "আনুমানিক" : "estimated"} ${taka(o.costFrom, language)}${o.costTo ? `–${taka(o.costTo, language)}` : ""})` : "";
    return `• ${title}${cost}`;
  });
}

async function myEnquiriesReply(userId, T) {
  if (!userId) {
    return { reply: T.mineSignIn, links: [{ label: T.link.signIn, to: "/login" }, { label: T.link.all, to: "/services" }], suggestions: [], sources: [] };
  }
  const entries = await ServiceInterest.find({ user: userId }).sort({ lastActivityAt: -1 }).limit(5).lean();
  if (!entries.length) {
    return { reply: T.mineNone, links: [{ label: T.link.all, to: "/services" }], suggestions: [T.suggest.medical, T.suggest.travel], sources: [] };
  }
  const lines = entries.map((e) => `• ${e.reference || ""} ${T.names[e.service]}: ${T.status[statusOf(e)]}`.replace("•  ", "• ")).join("\n");
  const open = entries.find((e) => !FINAL_STATUSES.includes(statusOf(e)) && e.reference);
  return {
    reply: T.mine(lines),
    links: [{ label: T.link.mine, to: "/enquiries" }, ...(open ? [{ label: open.reference, to: `/enquiries/${open.reference}` }] : [])],
    suggestions: [],
    sources: [{ label: T.link.mine, to: "/enquiries" }],
  };
}

// The answer for a question about the services, an emergency or the person's enquiries, or null
// when the question is about something else (studying, documents...).
export async function serviceReply(text, { language = "en", userId = null } = {}) {
  const T = textFor(language);
  if (has(text, EMERGENCY)) {
    return { reply: T.emergency, links: [{ label: T.link.service(T.names.medical), to: "/services/medical" }], suggestions: [], sources: [] };
  }
  if (has(text, MY_ENQUIRIES)) return myEnquiriesReply(userId, T);
  const service = SERVICE_WORDS.find(([, words]) => has(text, words))?.[0];
  if (!service) return null;
  const options = await publishedOptions(service, language);
  return {
    reply: [T.service[service], options.length ? T.options(options.join("\n")) : "", T.ask].filter(Boolean).join("\n\n"),
    links: [{ label: T.link.service(T.names[service]), to: `/services/${service}` }, { label: T.link.mine, to: "/enquiries" }],
    suggestions: Object.entries(T.suggest).filter(([key]) => key !== service).map(([, s]) => s).slice(0, 3),
    sources: options.length ? [{ label: T.source, to: `/services/${service}` }] : [],
  };
}

import crypto from "crypto";

// ============================================================================
// "After your offer" (Phase 3, task 14): the visa checklist, housing tips and pre-departure
// checklist for an application whose status is "offer".
//
// The lists come from the PUBLISHED country guide (written by admins in English and Bangla).
// A part the guide does not have yet (or a country with no guide) uses the GENERAL list below,
// which is true for most countries and is marked as general on the page.
//
// Students tick the visa and pre-departure items. Each item's id comes from its ENGLISH text, so a
// tick stays with the item when the order changes, and goes away if an admin rewrites the item.
// ============================================================================

export const AFTER_OFFER_STATUSES = ["offer"];

// The three parts, in the order shown. "checklist" items can be ticked; "tips" cannot.
export const AFTER_OFFER_SECTIONS = [
  { key: "visa", field: "visaChecklist", kind: "checklist" },
  { key: "housing", field: "housingTips", kind: "tips" },
  { key: "departure", field: "preDeparture", kind: "checklist" },
];

// General lists, used where a country has no guide (or no list of that kind) yet.
// Item N in Bangla is the translation of item N in English.
export const GENERAL_LISTS = {
  visa: {
    en: [
      "Accept the offer in writing before its deadline, and keep a copy of the offer letter",
      "Check that your passport stays valid well beyond your planned stay (many countries ask for at least 6 months)",
      "Read the exact document list on the official visa page of the country's embassy or immigration service",
      "Prepare proof of funds (bank statements, scholarship award letter or sponsor documents) in the form the visa rules ask for",
      "Get your certificates and transcripts attested, and translated if the visa rules require it",
      "Book the visa appointment or biometrics and pay the visa fee through official channels only",
      "Arrange health insurance if the visa requires it",
      "Keep paper and digital copies of everything you submit",
    ],
    bn: [
      "শেষ তারিখের আগে লিখিতভাবে অফার গ্রহণ করুন এবং অফার লেটারের একটি কপি রাখুন",
      "দেখে নিন আপনার পাসপোর্ট পরিকল্পিত থাকার সময়ের পরেও যথেষ্ট সময় বৈধ থাকবে (অনেক দেশ কমপক্ষে ৬ মাস চায়)",
      "দেশটির দূতাবাস বা অভিবাসন দপ্তরের অফিসিয়াল ভিসা পাতায় কাগজপত্রের সঠিক তালিকা পড়ুন",
      "ভিসার নিয়ম অনুযায়ী আর্থিক সামর্থ্যের প্রমাণ (ব্যাংক স্টেটমেন্ট, বৃত্তির চিঠি বা স্পনসরের কাগজ) প্রস্তুত করুন",
      "সার্টিফিকেট ও ট্রান্সক্রিপ্ট সত্যায়িত করুন, আর ভিসার নিয়মে লাগলে অনুবাদ করান",
      "ভিসা অ্যাপয়েন্টমেন্ট বা বায়োমেট্রিক্স বুক করুন এবং শুধু অফিসিয়াল মাধ্যমে ভিসা ফি দিন",
      "ভিসার জন্য লাগলে স্বাস্থ্য বিমার ব্যবস্থা করুন",
      "যা জমা দেবেন তার সবকিছুর কাগজের ও ডিজিটাল কপি রাখুন",
    ],
  },
  housing: {
    en: [
      "Apply for university housing as soon as you accept the offer: places are often limited",
      "Never pay a deposit before you have a written contract, and be careful with anyone who asks for money by wire transfer only",
      "Check whether the rent includes bills (electricity, heating, internet), or budget for them separately",
      "Ask the university's international office and Bangladeshi student groups there for advice",
      "Book a place for your first few nights if your room will not be ready when you arrive",
      "Find out whether you must register your address with the local authorities after you move in",
    ],
    bn: [
      "অফার গ্রহণ করার সঙ্গে সঙ্গে বিশ্ববিদ্যালয়ের আবাসনের জন্য আবেদন করুন: জায়গা প্রায়ই সীমিত থাকে",
      "লিখিত চুক্তি হাতে পাওয়ার আগে কখনো জামানত দেবেন না, আর যে শুধু ওয়্যার ট্রান্সফারে টাকা চায় তার ব্যাপারে সাবধান থাকুন",
      "ভাড়ার মধ্যে বিল (বিদ্যুৎ, হিটিং, ইন্টারনেট) আছে কি না দেখুন, না থাকলে আলাদা বাজেট রাখুন",
      "বিশ্ববিদ্যালয়ের আন্তর্জাতিক দপ্তর আর সেখানকার বাংলাদেশি শিক্ষার্থীদের দলের পরামর্শ নিন",
      "পৌঁছানোর দিন রুম তৈরি না থাকলে প্রথম কয়েক রাতের থাকার জায়গা বুক করুন",
      "বাসায় ওঠার পর স্থানীয় কর্তৃপক্ষের কাছে ঠিকানা নিবন্ধন করতে হয় কি না জেনে নিন",
    ],
  },
  departure: {
    en: [
      "Book your flight once the visa is approved",
      "Carry your original certificates, transcripts, offer letter and visa papers in your hand luggage",
      "Make sure your health insurance covers you from the day you arrive",
      "Arrange money for the first weeks: an international card and some cash in the local currency",
      "Tell your bank you are travelling and check that your card works abroad",
      "Get a health check-up and any required vaccinations, and carry prescriptions for the medicines you bring",
      "Save the university's arrival information, your address and emergency contacts on your phone and on paper",
      "Plan how you will get from the airport to where you will stay",
    ],
    bn: [
      "ভিসা অনুমোদনের পর ফ্লাইট বুক করুন",
      "মূল সার্টিফিকেট, ট্রান্সক্রিপ্ট, অফার লেটার আর ভিসার কাগজ হাতব্যাগে রাখুন",
      "পৌঁছানোর দিন থেকেই আপনার স্বাস্থ্য বিমা কার্যকর থাকবে কি না নিশ্চিত করুন",
      "প্রথম কয়েক সপ্তাহের টাকার ব্যবস্থা করুন: একটি আন্তর্জাতিক কার্ড আর কিছু স্থানীয় মুদ্রা নগদ",
      "আপনি বিদেশে যাচ্ছেন তা ব্যাংককে জানান এবং কার্ড বিদেশে চলে কি না দেখে নিন",
      "স্বাস্থ্য পরীক্ষা ও প্রয়োজনীয় টিকা নিন, আর সঙ্গে নেওয়া ওষুধের প্রেসক্রিপশন রাখুন",
      "বিশ্ববিদ্যালয়ের আগমন-সংক্রান্ত তথ্য, ঠিকানা আর জরুরি যোগাযোগ ফোনে ও কাগজে লিখে রাখুন",
      "বিমানবন্দর থেকে থাকার জায়গায় কীভাবে যাবেন তা আগে থেকে ঠিক করুন",
    ],
  },
};

// "visa-3f2a9c01b7": the section plus a short fingerprint of the English text.
export function itemId(sectionKey, englishText) {
  const hash = crypto.createHash("sha1").update(String(englishText).trim().toLowerCase()).digest("hex").slice(0, 10);
  return `${sectionKey}-${hash}`;
}
export const ITEM_ID_PATTERN = /^(visa|departure)-[0-9a-f]{10}$/;

// The three parts for one application: the country guide's lists where it has them, the general
// ones otherwise. done: the ids the student ticked.
// -> { sections: [{ key, kind, source: "country" | "general", items: [{ id, en, bn, done }] }],
//      progress: { done, total } }
export function buildAfterOffer(guide, done = []) {
  const ticked = new Set(done);
  const sections = AFTER_OFFER_SECTIONS.map(({ key, field, kind }) => {
    const fromGuide = guide?.en?.[field]?.length ? { en: guide.en[field], bn: guide.bn?.[field] || [] } : null;
    const lists = fromGuide || GENERAL_LISTS[key];
    const items = lists.en.map((en, i) => {
      const id = itemId(key, en);
      return { id, en, bn: lists.bn[i] || "", done: kind === "checklist" && ticked.has(id) };
    });
    return { key, kind, source: fromGuide ? "country" : "general", items };
  });
  const checklistItems = sections.filter((s) => s.kind === "checklist").flatMap((s) => s.items);
  return {
    sections,
    progress: { done: checklistItems.filter((item) => item.done).length, total: checklistItems.length },
  };
}

// True when id is a tickable item of these sections.
export const isCurrentItem = (sections, id) =>
  sections.some((s) => s.kind === "checklist" && s.items.some((item) => item.id === id));

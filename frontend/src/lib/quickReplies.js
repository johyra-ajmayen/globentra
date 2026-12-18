// Ready replies for the team on an enquiry case (Admin → Service requests → a case): one click
// puts a well-written message in the box, in the customer's language, which the team member can
// still edit before sending. `ask: true` replies ask the customer for something, so they also tick
// "This asks the customer for information" (status becomes "Waiting for customer").
// {name} and {reference} are filled in from the case.

const GENERAL = [
  {
    key: "looking",
    label: "We're working on it",
    ask: false,
    en: "Hello {name}, thank you for your request {reference}. I'm reviewing it now and will come back to you with clear options and costs. You don't need to do anything at the moment.",
    bn: "আসসালামু আলাইকুম {name}, আপনার অনুরোধ {reference}-এর জন্য ধন্যবাদ। আমি এখন এটি দেখছি এবং পরিষ্কার বিকল্প ও খরচসহ আপনাকে জানাব। এই মুহূর্তে আপনার কিছু করার দরকার নেই।",
  },
  {
    key: "estimate",
    label: "Estimate sent",
    ask: false,
    en: "Hello {name}, I've added an estimate to your enquiry {reference}. It lists what is included and what is not. Please read it on \"My enquiries\" and accept or decline it there. Nothing is charged until you accept, and you can ask me anything first.",
    bn: "আসসালামু আলাইকুম {name}, আপনার অনুরোধ {reference}-এ একটি আনুমানিক খরচ যোগ করেছি। এতে কী অন্তর্ভুক্ত আর কী নয়, তা লেখা আছে। \"আমার অনুরোধ\" পাতায় এটি পড়ে সেখানেই গ্রহণ বা বাতিল করুন। গ্রহণ না করা পর্যন্ত কোনো টাকা লাগবে না, আর আগে যেকোনো প্রশ্ন করতে পারেন।",
  },
  {
    key: "followup",
    label: "Gentle reminder",
    ask: true,
    en: "Hello {name}, just a reminder about your enquiry {reference}: we are waiting for the information we asked for, so we can continue. If anything is unclear, simply reply here.",
    bn: "আসসালামু আলাইকুম {name}, আপনার অনুরোধ {reference}-এর বিষয়ে মনে করিয়ে দিচ্ছি: আমরা যে তথ্য চেয়েছিলাম, তার অপেক্ষায় আছি, যাতে কাজ এগিয়ে নিতে পারি। কিছু বুঝতে অসুবিধা হলে এখানেই উত্তর দিন।",
  },
  {
    key: "done",
    label: "Work finished",
    ask: false,
    en: "Hello {name}, the work on your enquiry {reference} is finished. Everything we prepared is in the messages above. If you need anything else, you can always send a new free enquiry. Thank you for choosing GLOBENTRA.",
    bn: "আসসালামু আলাইকুম {name}, আপনার অনুরোধ {reference}-এর কাজ শেষ হয়েছে। আমরা যা তৈরি করেছি, সব উপরের বার্তাগুলোতে আছে। আর কিছু লাগলে যেকোনো সময় নতুন একটি ফ্রি অনুরোধ পাঠাতে পারেন। GLOBENTRA বেছে নেওয়ার জন্য ধন্যবাদ।",
  },
];

const BY_SERVICE = {
  medical: {
    key: "medical-reports",
    label: "Ask for medical reports",
    ask: true,
    en: "Hello {name}, to find suitable hospitals and doctors, please attach the most recent medical reports and the doctor's diagnosis or referral letter (PDF or clear photos) using the attachment button on this page. Only you and our team can open them. If the situation becomes urgent, please go to a doctor or hospital in Bangladesh right away; don't wait for our reply.",
    bn: "আসসালামু আলাইকুম {name}, উপযুক্ত হাসপাতাল ও ডাক্তার খুঁজতে এই পাতার সংযুক্তি বোতাম দিয়ে সর্বশেষ মেডিকেল রিপোর্ট এবং ডাক্তারের রোগনির্ণয় বা রেফারেল চিঠি (PDF বা পরিষ্কার ছবি) পাঠান। শুধু আপনি আর আমাদের টিম এগুলো খুলতে পারবে। অবস্থা জরুরি হলে আমাদের উত্তরের অপেক্ষা না করে এখনই বাংলাদেশে ডাক্তার বা হাসপাতালে যান।",
  },
  travel: {
    key: "travel-details",
    label: "Ask for trip details",
    ask: true,
    en: "Hello {name}, to plan your trip, could you confirm: your travel dates (even roughly), who is travelling (adults, children, elderly), and your total budget in taka? Then I'll prepare a day-by-day plan and an estimate.",
    bn: "আসসালামু আলাইকুম {name}, আপনার ভ্রমণ পরিকল্পনার জন্য জানাবেন কি: ভ্রমণের তারিখ (আনুমানিক হলেও চলবে), কারা যাচ্ছেন (বড়, শিশু, বয়স্ক), আর টাকায় মোট বাজেট কত? তারপর আমি দিনভিত্তিক পরিকল্পনা আর একটি আনুমানিক খরচ পাঠাব।",
  },
  jobs: {
    key: "jobs-cv",
    label: "Ask for CV and job wishes",
    ask: true,
    en: "Hello {name}, please attach your latest CV and tell us which countries and what kind of work you want. Important: never pay anyone who promises a guaranteed job or visa. We will check any offer you receive before you decide.",
    bn: "আসসালামু আলাইকুম {name}, আপনার সর্বশেষ সিভি সংযুক্ত করুন এবং কোন দেশে, কী ধরনের কাজ চান তা জানান। জরুরি কথা: নিশ্চিত চাকরি বা ভিসার প্রতিশ্রুতি দিয়ে কেউ টাকা চাইলে কখনো দেবেন না। কোনো প্রস্তাব পেলে সিদ্ধান্ত নেওয়ার আগে আমরা তা যাচাই করে দেব।",
  },
  academic: {
    key: "academic-cv",
    label: "Ask for academic CV",
    ask: true,
    en: "Hello {name}, please attach your academic CV (with publications) and a few lines on your research area, and tell us the countries and kinds of positions you are aiming for. Then I'll send matching fellowships and positions with their deadlines.",
    bn: "আসসালামু আলাইকুম {name}, আপনার একাডেমিক সিভি (প্রকাশনাসহ) সংযুক্ত করুন, গবেষণার বিষয় নিয়ে কয়েক লাইন লিখুন, আর কোন দেশে কী ধরনের পদ চান তা জানান। তারপর আমি মিলে যায় এমন ফেলোশিপ ও পদ, শেষ তারিখসহ পাঠাব।",
  },
  relocation: {
    key: "relocation-family",
    label: "Ask who is moving",
    ask: true,
    en: "Hello {name}, to prepare your document checklist, please tell us: who is moving (adults and children's ages), to which country, and on what basis (a job, study, or joining a family member). This is general guidance, not a legal decision on your case.",
    bn: "আসসালামু আলাইকুম {name}, আপনার কাগজপত্রের তালিকা তৈরি করতে জানান: কারা যাচ্ছেন (বড়রা ও শিশুদের বয়স), কোন দেশে, আর কোন ভিত্তিতে (চাকরি, পড়াশোনা, নাকি পরিবারের সদস্যের কাছে)। এটি সাধারণ নির্দেশনা, আপনার বিষয়ে আইনি সিদ্ধান্ত নয়।",
  },
};

// The replies for one case: the service's own first, then the general ones.
export function quickRepliesFor(service) {
  return [BY_SERVICE[service], ...GENERAL].filter(Boolean);
}

// The text of a reply for this case, in the customer's language.
export function fillQuickReply(reply, { name = "", reference = "", language = "en" } = {}) {
  const firstName = String(name).trim().split(/\s+/)[0] || "";
  return reply[language === "bn" ? "bn" : "en"]
    .replaceAll("{name}", firstName)
    .replaceAll("{reference}", reference || "");
}

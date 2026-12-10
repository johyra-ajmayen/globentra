// ============================================================================
// Visa interview practice (Phase 5): the built-in questions.
//
// These are the kinds of questions visa officers commonly ask students. They are practice
// material, not official lists: each country decides its own process, and some (for example
// Canada and Malaysia) often decide without an interview at all.
//
// Each question:
//   key:     stable id. Admin edits are stored under the same key and replace the built-in one.
//   country: "" for questions asked everywhere, otherwise the country's name as used in listings.
//   topic:   what the question is about (used to order a practice: purpose first, plans last).
//   textEn / textBn: the question. "{country}" is replaced with the country chosen.
//   points:  what a good answer covers. The demo feedback checks each point by its keywords
//            (any keyword found = covered); a live AI reads the answer itself.
// ============================================================================

export const INTERVIEW_TOPICS = ["purpose", "course", "university", "background", "funding", "ties", "plans", "other"];

// The countries with their own built-in questions, in the order the page lists them.
export const INTERVIEW_COUNTRIES = ["United Kingdom", "United States", "Canada", "Australia", "Germany", "Japan", "Malaysia"];

const p = (en, bn, keywords) => ({ en, bn, keywords });

// Points that many questions share
// Checked by a rule instead of keywords: the answer has numbers or names in it.
const SPECIFIC = { ...p("Specific facts (names, numbers, dates)", "নির্দিষ্ট তথ্য (নাম, সংখ্যা, তারিখ)", []), details: true };
const RETURN = p("Your plan to come back to Bangladesh", "বাংলাদেশে ফিরে আসার পরিকল্পনা", [
  "return", "come back", "back to bangladesh", "back home", "in bangladesh", "dhaka", "ফিরে", "দেশে",
]);
const FUNDS = p("Who pays, and how much", "কে খরচ দেবেন, আর কত", [
  "sponsor", "father", "mother", "parents", "family", "savings", "scholarship", "fund", "loan", "bank", "taka", "bdt", "salary", "income",
  "বাবা", "মা", "পরিবার", "স্কলারশিপ", "টাকা", "সঞ্চয়",
]);

export const BUILT_IN_QUESTIONS = [
  // ---------- asked almost everywhere ----------
  {
    key: "general-why-country", country: "", topic: "purpose",
    textEn: "Why do you want to study in {country}?",
    textBn: "আপনি কেন {country}-এ পড়তে চান?",
    points: [
      p("A real reason linked to your subject", "আপনার বিষয়ের সাথে যুক্ত একটি সত্যিকারের কারণ", ["course", "subject", "programme", "program", "research", "quality", "ranked", "industry", "field", "বিষয়", "গবেষণা"]),
      p("Why not Bangladesh or another country", "কেন বাংলাদেশ বা অন্য দেশ নয়", ["bangladesh", "compared", "other countries", "not available", "instead", "than", "বাংলাদেশে", "অন্য দেশ"]),
      SPECIFIC,
    ],
  },
  {
    key: "general-why-course", country: "", topic: "course",
    textEn: "Why did you choose this course?",
    textBn: "আপনি কেন এই কোর্সটি বেছে নিয়েছেন?",
    points: [
      p("How it follows from your earlier studies or work", "আগের পড়াশোনা বা কাজের সাথে এর সম্পর্ক", ["bachelor", "degree", "studied", "my major", "experience", "worked", "job", "thesis", "স্নাতক", "অভিজ্ঞতা", "পড়েছি"]),
      p("Modules or skills you will learn", "যে মডিউল বা দক্ষতা শিখবেন", ["module", "skill", "learn", "subject", "lab", "research", "মডিউল", "দক্ষতা", "শিখ"]),
      p("How it helps your career goal", "এটি কীভাবে আপনার ক্যারিয়ারের লক্ষ্যে সাহায্য করবে", ["career", "goal", "job", "future", "become", "work as", "ক্যারিয়ার", "লক্ষ্য", "চাকরি"]),
    ],
  },
  {
    key: "general-why-university", country: "", topic: "university",
    textEn: "Why this university?",
    textBn: "কেন এই বিশ্ববিদ্যালয়?",
    points: [
      p("Something specific about the university", "বিশ্ববিদ্যালয় সম্পর্কে নির্দিষ্ট কিছু", ["professor", "faculty", "lab", "ranking", "ranked", "module", "facilit", "research", "campus", "অধ্যাপক", "ল্যাব", "র‍্যাংকিং"]),
      p("Other universities you compared", "অন্য যে বিশ্ববিদ্যালয়গুলোর সাথে তুলনা করেছেন", ["other universit", "compared", "also applied", "offer from", "instead of", "অন্য বিশ্ববিদ্যালয়", "তুলনা"]),
      SPECIFIC,
    ],
  },
  {
    key: "general-background", country: "", topic: "background",
    textEn: "Tell me about your studies so far.",
    textBn: "এ পর্যন্ত আপনার পড়াশোনা সম্পর্কে বলুন।",
    points: [
      p("Your last degree, where and when", "সর্বশেষ ডিগ্রি, কোথায় ও কবে", ["bachelor", "bsc", "ba ", "bba", "hsc", "university", "college", "graduated", "স্নাতক", "বিশ্ববিদ্যালয়", "এইচএসসি"]),
      p("Your results", "আপনার ফলাফল", ["cgpa", "gpa", "grade", "result", "first class", "সিজিপিএ", "জিপিএ", "ফলাফল"]),
      SPECIFIC,
    ],
  },
  {
    key: "general-gap", country: "", topic: "background",
    textEn: "What have you been doing since your last degree?",
    textBn: "সর্বশেষ ডিগ্রির পর থেকে আপনি কী করছেন?",
    points: [
      p("Work, training or preparation you did", "যে কাজ, প্রশিক্ষণ বা প্রস্তুতি নিয়েছেন", ["work", "job", "intern", "training", "course", "ielts", "prepar", "volunteer", "কাজ", "চাকরি", "প্রস্তুতি"]),
      p("How it connects to your study plan", "এটি আপনার পড়াশোনার পরিকল্পনার সাথে কীভাবে যুক্ত", ["relevant", "related", "helped", "because", "connect", "সম্পর্কিত", "সাহায্য"]),
      SPECIFIC,
    ],
  },
  {
    key: "general-funding", country: "", topic: "funding",
    textEn: "How will you pay for your studies and living costs?",
    textBn: "পড়াশোনা ও থাকার খরচ আপনি কীভাবে দেবেন?",
    points: [
      FUNDS,
      p("The total you need for the first year", "প্রথম বছরের মোট প্রয়োজনীয় অর্থ", ["total", "first year", "tuition", "living", "per year", "lakh", "pound", "dollar", "euro", "yen", "ringgit", "মোট", "লাখ", "টিউশন"]),
      p("Proof you can show (bank statements, letters)", "যে প্রমাণ দেখাতে পারবেন (ব্যাংক স্টেটমেন্ট, চিঠি)", ["statement", "document", "proof", "letter", "certificate", "blocked account", "স্টেটমেন্ট", "প্রমাণ", "কাগজ"]),
    ],
  },
  {
    key: "general-sponsor-job", country: "", topic: "funding",
    textEn: "What does your sponsor do, and how much do they earn?",
    textBn: "আপনার স্পনসর কী করেন, আর তাঁর আয় কত?",
    points: [
      p("Their job or business", "তাঁর চাকরি বা ব্যবসা", ["business", "work", "job", "officer", "teacher", "engineer", "doctor", "owner", "farm", "ব্যবসা", "চাকরি"]),
      p("Their yearly or monthly income", "তাঁর বার্ষিক বা মাসিক আয়", ["income", "earn", "salary", "per month", "per year", "lakh", "taka", "আয়", "বেতন", "লাখ", "টাকা"]),
      p("How it is shown (tax returns, bank records)", "কীভাবে প্রমাণিত (ট্যাক্স রিটার্ন, ব্যাংক রেকর্ড)", ["tax", "return", "bank", "statement", "record", "document", "ট্যাক্স", "ব্যাংক"]),
    ],
  },
  {
    key: "general-after", country: "", topic: "plans",
    textEn: "What will you do after you finish your studies?",
    textBn: "পড়াশোনা শেষে আপনি কী করবেন?",
    points: [
      RETURN,
      p("A realistic job or role", "একটি বাস্তবসম্মত চাকরি বা ভূমিকা", ["job", "work", "career", "company", "position", "role", "business", "teach", "চাকরি", "কাজ", "ব্যবসা"]),
      SPECIFIC,
    ],
  },
  {
    key: "general-ties", country: "", topic: "ties",
    textEn: "What ties do you have to Bangladesh?",
    textBn: "বাংলাদেশের সাথে আপনার কী কী বন্ধন আছে?",
    points: [
      p("Family who stay in Bangladesh", "বাংলাদেশে থাকা পরিবার", ["family", "parents", "father", "mother", "wife", "husband", "child", "পরিবার", "বাবা", "মা"]),
      p("Property, a job offer or a business to return to", "সম্পত্তি, চাকরির প্রস্তাব বা ব্যবসা", ["property", "land", "house", "job offer", "business", "company", "employer", "সম্পত্তি", "জমি", "ব্যবসা"]),
      RETURN,
    ],
  },
  {
    key: "general-english", country: "", topic: "other",
    textEn: "How did you prepare for studying in English?",
    textBn: "ইংরেজিতে পড়াশোনার জন্য আপনি কীভাবে প্রস্তুতি নিয়েছেন?",
    points: [
      p("Your test and score", "আপনার পরীক্ষা ও স্কোর", ["ielts", "toefl", "pte", "duolingo", "score", "band", "আইইএলটিএস", "স্কোর"]),
      p("Where you used English before", "আগে কোথায় ইংরেজি ব্যবহার করেছেন", ["medium", "english version", "studied in english", "work", "presentation", "ইংরেজি মাধ্যম", "ইংলিশ ভার্সন"]),
    ],
  },
  {
    key: "general-accommodation", country: "", topic: "other",
    textEn: "Where will you live during your studies?",
    textBn: "পড়াশোনার সময় আপনি কোথায় থাকবেন?",
    points: [
      p("Your housing plan (hall, shared flat)", "থাকার পরিকল্পনা (হল, শেয়ার করা ফ্ল্যাট)", ["hall", "dorm", "residence", "accommodation", "flat", "apartment", "room", "hostel", "হল", "ফ্ল্যাট", "বাসা"]),
      p("Its cost", "এর খরচ", ["cost", "rent", "per month", "per week", "pound", "dollar", "euro", "ভাড়া", "খরচ"]),
    ],
  },
  {
    key: "general-relatives", country: "", topic: "ties",
    textEn: "Do you have any relatives in {country}?",
    textBn: "{country}-এ আপনার কোনো আত্মীয় আছেন?",
    points: [
      p("An honest yes or no, with who and where", "সৎ উত্তর হ্যাঁ বা না, কে এবং কোথায়", ["no", "yes", "uncle", "aunt", "cousin", "brother", "sister", "না", "হ্যাঁ", "চাচা", "মামা"]),
      p("That your plan does not depend on them", "আপনার পরিকল্পনা তাঁদের ওপর নির্ভর করে না", ["not depend", "my own", "independent", "university accommodation", "নিজে", "নির্ভর"]),
    ],
  },

  // ---------- United Kingdom (credibility interview) ----------
  {
    key: "uk-why-not-bd", country: "United Kingdom", topic: "purpose",
    textEn: "Why not study this course in Bangladesh, where it costs much less?",
    textBn: "বাংলাদেশে অনেক কম খরচে এই কোর্স না পড়ে কেন যুক্তরাজ্যে?",
    points: [
      p("What the UK course offers that local ones don't", "যুক্তরাজ্যের কোর্সে যা আছে কিন্তু দেশে নেই", ["module", "practical", "industry", "placement", "research", "recognised", "one year", "facilit", "মডিউল", "গবেষণা"]),
      p("Why the cost is worth it for your career", "কেন খরচটি আপনার ক্যারিয়ারের জন্য সার্থক", ["career", "salary", "job", "value", "worth", "employer", "ক্যারিয়ার", "চাকরি"]),
      SPECIFIC,
    ],
  },
  {
    key: "uk-course-content", country: "United Kingdom", topic: "course",
    textEn: "Name some modules of your course and how they will help you.",
    textBn: "আপনার কোর্সের কয়েকটি মডিউলের নাম বলুন, আর সেগুলো কীভাবে সাহায্য করবে।",
    points: [
      p("At least two real module names", "অন্তত দুটি আসল মডিউলের নাম", ["module", "unit", "analytics", "management", "design", "engineering", "finance", "data", "মডিউল"]),
      p("How each links to your goal", "প্রতিটি কীভাবে আপনার লক্ষ্যের সাথে যুক্ত", ["help", "career", "goal", "job", "use", "apply", "সাহায্য", "লক্ষ্য"]),
    ],
  },
  {
    key: "uk-work", country: "United Kingdom", topic: "plans",
    textEn: "Do you plan to work while studying in the UK?",
    textBn: "যুক্তরাজ্যে পড়ার সময় কি কাজ করার পরিকল্পনা আছে?",
    points: [
      p("That study comes first and costs are already covered", "পড়াশোনাই প্রথম, আর খরচ আগেই নিশ্চিত", ["study first", "focus", "covered", "funded", "not depend", "sponsor", "পড়াশোনা", "নিশ্চিত"]),
      p("Awareness that student work hours are limited", "শিক্ষার্থীর কাজের সময় সীমিত, তা জানা", ["limit", "hours", "part-time", "part time", "rules", "allowed", "সীমা", "ঘণ্টা"]),
    ],
  },

  // ---------- United States (F-1 interview) ----------
  {
    key: "us-why-us", country: "United States", topic: "purpose",
    textEn: "Why are you going to the United States?",
    textBn: "আপনি কেন যুক্তরাষ্ট্রে যাচ্ছেন?",
    points: [
      p("Your degree and university in one sentence", "এক বাক্যে আপনার ডিগ্রি ও বিশ্ববিদ্যালয়", ["master", "bachelor", "phd", "ms ", "mba", "university", "degree", "মাস্টার্স", "বিশ্ববিদ্যালয়"]),
      p("Why this programme fits you", "কেন এই প্রোগ্রাম আপনার জন্য উপযুক্ত", ["because", "research", "course", "curriculum", "professor", "fit", "কারণ", "গবেষণা"]),
    ],
  },
  {
    key: "us-admits", country: "United States", topic: "university",
    textEn: "Which universities did you apply to, and which admitted you?",
    textBn: "কোন কোন বিশ্ববিদ্যালয়ে আবেদন করেছিলেন, আর কোনগুলো ভর্তি নিয়েছে?",
    points: [
      p("The list, including rejections", "তালিকা, প্রত্যাখ্যানসহ", ["applied", "admitted", "rejected", "accepted", "offer", "আবেদন", "ভর্তি"]),
      p("Why you chose this one", "কেন এটি বেছে নিলেন", ["chose", "because", "funding", "assistantship", "ranking", "research", "বেছে", "কারণ"]),
    ],
  },
  {
    key: "us-sponsor", country: "United States", topic: "funding",
    textEn: "Who is sponsoring your education?",
    textBn: "আপনার পড়াশোনার খরচ কে বহন করছেন?",
    points: [FUNDS, p("Any scholarship or assistantship", "কোনো স্কলারশিপ বা অ্যাসিস্ট্যান্টশিপ", ["scholarship", "assistantship", "ta ", "ra ", "funding", "waiver", "স্কলারশিপ"])],
  },

  // ---------- Canada ----------
  {
    key: "ca-why-canada", country: "Canada", topic: "purpose",
    textEn: "Why Canada and not the US or UK?",
    textBn: "যুক্তরাষ্ট্র বা যুক্তরাজ্য নয়, কেন কানাডা?",
    points: [
      p("What is better for your course in Canada", "আপনার কোর্সের জন্য কানাডায় কী ভালো", ["co-op", "coop", "program", "research", "cost", "quality", "practical", "কো-অপ", "গবেষণা"]),
      p("A comparison you actually made", "আপনি সত্যিই যে তুলনা করেছেন", ["compared", "us ", "uk ", "united states", "united kingdom", "than", "তুলনা"]),
    ],
  },
  {
    key: "ca-study-plan", country: "Canada", topic: "plans",
    textEn: "Explain your study plan: how does this programme fit your career?",
    textBn: "আপনার স্টাডি প্ল্যান বুঝিয়ে বলুন: এই প্রোগ্রাম আপনার ক্যারিয়ারে কীভাবে মানায়?",
    points: [
      p("Your past studies or work", "আপনার আগের পড়াশোনা বা কাজ", ["degree", "studied", "worked", "experience", "job", "পড়াশোনা", "অভিজ্ঞতা"]),
      p("The job you want afterwards", "এরপর যে চাকরি চান", ["career", "job", "position", "role", "become", "ক্যারিয়ার", "চাকরি"]),
      RETURN,
    ],
  },

  // ---------- Australia (Genuine Student) ----------
  {
    key: "au-circumstances", country: "Australia", topic: "background",
    textEn: "Tell me about your current situation in Bangladesh: family, studies and work.",
    textBn: "বাংলাদেশে আপনার বর্তমান অবস্থা বলুন: পরিবার, পড়াশোনা ও কাজ।",
    points: [
      p("Your family", "আপনার পরিবার", ["family", "parents", "father", "mother", "married", "পরিবার"]),
      p("Your studies or job now", "এখনকার পড়াশোনা বা চাকরি", ["study", "work", "job", "company", "university", "পড়াশোনা", "চাকরি"]),
      SPECIFIC,
    ],
  },
  {
    key: "au-benefit", country: "Australia", topic: "plans",
    textEn: "How will this course benefit you in the future?",
    textBn: "এই কোর্স ভবিষ্যতে আপনাকে কীভাবে উপকৃত করবে?",
    points: [
      p("A specific job or promotion", "নির্দিষ্ট চাকরি বা পদোন্নতি", ["job", "promotion", "position", "salary", "career", "role", "চাকরি", "পদোন্নতি"]),
      p("Skills you will bring back", "যে দক্ষতা নিয়ে ফিরবেন", ["skill", "knowledge", "experience", "learn", "দক্ষতা", "জ্ঞান"]),
      RETURN,
    ],
  },

  // ---------- Germany ----------
  {
    key: "de-why-germany", country: "Germany", topic: "purpose",
    textEn: "Why did you choose Germany for your master's?",
    textBn: "মাস্টার্সের জন্য কেন জার্মানি বেছে নিলেন?",
    points: [
      p("The programme's content or research, not only low fees", "শুধু কম খরচ নয়, প্রোগ্রামের বিষয়বস্তু বা গবেষণা", ["research", "module", "industry", "engineering", "technical", "practical", "programme", "program", "গবেষণা", "মডিউল"]),
      p("What you know about the university", "বিশ্ববিদ্যালয় সম্পর্কে যা জানেন", ["university", "tu ", "professor", "institute", "lab", "বিশ্ববিদ্যালয়", "অধ্যাপক"]),
    ],
  },
  {
    key: "de-blocked-account", country: "Germany", topic: "funding",
    textEn: "How will you cover your living costs in Germany?",
    textBn: "জার্মানিতে থাকার খরচ কীভাবে চালাবেন?",
    points: [
      p("Your blocked account or other proof", "আপনার ব্লকড অ্যাকাউন্ট বা অন্য প্রমাণ", ["blocked account", "sperrkonto", "scholarship", "daad", "verpflichtung", "ব্লকড"]),
      p("Monthly costs (rent, insurance, food)", "মাসিক খরচ (ভাড়া, বিমা, খাবার)", ["rent", "insurance", "food", "per month", "monthly", "euro", "ভাড়া", "বিমা"]),
    ],
  },
  {
    key: "de-german", country: "Germany", topic: "other",
    textEn: "Do you speak any German?",
    textBn: "আপনি কি জার্মান ভাষা জানেন?",
    points: [
      p("Your honest level", "আপনার সত্যিকারের স্তর", ["a1", "a2", "b1", "b2", "basic", "beginner", "learning", "goethe", "no", "শিখছি", "বেসিক"]),
      p("Your plan to learn more", "আরও শেখার পরিকল্পনা", ["learn", "course", "class", "practice", "plan", "শিখ", "কোর্স"]),
    ],
  },

  // ---------- Japan ----------
  {
    key: "jp-why-japan", country: "Japan", topic: "purpose",
    textEn: "Why do you want to study in Japan?",
    textBn: "আপনি কেন জাপানে পড়তে চান?",
    points: [
      p("Something specific about Japan in your field", "আপনার বিষয়ে জাপানের নির্দিষ্ট কিছু", ["technology", "research", "lab", "professor", "industry", "robot", "engineering", "প্রযুক্তি", "গবেষণা"]),
      p("Your supervisor or lab, if you have one", "আপনার সুপারভাইজার বা ল্যাব, যদি থাকে", ["supervisor", "professor", "sensei", "lab", "mext", "সুপারভাইজার", "ল্যাব"]),
    ],
  },
  {
    key: "jp-language", country: "Japan", topic: "other",
    textEn: "How will you manage daily life in Japanese?",
    textBn: "জাপানি ভাষায় দৈনন্দিন জীবন কীভাবে সামলাবেন?",
    points: [
      p("Your Japanese level or classes", "আপনার জাপানি ভাষার স্তর বা ক্লাস", ["jlpt", "n5", "n4", "n3", "japanese", "learning", "class", "জাপানি", "শিখ"]),
      p("Support from the university", "বিশ্ববিদ্যালয়ের সহায়তা", ["support", "international office", "english program", "tutor", "সহায়তা"]),
    ],
  },

  // ---------- Malaysia ----------
  {
    key: "my-why-malaysia", country: "Malaysia", topic: "purpose",
    textEn: "Why Malaysia, and why this university?",
    textBn: "কেন মালয়েশিয়া, আর কেন এই বিশ্ববিদ্যালয়?",
    points: [
      p("What the programme offers", "প্রোগ্রামটি কী দেয়", ["programme", "program", "course", "quality", "ranking", "recognised", "twinning", "প্রোগ্রাম", "কোর্স"]),
      p("A realistic view of cost and life there", "খরচ ও জীবনযাত্রার বাস্তব ধারণা", ["cost", "affordable", "living", "ringgit", "culture", "close", "খরচ", "জীবনযাত্রা"]),
    ],
  },
];

// A question as shown for one country: "{country}" filled in.
const WITH_THE = new Set(["United States", "United Kingdom", "Netherlands", "Philippines", "United Arab Emirates", "Czech Republic"]);
export const fillCountry = (text, country) =>
  String(text || "").replaceAll("{country}", !country ? "the country" : WITH_THE.has(country) ? `the ${country}` : country);

// Numbers (not counting a lone year) or at least two names (capitalised words that don't start a
// sentence), e.g. "CGPA 3.6", "University of Leeds".
export function hasDetails(answer) {
  const text = String(answer || "");
  if (/\d/.test(text.replace(/\b(19|20)\d{2}\b/g, "")) || /[০-৯]/.test(text)) return true;
  const names = text.match(/(?<!(^|[.!?]\s+))\b[A-Z][a-z]{2,}/g) || [];
  return names.length >= 2;
}

// The keyword check used by the demo feedback. A point with no keywords and no "details" rule
// cannot be checked automatically and counts as unknown (null).
export function pointCovered(point, answer) {
  if (point.details) return hasDetails(answer);
  if (!point.keywords?.length) return null;
  const lower = String(answer || "").toLowerCase();
  return (point.keywords || []).some((k) => k && lower.includes(String(k).toLowerCase()));
}

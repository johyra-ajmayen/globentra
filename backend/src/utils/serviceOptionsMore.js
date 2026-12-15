// More service options (medical, travel, jobs, academic, relocation), added on top of the
// starter set in serviceOptionsSeed.js by "npm run services:sample -- --more". Same rules:
// - help is described by PLACE, never a named hospital, agency or employer (no partnerships);
// - real public programmes are named where they exist (EU Blue Card, Germany's Opportunity
//   Card, Canada's Express Entry, the US immigrant visa process), because those are facts;
// - no invented prices: these options say "Ask us", and the team sends a written estimate
//   with what it includes before anyone decides.
// Each option carries its Bangla version (bn); country names are translated on the site.
const ASK = "Ask us: we send a written estimate, with what it includes, before you decide.";
const ASK_BN = "জিজ্ঞেস করুন: সিদ্ধান্ত নেওয়ার আগে আমরা লিখিত খরচের হিসাব পাঠাই, কী কী এর মধ্যে আছে তাসহ।";

export const MORE_SERVICE_OPTIONS = [
  // ---------------------------------------------------------------- medical
  {
    service: "medical", title: "Cancer treatment planning in Mumbai", country: "India", city: "Mumbai", sortOrder: 5,
    summary: "Mumbai has some of India's largest cancer centres. We help you send your reports for review, compare treatment plans and costs in writing, and plan a stay that may last weeks.",
    includes: ["Sending your reports and scans for a treatment plan", "Comparing written plans and estimates from recognised hospitals", "Medical visa papers for the patient and one attendant", "Finding a long-stay room near the hospital"],
    costNote: ASK, duration: "Depends on the treatment plan",
    bn: {
      title: "মুম্বাইয়ে ক্যান্সার চিকিৎসার পরিকল্পনা", city: "মুম্বাই",
      summary: "মুম্বাইয়ে ভারতের বড় কয়েকটি ক্যান্সার চিকিৎসা কেন্দ্র আছে। আমরা আপনার রিপোর্ট পর্যালোচনার জন্য পাঠাতে, চিকিৎসা পরিকল্পনা ও খরচ লিখিতভাবে তুলনা করতে এবং কয়েক সপ্তাহের থাকার পরিকল্পনা করতে সাহায্য করি।",
      includes: ["চিকিৎসা পরিকল্পনার জন্য আপনার রিপোর্ট ও স্ক্যান পাঠানো", "স্বীকৃত হাসপাতালগুলোর লিখিত পরিকল্পনা ও খরচ তুলনা", "রোগী ও একজন সঙ্গীর মেডিকেল ভিসার কাগজপত্র", "হাসপাতালের কাছে দীর্ঘ সময় থাকার ঘর খোঁজা"],
      costNote: ASK_BN, duration: "চিকিৎসা পরিকল্পনার ওপর নির্ভর করে",
    },
  },
  {
    service: "medical", title: "Children's heart surgery in Bengaluru", country: "India", city: "Bengaluru",
    summary: "Bengaluru has specialist paediatric cardiac centres that treat many children from abroad. We help parents understand the options, the timing and the journey, step by step.",
    includes: ["Sharing your child's echo and reports with paediatric cardiac teams", "A video call with the specialist before you decide", "Visa papers for your child and parents", "A family room near the hospital and airport pickup"],
    costNote: ASK, duration: "Usually 2 to 4 weeks in India", sortOrder: 6,
    bn: {
      title: "বেঙ্গালুরুতে শিশুদের হৃদ্‌যন্ত্রের অস্ত্রোপচার", city: "বেঙ্গালুরু",
      summary: "বেঙ্গালুরুতে শিশুদের হৃদ্‌রোগের বিশেষায়িত কেন্দ্র আছে, যেখানে বিদেশ থেকে আসা অনেক শিশুর চিকিৎসা হয়। বিকল্পগুলো, সময় ও যাত্রা ধাপে ধাপে বুঝতে আমরা মা-বাবাকে সাহায্য করি।",
      includes: ["শিশুর ইকো ও রিপোর্ট শিশু হৃদ্‌রোগ দলের কাছে পাঠানো", "সিদ্ধান্তের আগে বিশেষজ্ঞের সাথে ভিডিও কল", "শিশু ও মা-বাবার ভিসার কাগজপত্র", "হাসপাতালের কাছে পরিবারের থাকার ঘর ও বিমানবন্দর থেকে আনা"],
      costNote: ASK_BN, duration: "সাধারণত ভারতে ২ থেকে ৪ সপ্তাহ",
    },
  },
  {
    service: "medical", title: "Health screening in Singapore", country: "Singapore", city: "Singapore", sortOrder: 7,
    summary: "A full-body health screening in Singapore, done in one or two days, with the results explained to you. Good for people who want a thorough check-up with a short trip.",
    includes: ["Choosing a screening package that fits your age and history", "Booking the appointment and your visa papers", "A hotel close to the clinic", "Your results explained in Bangla"],
    costNote: ASK, duration: "2 to 4 days",
    bn: {
      title: "সিঙ্গাপুরে স্বাস্থ্য পরীক্ষা", city: "সিঙ্গাপুর",
      summary: "সিঙ্গাপুরে এক বা দুই দিনে পুরো শরীরের স্বাস্থ্য পরীক্ষা, আর ফলাফল আপনাকে বুঝিয়ে বলা হয়। যাঁরা ছোট একটি সফরে ভালোভাবে চেক-আপ করাতে চান, তাঁদের জন্য উপযুক্ত।",
      includes: ["বয়স ও আগের অসুখ অনুযায়ী পরীক্ষার প্যাকেজ বেছে নেওয়া", "অ্যাপয়েন্টমেন্ট ও ভিসার কাগজপত্র", "ক্লিনিকের কাছে হোটেল", "ফলাফল বাংলায় বুঝিয়ে দেওয়া"],
      costNote: ASK_BN, duration: "২ থেকে ৪ দিন",
    },
  },
  {
    service: "medical", title: "Specialist treatment in Kuala Lumpur", country: "Malaysia", city: "Kuala Lumpur", sortOrder: 8,
    summary: "Kuala Lumpur's private hospitals receive many international patients for orthopaedics, cardiology and fertility care. We compare options and handle the paperwork with you.",
    includes: ["Finding hospitals with the right specialists", "Written estimates you can compare", "Malaysia eVisa and hospital letters", "Travel, stay and an attendant's plan"],
    costNote: ASK, duration: "Depends on the treatment",
    bn: {
      title: "কুয়ালালামপুরে বিশেষজ্ঞ চিকিৎসা", city: "কুয়ালালামপুর",
      summary: "কুয়ালালামপুরের বেসরকারি হাসপাতালগুলোতে হাড়-জোড়া, হৃদ্‌রোগ ও সন্তান ধারণের চিকিৎসার জন্য অনেক বিদেশি রোগী আসেন। আমরা বিকল্পগুলো তুলনা করি এবং আপনার সাথে কাগজপত্র সামলাই।",
      includes: ["সঠিক বিশেষজ্ঞ আছে এমন হাসপাতাল খোঁজা", "তুলনা করার মতো লিখিত খরচের হিসাব", "মালয়েশিয়ার ই-ভিসা ও হাসপাতালের চিঠি", "যাতায়াত, থাকা ও সঙ্গীর পরিকল্পনা"],
      costNote: ASK_BN, duration: "চিকিৎসার ওপর নির্ভর করে",
    },
  },

  // ---------------------------------------------------------------- travel
  {
    service: "travel", title: "Dubai city break", country: "United Arab Emirates", city: "Dubai", sortOrder: 5,
    summary: "Desert safari, the Burj Khalifa, old souks and the beach, in a short trip that suits families and friends. We help with the UAE visa and a plan that fits your budget.",
    includes: ["A day-by-day plan", "UAE visit visa documents", "Flights and hotels compared for your budget", "Travel insurance information"],
    costNote: ASK, duration: "4 to 6 days",
    bn: {
      title: "দুবাইয়ে ছোট ভ্রমণ", city: "দুবাই",
      summary: "মরুভূমি সাফারি, বুর্জ খলিফা, পুরোনো বাজার ও সমুদ্রসৈকত: পরিবার ও বন্ধুদের জন্য একটি ছোট সফর। আমরা সংযুক্ত আরব আমিরাতের ভিসা ও আপনার বাজেট অনুযায়ী পরিকল্পনায় সাহায্য করি।",
      includes: ["দিন ধরে ধরে ভ্রমণ পরিকল্পনা", "আমিরাতের ভ্রমণ ভিসার কাগজপত্র", "বাজেট অনুযায়ী বিমান ও হোটেল তুলনা", "ভ্রমণ বিমার তথ্য"],
      costNote: ASK_BN, duration: "৪ থেকে ৬ দিন",
    },
  },
  {
    service: "travel", title: "Singapore with children", country: "Singapore", city: "Singapore", sortOrder: 6,
    summary: "Clean, safe and easy to get around: gardens, the zoo, Sentosa and science museums. A good first trip abroad with young children.",
    includes: ["A family plan with rest time built in", "Singapore visa documents for every family member", "Hotels near the metro (MRT)", "Budget for attractions and food"],
    costNote: ASK, duration: "5 days",
    bn: {
      title: "সন্তানদের নিয়ে সিঙ্গাপুর", city: "সিঙ্গাপুর",
      summary: "পরিষ্কার, নিরাপদ ও সহজে ঘোরা যায়: বাগান, চিড়িয়াখানা, সেন্টোসা ও বিজ্ঞান জাদুঘর। ছোট সন্তানদের নিয়ে প্রথম বিদেশ সফরের জন্য ভালো।",
      includes: ["বিশ্রামের সময় রেখে পরিবারের পরিকল্পনা", "পরিবারের প্রত্যেকের সিঙ্গাপুর ভিসার কাগজপত্র", "মেট্রোর (MRT) কাছে হোটেল", "দর্শনীয় স্থান ও খাবারের বাজেট"],
      costNote: ASK_BN, duration: "৫ দিন",
    },
  },
  {
    service: "travel", title: "Istanbul and Cappadocia", country: "Türkiye", city: "Istanbul", sortOrder: 7,
    summary: "Historic mosques and the Bosphorus in Istanbul, then the valleys and balloon flights of Cappadocia. History, food and landscapes in one trip.",
    includes: ["A route through Istanbul and Cappadocia", "Türkiye visa documents and appointment help", "Domestic flights or night buses compared", "Hotels in safe, central areas"],
    costNote: ASK, duration: "7 to 9 days",
    bn: {
      title: "ইস্তাম্বুল ও কাপাদোকিয়া", city: "ইস্তাম্বুল",
      summary: "ইস্তাম্বুলের ঐতিহাসিক মসজিদ ও বসফরাস, তারপর কাপাদোকিয়ার উপত্যকা ও বেলুনে ওড়া। ইতিহাস, খাবার ও প্রকৃতি এক সফরে।",
      includes: ["ইস্তাম্বুল ও কাপাদোকিয়ার ভ্রমণ পথ", "তুরস্কের ভিসার কাগজপত্র ও অ্যাপয়েন্টমেন্টে সাহায্য", "দেশের ভেতরের বিমান বা রাতের বাস তুলনা", "নিরাপদ, কেন্দ্রীয় এলাকায় হোটেল"],
      costNote: ASK_BN, duration: "৭ থেকে ৯ দিন",
    },
  },
  {
    service: "travel", title: "Maldives honeymoon or beach holiday", country: "Maldives", city: "Malé", sortOrder: 8,
    summary: "Clear water and island resorts, a short flight from Dhaka. The Maldives gives visitors a visa on arrival, so the planning is mostly about choosing the right island and budget.",
    includes: ["Choosing between local islands and resorts", "What to carry for arrival (return ticket, booking, funds)", "Speedboat or seaplane transfers explained", "A budget that includes meals and transfers"],
    costNote: ASK, duration: "4 to 6 days",
    bn: {
      title: "মালদ্বীপে হানিমুন বা সমুদ্রসৈকতে ছুটি", city: "মালে",
      summary: "স্বচ্ছ পানি ও দ্বীপের রিসোর্ট, ঢাকা থেকে অল্প সময়ের বিমানযাত্রা। মালদ্বীপ পর্যটকদের পৌঁছানোর পর ভিসা দেয়, তাই পরিকল্পনার মূল কাজ সঠিক দ্বীপ ও বাজেট বেছে নেওয়া।",
      includes: ["স্থানীয় দ্বীপ না রিসোর্ট, তা বেছে নেওয়া", "পৌঁছানোর সময় যা লাগবে (ফিরতি টিকিট, বুকিং, টাকা)", "স্পিডবোট বা সি-প্লেন যাতায়াত বুঝিয়ে বলা", "খাবার ও যাতায়াতসহ বাজেট"],
      costNote: ASK_BN, duration: "৪ থেকে ৬ দিন",
    },
  },
  {
    service: "travel", title: "Sri Lanka: Kandy, Ella and the south coast", country: "Sri Lanka", city: "Colombo", sortOrder: 9,
    summary: "Tea hills, the famous train ride to Ella, wildlife parks and beaches. A green, relaxed trip with an online travel authorisation before you go.",
    includes: ["A route by train and road", "Online travel authorisation (ETA) help", "Hotels and a trusted driver-guide", "Budget for the whole trip"],
    costNote: ASK, duration: "6 to 8 days",
    bn: {
      title: "শ্রীলঙ্কা: ক্যান্ডি, এলা ও দক্ষিণের উপকূল", city: "কলম্বো",
      summary: "চা-বাগানের পাহাড়, এলার বিখ্যাত ট্রেনযাত্রা, বন্যপ্রাণী উদ্যান ও সমুদ্রসৈকত। সবুজ, আরামদায়ক একটি সফর; যাওয়ার আগে অনলাইনে ভ্রমণ অনুমতি নিতে হয়।",
      includes: ["ট্রেন ও সড়কপথে ভ্রমণ পরিকল্পনা", "অনলাইন ভ্রমণ অনুমতি (ETA) নিতে সাহায্য", "হোটেল ও বিশ্বস্ত চালক-গাইড", "পুরো সফরের বাজেট"],
      costNote: ASK_BN, duration: "৬ থেকে ৮ দিন",
    },
  },

  // ---------------------------------------------------------------- jobs
  {
    service: "jobs", title: "Germany: IT and engineering jobs (EU Blue Card)", country: "Germany", city: "", sortOrder: 5,
    summary: "Germany hires software developers and engineers from abroad. With a recognised degree and a job offer above the salary threshold you can get an EU Blue Card; the Opportunity Card (Chancenkarte) lets some skilled people come to look for work.",
    includes: ["Checking that your degree is recognised (anabin)", "Which route fits you: Blue Card, Opportunity Card or another", "A German-style CV and cover letter", "Visa appointment and document checklist"],
    costNote: ASK, duration: "3 to 9 months",
    bn: {
      title: "জার্মানি: আইটি ও প্রকৌশল চাকরি (ইইউ ব্লু কার্ড)",
      summary: "জার্মানি বিদেশ থেকে সফটওয়্যার ডেভেলপার ও প্রকৌশলী নেয়। স্বীকৃত ডিগ্রি আর নির্দিষ্ট বেতনসীমার বেশি বেতনের চাকরির প্রস্তাব থাকলে ইইউ ব্লু কার্ড পাওয়া যায়; অপরচুনিটি কার্ড (চান্সেনকার্টে) দিয়ে কিছু দক্ষ মানুষ চাকরি খুঁজতে যেতে পারেন।",
      includes: ["আপনার ডিগ্রি স্বীকৃত কি না যাচাই (anabin)", "কোন পথ আপনার জন্য: ব্লু কার্ড, অপরচুনিটি কার্ড বা অন্য কিছু", "জার্মান ধাঁচের সিভি ও কভার লেটার", "ভিসা অ্যাপয়েন্টমেন্ট ও কাগজপত্রের তালিকা"],
      costNote: ASK_BN, duration: "৩ থেকে ৯ মাস",
    },
  },
  {
    service: "jobs", title: "Nurses: working in Germany", country: "Germany", city: "", sortOrder: 6,
    summary: "German hospitals and care homes recruit nurses from abroad. You need your nursing qualification recognised and German language skills, usually at B1 or B2 level.",
    includes: ["The recognition (Anerkennung) steps for nurses", "A German language plan and test targets", "Checking that an employer or programme is genuine", "Visa and what happens after you arrive"],
    costNote: ASK, duration: "12 to 24 months to get ready",
    bn: {
      title: "নার্স: জার্মানিতে কাজ",
      summary: "জার্মানির হাসপাতাল ও কেয়ার হোম বিদেশ থেকে নার্স নেয়। আপনার নার্সিং যোগ্যতার স্বীকৃতি আর জার্মান ভাষার দক্ষতা লাগবে, সাধারণত বি১ বা বি২ স্তরের।",
      includes: ["নার্সদের স্বীকৃতির (Anerkennung) ধাপগুলো", "জার্মান ভাষা শেখার পরিকল্পনা ও পরীক্ষার লক্ষ্য", "নিয়োগকর্তা বা প্রোগ্রাম আসল কি না যাচাই", "ভিসা ও পৌঁছানোর পরের ধাপ"],
      costNote: ASK_BN, duration: "প্রস্তুত হতে ১২ থেকে ২৪ মাস",
    },
  },
  {
    service: "jobs", title: "Hotel and resort jobs in the Maldives", country: "Maldives", city: "", sortOrder: 7,
    summary: "Resorts in the Maldives hire cooks, waiters, housekeeping and maintenance staff. We help you check the resort and the offer, and complete BMET clearance before you fly.",
    includes: ["Checking that the resort and offer are real", "Reading the contract: salary, service charge, housing, leave", "Work visa and BMET clearance", "What island life and work are like"],
    costNote: ASK, duration: "1 to 3 months",
    bn: {
      title: "মালদ্বীপে হোটেল ও রিসোর্টে চাকরি",
      summary: "মালদ্বীপের রিসোর্টগুলো রাঁধুনি, ওয়েটার, হাউসকিপিং ও রক্ষণাবেক্ষণ কর্মী নেয়। রিসোর্ট ও প্রস্তাব যাচাই করতে এবং যাওয়ার আগে বিএমইটি ছাড়পত্র নিতে আমরা সাহায্য করি।",
      includes: ["রিসোর্ট ও প্রস্তাব আসল কি না যাচাই", "চুক্তি পড়া: বেতন, সার্ভিস চার্জ, থাকা, ছুটি", "কাজের ভিসা ও বিএমইটি ছাড়পত্র", "দ্বীপে জীবন ও কাজ কেমন"],
      costNote: ASK_BN, duration: "১ থেকে ৩ মাস",
    },
  },
  {
    service: "jobs", title: "CV and interview preparation for jobs abroad", country: "", city: "", sortOrder: 8,
    summary: "Employers abroad expect a different CV and interview style. We rewrite your CV for the country you are applying to and practise the interview with you, online.",
    includes: ["Your CV rewritten for the target country", "A short cover letter you can adapt", "A practice interview with feedback", "Questions to ask the employer"],
    costNote: ASK, duration: "1 to 2 weeks",
    bn: {
      title: "বিদেশে চাকরির জন্য সিভি ও ইন্টারভিউ প্রস্তুতি",
      summary: "বিদেশের নিয়োগকর্তারা ভিন্ন ধরনের সিভি ও ইন্টারভিউ আশা করেন। আপনি যে দেশে আবেদন করছেন, সেই দেশের মতো করে আমরা আপনার সিভি নতুন করে লিখি এবং অনলাইনে আপনার সাথে ইন্টারভিউ অনুশীলন করি।",
      includes: ["লক্ষ্য দেশের উপযোগী করে নতুন সিভি", "প্রয়োজনমতো বদলানো যায় এমন ছোট কভার লেটার", "মতামতসহ একটি অনুশীলন ইন্টারভিউ", "নিয়োগকর্তাকে যে প্রশ্নগুলো করবেন"],
      costNote: ASK_BN, duration: "১ থেকে ২ সপ্তাহ",
    },
  },

  // ---------------------------------------------------------------- academic
  {
    service: "academic", title: "Paid PhD positions in the Netherlands", country: "Netherlands", city: "", sortOrder: 5,
    summary: "Most PhD candidates in the Netherlands are employed by their university and paid a salary. Positions are advertised like jobs, each with its own project and deadline.",
    includes: ["Where Dutch universities advertise PhD vacancies", "Matching your master's and research to a project", "Motivation letter and academic CV", "Interview preparation"],
    costNote: "Paid positions: you don't pay to apply. Ask us for application help.", duration: "2 to 6 months per application",
    bn: {
      title: "নেদারল্যান্ডসে বেতনসহ পিএইচডি",
      summary: "নেদারল্যান্ডসে বেশিরভাগ পিএইচডি গবেষক বিশ্ববিদ্যালয়ের কর্মী হিসেবে বেতন পান। পদগুলো চাকরির মতো বিজ্ঞাপন দেওয়া হয়, প্রতিটির নিজস্ব প্রকল্প ও শেষ তারিখ থাকে।",
      includes: ["ডাচ বিশ্ববিদ্যালয়গুলো কোথায় পিএইচডি পদের বিজ্ঞাপন দেয়", "আপনার মাস্টার্স ও গবেষণার সাথে মিলিয়ে প্রকল্প বেছে নেওয়া", "মোটিভেশন লেটার ও একাডেমিক সিভি", "ইন্টারভিউ প্রস্তুতি"],
      costNote: "বেতনসহ পদ: আবেদনে টাকা লাগে না। আবেদনে সাহায্যের জন্য আমাদের জিজ্ঞেস করুন।", duration: "প্রতিটি আবেদনে ২ থেকে ৬ মাস",
    },
  },
  {
    service: "academic", title: "Postdoctoral research in Japan (JSPS)", country: "Japan", city: "", sortOrder: 6,
    summary: "Japan's JSPS postdoctoral fellowships pay young researchers to work with a host in Japan. Most applications go through the Japanese host, so finding the right host comes first.",
    includes: ["Finding a host researcher in Japan", "A research plan that fits the host's group", "Application timing for the recruitment periods", "Moving to Japan with your family"],
    costNote: "A funded fellowship: you don't pay to apply.", duration: "About 1 year from first contact",
    bn: {
      title: "জাপানে পোস্টডক্টরাল গবেষণা (JSPS)",
      summary: "জাপানের জেএসপিএস পোস্টডক্টরাল ফেলোশিপ তরুণ গবেষকদের জাপানের একজন হোস্টের সাথে কাজ করতে বেতন দেয়। বেশিরভাগ আবেদন জাপানি হোস্টের মাধ্যমে যায়, তাই প্রথমে সঠিক হোস্ট খোঁজা দরকার।",
      includes: ["জাপানে হোস্ট গবেষক খোঁজা", "হোস্টের দলের সাথে মিলিয়ে গবেষণা পরিকল্পনা", "আবেদনের সময়সূচি", "পরিবার নিয়ে জাপানে যাওয়া"],
      costNote: "অর্থায়িত ফেলোশিপ: আবেদনে টাকা লাগে না।", duration: "প্রথম যোগাযোগ থেকে প্রায় ১ বছর",
    },
  },
  {
    service: "academic", title: "Presenting at a conference abroad", country: "", city: "", sortOrder: 7,
    summary: "Your paper was accepted abroad: now the visa, travel grant and costs. We help you apply for travel support and prepare a strong conference visa application.",
    includes: ["Finding travel grants for your field", "Invitation and acceptance letters for the visa", "Visa documents and appointment", "A budget for registration, travel and stay"],
    costNote: ASK, duration: "1 to 3 months before the conference",
    bn: {
      title: "বিদেশে কনফারেন্সে গবেষণা উপস্থাপন",
      summary: "আপনার গবেষণাপত্র বিদেশের কনফারেন্সে গৃহীত হয়েছে: এখন ভিসা, ভ্রমণ অনুদান ও খরচ। ভ্রমণ সহায়তার আবেদন আর শক্ত একটি কনফারেন্স ভিসা আবেদন তৈরিতে আমরা সাহায্য করি।",
      includes: ["আপনার বিষয়ের ভ্রমণ অনুদান খোঁজা", "ভিসার জন্য আমন্ত্রণ ও গ্রহণপত্র", "ভিসার কাগজপত্র ও অ্যাপয়েন্টমেন্ট", "নিবন্ধন, যাতায়াত ও থাকার বাজেট"],
      costNote: ASK_BN, duration: "কনফারেন্সের ১ থেকে ৩ মাস আগে",
    },
  },
  {
    service: "academic", title: "Academic CV and research statement review", country: "", city: "", sortOrder: 8,
    summary: "Applying for a lecturer post, postdoc or fellowship? We review your academic CV, research statement and cover letter so they read clearly to international committees.",
    includes: ["Academic CV structure and publication list", "Research and teaching statements", "A cover letter for a specific post", "Written comments and one revision round"],
    costNote: ASK, duration: "5 to 7 working days",
    bn: {
      title: "একাডেমিক সিভি ও গবেষণা বিবৃতি পর্যালোচনা",
      summary: "লেকচারার পদ, পোস্টডক বা ফেলোশিপে আবেদন করছেন? আমরা আপনার একাডেমিক সিভি, গবেষণা বিবৃতি ও কভার লেটার পর্যালোচনা করি, যাতে আন্তর্জাতিক নির্বাচন কমিটির কাছে সেগুলো পরিষ্কার লাগে।",
      includes: ["একাডেমিক সিভির কাঠামো ও প্রকাশনার তালিকা", "গবেষণা ও শিক্ষাদান বিবৃতি", "নির্দিষ্ট পদের জন্য কভার লেটার", "লিখিত মতামত ও একবার সংশোধন"],
      costNote: ASK_BN, duration: "৫ থেকে ৭ কর্মদিবস",
    },
  },

  // ---------------------------------------------------------------- relocation
  {
    service: "relocation", title: "Germany: join your spouse (family reunion)", country: "Germany", city: "", sortOrder: 5,
    summary: "If your spouse lives and works in Germany, you can usually join them on a family reunion visa. Many applicants need basic German (A1), though some, such as spouses of EU Blue Card holders, are exempt.",
    includes: ["Checking which rules apply to your family", "Marriage certificate translation and attestation", "A German A1 plan, if you need it", "Your document checklist and embassy appointment"],
    costNote: ASK, duration: "3 to 6 months",
    bn: {
      title: "জার্মানি: স্বামী বা স্ত্রীর কাছে যাওয়া (পারিবারিক পুনর্মিলন)",
      summary: "আপনার স্বামী বা স্ত্রী জার্মানিতে থাকেন ও কাজ করেন হলে সাধারণত পারিবারিক পুনর্মিলন ভিসায় তাঁর কাছে যেতে পারেন। অনেক আবেদনকারীর প্রাথমিক জার্মান (এ১) লাগে, তবে কিছু ক্ষেত্রে, যেমন ইইউ ব্লু কার্ডধারীর স্বামী বা স্ত্রীর, লাগে না।",
      includes: ["আপনার পরিবারের জন্য কোন নিয়ম প্রযোজ্য তা যাচাই", "বিয়ের সনদের অনুবাদ ও সত্যায়ন", "প্রয়োজন হলে জার্মান এ১ শেখার পরিকল্পনা", "কাগজপত্রের তালিকা ও দূতাবাসের অ্যাপয়েন্টমেন্ট"],
      costNote: ASK_BN, duration: "৩ থেকে ৬ মাস",
    },
  },
  {
    service: "relocation", title: "United States: family immigrant visa", country: "United States", city: "", sortOrder: 6,
    summary: "US citizens and green-card holders can petition for some family members. After the petition is approved, the case moves to the National Visa Center and then to an interview at the US Embassy in Dhaka.",
    includes: ["Which family category you are in, and typical waiting times", "The steps: petition, National Visa Center, interview", "Civil documents and translations", "Medical exam and interview preparation"],
    costNote: ASK, duration: "From about a year to many years, by category",
    bn: {
      title: "যুক্তরাষ্ট্র: পারিবারিক অভিবাসী ভিসা",
      summary: "মার্কিন নাগরিক ও গ্রিন কার্ডধারীরা পরিবারের কিছু সদস্যের জন্য আবেদন (পিটিশন) করতে পারেন। পিটিশন অনুমোদনের পর মামলা ন্যাশনাল ভিসা সেন্টারে যায়, তারপর ঢাকার মার্কিন দূতাবাসে ইন্টারভিউ হয়।",
      includes: ["আপনি কোন পারিবারিক শ্রেণিতে, আর সাধারণত কত অপেক্ষা", "ধাপগুলো: পিটিশন, ন্যাশনাল ভিসা সেন্টার, ইন্টারভিউ", "সিভিল কাগজপত্র ও অনুবাদ", "মেডিকেল পরীক্ষা ও ইন্টারভিউ প্রস্তুতি"],
      costNote: ASK_BN, duration: "শ্রেণি অনুযায়ী প্রায় এক বছর থেকে অনেক বছর",
    },
  },
  {
    service: "relocation", title: "Canada: permanent residence through Express Entry", country: "Canada", city: "", sortOrder: 7,
    summary: "Express Entry is Canada's main system for skilled workers who want permanent residence. You create a profile, get a score, and wait for an invitation to apply.",
    includes: ["A first estimate of your score", "Language tests and education assessment (ECA)", "Proof of funds and work experience letters", "Bringing your spouse and children"],
    costNote: ASK, duration: "Often 1 to 2 years",
    bn: {
      title: "কানাডা: এক্সপ্রেস এন্ট্রির মাধ্যমে স্থায়ী বসবাস",
      summary: "স্থায়ী বসবাস চান এমন দক্ষ কর্মীদের জন্য এক্সপ্রেস এন্ট্রি কানাডার প্রধান ব্যবস্থা। আপনি একটি প্রোফাইল তৈরি করেন, একটি স্কোর পান, তারপর আবেদনের আমন্ত্রণের অপেক্ষা করেন।",
      includes: ["আপনার স্কোরের প্রাথমিক হিসাব", "ভাষা পরীক্ষা ও শিক্ষাগত যোগ্যতা মূল্যায়ন (ECA)", "টাকার প্রমাণ ও কাজের অভিজ্ঞতার চিঠি", "স্বামী বা স্ত্রী ও সন্তানদের সাথে নেওয়া"],
      costNote: ASK_BN, duration: "প্রায়ই ১ থেকে ২ বছর",
    },
  },
  {
    service: "relocation", title: "Settling in: schools, housing and a monthly budget", country: "", city: "", sortOrder: 8,
    summary: "Moving is more than a visa. We help your family plan the first months: where to live, how school admission works for your children and what a realistic monthly budget looks like.",
    includes: ["Neighbourhoods and renting, explained", "School admission steps for your children", "A first-months budget for your city", "A checklist for the first two weeks"],
    costNote: ASK, duration: "2 to 4 weeks of planning",
    bn: {
      title: "নতুন দেশে গুছিয়ে ওঠা: স্কুল, বাসা ও মাসিক বাজেট",
      summary: "বিদেশে যাওয়া মানে শুধু ভিসা নয়। প্রথম কয়েক মাসের পরিকল্পনায় আমরা আপনার পরিবারকে সাহায্য করি: কোথায় থাকবেন, সন্তানদের স্কুলে ভর্তি কীভাবে হয় আর বাস্তবসম্মত মাসিক বাজেট কেমন।",
      includes: ["এলাকা ও বাসা ভাড়া বুঝিয়ে বলা", "সন্তানদের স্কুলে ভর্তির ধাপ", "আপনার শহরে প্রথম কয়েক মাসের বাজেট", "প্রথম দুই সপ্তাহের কাজের তালিকা"],
      costNote: ASK_BN, duration: "২ থেকে ৪ সপ্তাহের পরিকল্পনা",
    },
  },
];

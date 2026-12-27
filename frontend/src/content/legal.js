// The Privacy Policy, Terms of Service and Refund Policy (Module 31), in English and Bangla.
// They describe what GLOBENTRA ACTUALLY does (checked against the code in Dec 2026); when the code
// changes how data or payments are handled, update the text here and POLICY_UPDATED.
// {operator}, {email}, {phone} and {address} are filled in from Admin -> Site & contact info.
// Each section: { heading, paragraphs: [...], list: [...] } (both optional).

export const POLICY_UPDATED = "2026-12-28";

export const LEGAL = {
  privacy: {
    en: {
      title: "Privacy Policy",
      intro: "This policy explains what information GLOBENTRA keeps about you, why, who else sees it, and the choices you have. GLOBENTRA is run by {operator}.",
      sections: [
        {
          heading: "What we keep",
          list: [
            "Your account: name, email address, your chosen language, and a scrambled (hashed) version of your password. We never see or store your actual password.",
            "What you save and track: saved opportunities, saved searches, and the applications you track, with your notes and checklists.",
            "Your study profile, if you fill it in (target degree, fields of study, preferred countries, English test score, funding wanted). It is used only to recommend opportunities to you.",
            "Document Studio: the drafts you upload, the details you give with each request, your replies, and the documents and feedback our team returns to you.",
            "Payments: the amount, the status and the reference numbers from our payment partner SSLCommerz, and the payment method type (for example \"bKash\" or \"VISA\"). Your card number, PIN and wallet details are entered on SSLCommerz's own page and never reach GLOBENTRA. The phone number and address you give at checkout are passed to SSLCommerz and not stored by us.",
            "Messages you send through the Contact page: your name, email address and message.",
            "Waitlists for upcoming services (medical treatment, travel, overseas jobs, academic careers, relocation): your name and email address, and the phone number, country and note if you add them. We use them only to tell you when that service opens.",
            "Notifications we show you inside GLOBENTRA (kept for 90 days).",
          ],
        },
        {
          heading: "What we do not keep",
          list: [
            "Questions you ask the AI guide are answered and then forgotten; we do not save them.",
            "We do not use advertising or tracking tools, and we do not sell your information.",
            "Our server briefly uses your internet (IP) address to stop abuse, such as repeated failed logins. It is not saved with your account.",
          ],
        },
        {
          heading: "Why we use it",
          list: [
            "To run your account and the tools you use (saving, tracking, alerts and reminders).",
            "To provide the document services you request and to contact you about them.",
            "To take payments, issue refunds and keep the financial records the law requires.",
            "To answer your messages and to keep GLOBENTRA secure.",
          ],
        },
        {
          heading: "Who else sees it",
          paragraphs: ["Only the GLOBENTRA team can see your private documents and requests. We share information only with the services that GLOBENTRA needs in order to work:"],
          list: [
            "SSLCommerz, to process payments and refunds.",
            "Our hosting and database providers, which store the website and its data for us.",
            "An email delivery service, to send you account and service emails.",
            "When the AI guide is live (OpenAI ChatGPT, Google Gemini or Anthropic Claude), the text of your questions, and your study profile if you filled it in (never your name or email), is sent to that service to produce an answer. On Gemini's free service, Google may use this content to improve its products. The guide's page shows which service answers.",
            "Google Fonts provides the website's lettering, so your browser connects to Google to load it.",
          ],
        },
        {
          heading: "Your browser",
          paragraphs: ["GLOBENTRA keeps three small things in your browser's storage: your login (so you stay signed in), your language and your light/dark theme. We do not use tracking cookies."],
        },
        {
          heading: "How long we keep it",
          list: [
            "Your account and what you saved stay until you delete your account.",
            "When you delete your account (Profile & settings), we delete your profile, saved items, tracked applications, document requests and their files, and notifications. Payment records are kept as financial records, but your name is removed from them.",
            "Uploaded files that were never attached to a request are deleted automatically after a day.",
            "Contact messages are deleted by our team when they are no longer needed.",
          ],
        },
        {
          heading: "How we protect it",
          paragraphs: ["Passwords are hashed, the website uses encrypted connections (HTTPS), and your uploaded documents are stored privately: only you and the GLOBENTRA team can open them, after signing in. No system is perfectly secure, but we work to keep your information safe and will tell you if something goes wrong that affects you."],
        },
        {
          heading: "Your choices and rights",
          list: [
            "Download a copy of everything we keep about you: Profile & settings → Your data.",
            "Correct your name, email or language at any time in Profile & settings.",
            "Delete your account and its data: Profile & settings → Delete account.",
            "Ask us anything about your information, or ask us to delete a contact message: write to {email}.",
          ],
        },
        {
          heading: "Young people",
          paragraphs: ["GLOBENTRA is for students preparing study, scholarship and career applications. If you are under 18, please use it with a parent's or guardian's knowledge."],
        },
        {
          heading: "Changes and contact",
          paragraphs: ["If we change this policy, we will update the date at the top, and tell signed-in users about important changes. Questions: {operator}, {address}. Email {email}, phone {phone}."],
        },
      ],
    },
    bn: {
      title: "গোপনীয়তা নীতি",
      intro: "এই নীতিতে ব্যাখ্যা করা হয়েছে GLOBENTRA আপনার কোন তথ্য রাখে, কেন রাখে, আর কে কে তা দেখতে পায়, এবং আপনার কী কী বেছে নেওয়ার সুযোগ আছে। GLOBENTRA পরিচালনা করে {operator}।",
      sections: [
        {
          heading: "আমরা কী রাখি",
          list: [
            "আপনার অ্যাকাউন্ট: নাম, ইমেইল ঠিকানা, আপনার বেছে নেওয়া ভাষা, এবং আপনার পাসওয়ার্ডের একটি এলোমেলো (হ্যাশ করা) রূপ। আপনার আসল পাসওয়ার্ড আমরা কখনো দেখি না বা রাখি না।",
            "আপনি যা সংরক্ষণ ও ট্র্যাক করেন: সংরক্ষিত সুযোগ, সংরক্ষিত সার্চ, এবং আপনার নোট ও চেকলিস্টসহ ট্র্যাক করা আবেদন।",
            "আপনার পড়াশোনার প্রোফাইল, যদি পূরণ করেন (লক্ষ্য ডিগ্রি, পড়ার বিষয়, পছন্দের দেশ, ইংরেজি পরীক্ষার স্কোর, প্রয়োজনীয় অর্থায়ন)। এটি শুধু আপনাকে সুযোগ সুপারিশ করতে ব্যবহার করা হয়।",
            "ডকুমেন্ট স্টুডিও: আপনার আপলোড করা খসড়া, প্রতিটি অনুরোধের সাথে দেওয়া তথ্য, আপনার উত্তর, এবং আমাদের টিমের ফেরত দেওয়া ডকুমেন্ট ও পরামর্শ।",
            "পেমেন্ট: পরিমাণ, অবস্থা, আমাদের পেমেন্ট পার্টনার SSLCommerz-এর রেফারেন্স নম্বর, এবং পেমেন্টের ধরন (যেমন \"বিকাশ\" বা \"VISA\")। আপনার কার্ড নম্বর, পিন ও ওয়ালেটের তথ্য SSLCommerz-এর নিজস্ব পাতায় দেওয়া হয় এবং কখনো GLOBENTRA-তে আসে না। চেকআউটে দেওয়া ফোন নম্বর ও ঠিকানা SSLCommerz-এর কাছে পাঠানো হয়, আমরা সেগুলো রাখি না।",
            "যোগাযোগ পাতা থেকে পাঠানো বার্তা: আপনার নাম, ইমেইল ঠিকানা ও বার্তা।",
            "শিগগিরই আসা সেবার অপেক্ষা-তালিকা (চিকিৎসা, ভ্রমণ, বিদেশে চাকরি, একাডেমিক ক্যারিয়ার, স্থানান্তর): আপনার নাম ও ইমেইল ঠিকানা, এবং দিলে ফোন নম্বর, দেশ ও নোট। সেবাটি চালু হলে আপনাকে জানাতেই শুধু এগুলো ব্যবহার করা হয়।",
            "GLOBENTRA-র ভেতরে দেখানো নোটিফিকেশন (৯০ দিন রাখা হয়)।",
          ],
        },
        {
          heading: "আমরা কী রাখি না",
          list: [
            "AI গাইডকে করা প্রশ্নের উত্তর দেওয়ার পর তা আর রাখা হয় না।",
            "আমরা কোনো বিজ্ঞাপন বা ট্র্যাকিং টুল ব্যবহার করি না, এবং আপনার তথ্য বিক্রি করি না।",
            "অপব্যবহার (যেমন বারবার ভুল লগইন) ঠেকাতে আমাদের সার্ভার অল্প সময়ের জন্য আপনার ইন্টারনেট (IP) ঠিকানা ব্যবহার করে। এটি আপনার অ্যাকাউন্টের সাথে সংরক্ষণ করা হয় না।",
          ],
        },
        {
          heading: "কেন ব্যবহার করি",
          list: [
            "আপনার অ্যাকাউন্ট ও আপনার ব্যবহৃত টুলগুলো (সংরক্ষণ, ট্র্যাকিং, অ্যালার্ট ও রিমাইন্ডার) চালাতে।",
            "আপনার অনুরোধ করা ডকুমেন্ট সেবা দিতে এবং সে বিষয়ে আপনার সাথে যোগাযোগ করতে।",
            "পেমেন্ট নিতে, টাকা ফেরত দিতে এবং আইন অনুযায়ী প্রয়োজনীয় আর্থিক রেকর্ড রাখতে।",
            "আপনার বার্তার উত্তর দিতে এবং GLOBENTRA নিরাপদ রাখতে।",
          ],
        },
        {
          heading: "আর কে দেখতে পায়",
          paragraphs: ["আপনার ব্যক্তিগত ডকুমেন্ট ও অনুরোধ শুধু GLOBENTRA টিম দেখতে পারে। GLOBENTRA চালাতে যে সেবাগুলো দরকার, শুধু সেগুলোর সাথেই আমরা তথ্য শেয়ার করি:"],
          list: [
            "SSLCommerz, পেমেন্ট ও টাকা ফেরতের জন্য।",
            "আমাদের হোস্টিং ও ডেটাবেস সেবাদাতা, যারা আমাদের হয়ে ওয়েবসাইট ও এর তথ্য সংরক্ষণ করে।",
            "একটি ইমেইল পাঠানোর সেবা, আপনাকে অ্যাকাউন্ট ও সেবা-সংক্রান্ত ইমেইল পাঠাতে।",
            "AI গাইড লাইভ থাকলে (OpenAI ChatGPT, Google Gemini বা Anthropic Claude), উত্তর তৈরির জন্য আপনার প্রশ্নের লেখা, এবং পূরণ করে থাকলে আপনার পড়াশোনার প্রোফাইল (কখনো আপনার নাম বা ইমেইল নয়), সেই সেবায় পাঠানো হয়। Gemini-র বিনামূল্যের সেবায় Google এই কনটেন্ট নিজেদের পণ্য উন্নত করতে ব্যবহার করতে পারে। কোন সেবা উত্তর দিচ্ছে তা গাইডের পাতায় দেখানো হয়।",
            "ওয়েবসাইটের অক্ষরগুলো Google Fonts থেকে আসে, তাই সেগুলো লোড করতে আপনার ব্রাউজার Google-এর সাথে সংযোগ করে।",
          ],
        },
        {
          heading: "আপনার ব্রাউজার",
          paragraphs: ["GLOBENTRA আপনার ব্রাউজারের স্টোরেজে তিনটি ছোট জিনিস রাখে: আপনার লগইন (যাতে আপনি সাইন ইন থাকেন), আপনার ভাষা ও আপনার লাইট/ডার্ক থিম। আমরা কোনো ট্র্যাকিং কুকি ব্যবহার করি না।"],
        },
        {
          heading: "কতদিন রাখি",
          list: [
            "আপনার অ্যাকাউন্ট ও সংরক্ষিত জিনিস আপনি অ্যাকাউন্ট মুছে না ফেলা পর্যন্ত থাকে।",
            "অ্যাকাউন্ট মুছে ফেললে (প্রোফাইল ও সেটিংস), আমরা আপনার প্রোফাইল, সংরক্ষিত জিনিস, ট্র্যাক করা আবেদন, ডকুমেন্ট অনুরোধ ও সেগুলোর ফাইল, এবং নোটিফিকেশন মুছে ফেলি। পেমেন্টের রেকর্ড আর্থিক রেকর্ড হিসেবে থাকে, তবে সেখান থেকে আপনার নাম সরিয়ে ফেলা হয়।",
            "কোনো অনুরোধে যুক্ত না হওয়া আপলোড করা ফাইল এক দিন পর আপনা-আপনি মুছে যায়।",
            "যোগাযোগের বার্তা প্রয়োজন ফুরালে আমাদের টিম মুছে ফেলে।",
          ],
        },
        {
          heading: "কীভাবে সুরক্ষিত রাখি",
          paragraphs: ["পাসওয়ার্ড হ্যাশ করে রাখা হয়, ওয়েবসাইট এনক্রিপ্টেড সংযোগ (HTTPS) ব্যবহার করে, এবং আপনার আপলোড করা ডকুমেন্ট ব্যক্তিগতভাবে সংরক্ষিত থাকে: সাইন ইন করার পর শুধু আপনি ও GLOBENTRA টিম সেগুলো খুলতে পারেন। কোনো ব্যবস্থাই শতভাগ নিরাপদ নয়, তবে আমরা আপনার তথ্য নিরাপদ রাখতে কাজ করি এবং আপনাকে প্রভাবিত করে এমন কোনো সমস্যা হলে আপনাকে জানাব।"],
        },
        {
          heading: "আপনার অধিকার ও পছন্দ",
          list: [
            "আমাদের কাছে আপনার যা আছে তার একটি কপি ডাউনলোড করুন: প্রোফাইল ও সেটিংস → আপনার তথ্য।",
            "যেকোনো সময় প্রোফাইল ও সেটিংস থেকে আপনার নাম, ইমেইল বা ভাষা ঠিক করুন।",
            "আপনার অ্যাকাউন্ট ও এর তথ্য মুছে ফেলুন: প্রোফাইল ও সেটিংস → অ্যাকাউন্ট মুছুন।",
            "আপনার তথ্য নিয়ে যেকোনো প্রশ্ন, বা কোনো যোগাযোগের বার্তা মুছে ফেলার অনুরোধ: {email} ঠিকানায় লিখুন।",
          ],
        },
        {
          heading: "অল্পবয়সীরা",
          paragraphs: ["GLOBENTRA পড়াশোনা, স্কলারশিপ ও ক্যারিয়ারের আবেদন প্রস্তুতকারী শিক্ষার্থীদের জন্য। আপনার বয়স ১৮-র কম হলে, অনুগ্রহ করে মা-বাবা বা অভিভাবকের জানামতে ব্যবহার করুন।"],
        },
        {
          heading: "পরিবর্তন ও যোগাযোগ",
          paragraphs: ["এই নীতি পরিবর্তন করলে আমরা উপরের তারিখ হালনাগাদ করব, এবং গুরুত্বপূর্ণ পরিবর্তন হলে সাইন-ইন করা ব্যবহারকারীদের জানাব। প্রশ্ন থাকলে: {operator}, {address}। ইমেইল {email}, ফোন {phone}।"],
        },
      ],
    },
  },

  terms: {
    en: {
      title: "Terms of Service",
      intro: "These terms are the agreement between you and {operator}, who runs GLOBENTRA, for using the website and its services. By creating an account or paying for a service, you accept them.",
      sections: [
        {
          heading: "Your account",
          list: [
            "Give your real name and an email address you use, and keep your password to yourself. You are responsible for what happens in your account.",
            "One account is for one person.",
            "We may suspend an account that breaks these terms or puts other people or GLOBENTRA at risk.",
          ],
        },
        {
          heading: "Opportunity information",
          paragraphs: ["We collect scholarship, university and programme information from official sources and show when each listing was last checked. Universities and funders can change their rules and deadlines at any time, so always confirm the details on the official website before you apply. GLOBENTRA is not part of, and does not speak for, any university or funder unless a listing says so. We cannot promise any admission, scholarship, visa or job."],
        },
        {
          heading: "The AI guide",
          paragraphs: ["The AI guide gives general guidance based on GLOBENTRA's information. It can be wrong or incomplete, and it is not legal, immigration or financial advice. Check important decisions with the official source."],
        },
        {
          heading: "Document services",
          list: [
            "You keep the rights to the documents you upload. You confirm that you are allowed to share them, and we use them only to provide the service you asked for.",
            "Everything in your application must be true. We improve how your story is told; we do not invent achievements, grades or experiences, and we may decline a request that asks us to.",
            "You are responsible for checking the final document and for what you submit to universities, funders or employers.",
            "Our team starts once the request is submitted and, for a paid service, once the payment is confirmed.",
          ],
        },
        {
          heading: "Prices and payment",
          paragraphs: ["Prices are shown in Bangladeshi taka (BDT) on the Pricing page and before you submit a request; an urgent request may cost more, as shown. Payments are processed securely by SSLCommerz. Refunds follow our Refund Policy."],
        },
        {
          heading: "Templates and website content",
          paragraphs: ["You may download and use GLOBENTRA's templates for your own applications. Please do not resell them or copy the website's content as your own. Photos are credited on the Photo credits page."],
        },
        {
          heading: "Acceptable use",
          list: [
            "Do not upload anything illegal, harmful or that belongs to someone else without permission.",
            "Do not try to get into other people's accounts or files, or to break, overload or copy the website.",
            "Do not use the Contact page or other forms for spam.",
          ],
        },
        {
          heading: "Our responsibility",
          paragraphs: ["We provide GLOBENTRA with care, but we cannot guarantee that it will always be available or free of mistakes. As far as the law allows, our total responsibility for a paid service is limited to the amount you paid for it. Nothing in these terms removes rights you have under the law of Bangladesh."],
        },
        {
          heading: "Changes, law and contact",
          paragraphs: ["We may update these terms; the date at the top shows the latest version, and we will tell signed-in users about important changes. These terms are governed by the laws of Bangladesh. Contact: {operator}, {address}. Email {email}, phone {phone}."],
        },
      ],
    },
    bn: {
      title: "সেবার শর্তাবলি",
      intro: "এই শর্তাবলি ওয়েবসাইট ও এর সেবা ব্যবহারের জন্য আপনার এবং GLOBENTRA-র পরিচালক {operator}-এর মধ্যকার চুক্তি। অ্যাকাউন্ট খুলে বা কোনো সেবার জন্য পরিশোধ করে আপনি এগুলো মেনে নিচ্ছেন।",
      sections: [
        {
          heading: "আপনার অ্যাকাউন্ট",
          list: [
            "আপনার আসল নাম ও আপনি ব্যবহার করেন এমন ইমেইল ঠিকানা দিন, এবং পাসওয়ার্ড নিজের কাছে রাখুন। আপনার অ্যাকাউন্টে যা ঘটে তার দায় আপনার।",
            "একটি অ্যাকাউন্ট একজন ব্যক্তির জন্য।",
            "যে অ্যাকাউন্ট এই শর্ত ভাঙে বা অন্যদের বা GLOBENTRA-কে ঝুঁকিতে ফেলে, আমরা তা স্থগিত করতে পারি।",
          ],
        },
        {
          heading: "সুযোগের তথ্য",
          paragraphs: ["আমরা স্কলারশিপ, বিশ্ববিদ্যালয় ও প্রোগ্রামের তথ্য অফিসিয়াল উৎস থেকে সংগ্রহ করি এবং প্রতিটি তথ্য শেষ কবে যাচাই করা হয়েছে তা দেখাই। বিশ্ববিদ্যালয় ও অর্থায়নকারীরা যেকোনো সময় নিয়ম ও শেষ তারিখ বদলাতে পারে, তাই আবেদনের আগে সবসময় অফিসিয়াল ওয়েবসাইটে বিস্তারিত নিশ্চিত করুন। তালিকায় উল্লেখ না থাকলে GLOBENTRA কোনো বিশ্ববিদ্যালয় বা অর্থায়নকারীর অংশ নয় এবং তাদের পক্ষে কথা বলে না। আমরা কোনো ভর্তি, স্কলারশিপ, ভিসা বা চাকরির নিশ্চয়তা দিতে পারি না।"],
        },
        {
          heading: "AI গাইড",
          paragraphs: ["AI গাইড GLOBENTRA-র তথ্যের ভিত্তিতে সাধারণ দিকনির্দেশনা দেয়। এটি ভুল বা অসম্পূর্ণ হতে পারে, এবং এটি আইনি, অভিবাসন বা আর্থিক পরামর্শ নয়। গুরুত্বপূর্ণ সিদ্ধান্ত অফিসিয়াল উৎস থেকে যাচাই করুন।"],
        },
        {
          heading: "ডকুমেন্ট সেবা",
          list: [
            "আপনার আপলোড করা ডকুমেন্টের অধিকার আপনারই থাকে। আপনি নিশ্চিত করছেন যে এগুলো শেয়ার করার অনুমতি আপনার আছে, এবং আমরা এগুলো শুধু আপনার চাওয়া সেবা দিতেই ব্যবহার করি।",
            "আপনার আবেদনের সবকিছু সত্য হতে হবে। আমরা আপনার গল্প আরও ভালোভাবে তুলে ধরি; কোনো অর্জন, গ্রেড বা অভিজ্ঞতা বানিয়ে লিখি না, এবং এমন অনুরোধ আমরা ফিরিয়ে দিতে পারি।",
            "চূড়ান্ত ডকুমেন্ট যাচাই করা এবং বিশ্ববিদ্যালয়, অর্থায়নকারী বা নিয়োগকর্তার কাছে যা জমা দেন, তার দায় আপনার।",
            "অনুরোধ জমা দেওয়ার পর, এবং পেইড সেবার ক্ষেত্রে পেমেন্ট নিশ্চিত হওয়ার পর, আমাদের টিম কাজ শুরু করে।",
          ],
        },
        {
          heading: "মূল্য ও পরিশোধ",
          paragraphs: ["মূল্য বাংলাদেশি টাকায় (BDT) মূল্য তালিকা পাতায় এবং অনুরোধ জমা দেওয়ার আগে দেখানো হয়; জরুরি অনুরোধে দেখানো অনুযায়ী বেশি খরচ হতে পারে। পেমেন্ট নিরাপদে SSLCommerz প্রক্রিয়া করে। টাকা ফেরত আমাদের রিফান্ড নীতি অনুযায়ী হয়।"],
        },
        {
          heading: "টেমপ্লেট ও ওয়েবসাইটের কনটেন্ট",
          paragraphs: ["নিজের আবেদনের জন্য আপনি GLOBENTRA-র টেমপ্লেট ডাউনলোড ও ব্যবহার করতে পারেন। অনুগ্রহ করে এগুলো পুনরায় বিক্রি করবেন না বা ওয়েবসাইটের কনটেন্ট নিজের বলে কপি করবেন না। ছবির কৃতজ্ঞতা \"ছবির কৃতজ্ঞতা\" পাতায় দেওয়া আছে।"],
        },
        {
          heading: "গ্রহণযোগ্য ব্যবহার",
          list: [
            "বেআইনি, ক্ষতিকর বা অনুমতি ছাড়া অন্যের কিছু আপলোড করবেন না।",
            "অন্যের অ্যাকাউন্ট বা ফাইলে ঢোকার, কিংবা ওয়েবসাইট ভাঙার, অতিরিক্ত চাপ দেওয়ার বা কপি করার চেষ্টা করবেন না।",
            "যোগাযোগ পাতা বা অন্য ফর্ম স্প্যামের জন্য ব্যবহার করবেন না।",
          ],
        },
        {
          heading: "আমাদের দায়",
          paragraphs: ["আমরা যত্নের সাথে GLOBENTRA পরিচালনা করি, তবে এটি সবসময় চালু থাকবে বা ভুলমুক্ত থাকবে এমন নিশ্চয়তা দিতে পারি না। আইন যতটা অনুমতি দেয়, কোনো পেইড সেবার জন্য আমাদের মোট দায় আপনার পরিশোধিত অর্থের মধ্যে সীমিত। এই শর্তাবলির কিছুই বাংলাদেশের আইনে আপনার প্রাপ্য অধিকার কেড়ে নেয় না।"],
        },
        {
          heading: "পরিবর্তন, আইন ও যোগাযোগ",
          paragraphs: ["আমরা এই শর্তাবলি হালনাগাদ করতে পারি; উপরের তারিখ সর্বশেষ সংস্করণ দেখায়, এবং গুরুত্বপূর্ণ পরিবর্তন হলে সাইন-ইন করা ব্যবহারকারীদের জানাব। এই শর্তাবলি বাংলাদেশের আইন দ্বারা পরিচালিত। যোগাযোগ: {operator}, {address}। ইমেইল {email}, ফোন {phone}।"],
        },
      ],
    },
  },

  refund: {
    en: {
      title: "Refund Policy",
      intro: "This policy covers everything you pay for on GLOBENTRA: the document services (Document Check, Correction & Editing, and Make One (Drafting)) and the team's help on a service case after you accept its estimate. Templates, the AI guide and the rest of GLOBENTRA are free. Before every payment you are asked to read and accept this policy.",
      sections: [
        {
          heading: "Before our team starts: full refund",
          paragraphs: ["If you change your mind after paying, you get a full refund (including any urgent surcharge) as long as our team has not started on your request. On the Document Studio page, a request that has not been started shows \"Pending\". For a service case, the work starts when our team sends you its first message after your payment. The payment page also tells you whether a full refund still applies."],
        },
        {
          heading: "After our team starts: no refund",
          paragraphs: ["Once your request is \"In review\", or the document or feedback has been delivered, the service has been carried out and the payment cannot be refunded. If you think something is wrong with the work, contact us and we will look at it with you."],
        },
        {
          heading: "If we cannot deliver: full refund",
          paragraphs: ["If we cannot complete a service you paid for, for any reason on our side, you get a full refund."],
        },
        {
          heading: "Payment problems",
          paragraphs: ["If you were charged twice, or money was taken but your order does not show as paid, contact us with the details. We check every case with SSLCommerz and refund any amount taken by mistake in full."],
        },
        {
          heading: "How to ask for a refund",
          paragraphs: ["Open the payment under Payments & receipts and press \"Request a refund\", with a short reason. You can also write to {email} or use the Contact page. Our team replies within 2 working days: the request is approved or declined (with the reason), and you get an email either way. If it is declined, you can explain again."],
        },
        {
          heading: "How you receive it",
          paragraphs: ["Approved refunds are sent back through SSLCommerz to the card, mobile wallet or bank account you paid with. After we send it, your bank or wallet usually shows it within 7–10 working days. The payment page shows each step (requested, approved, sent), and once it is sent you get an email with the refund reference."],
        },
        {
          heading: "Contact",
          paragraphs: ["{operator}, {address}. Email {email}, phone {phone}."],
        },
      ],
    },
    bn: {
      title: "রিফান্ড নীতি",
      intro: "GLOBENTRA-তে আপনি যা কিছুর জন্য টাকা দেন, এই নীতি সবকিছুর জন্য: ডকুমেন্ট সেবাগুলো (ডকুমেন্ট চেক, সংশোধন ও সম্পাদনা, এবং নতুন করে তৈরি (ড্রাফটিং)) এবং আনুমানিক খরচ গ্রহণের পর কোনো সেবা-কেসে টিমের সহায়তা। টেমপ্লেট, AI গাইড ও GLOBENTRA-র বাকি সব বিনামূল্যে। প্রতিটি পেমেন্টের আগে এই নীতি পড়ে সম্মতি দিতে বলা হয়।",
      sections: [
        {
          heading: "টিম কাজ শুরুর আগে: পুরো টাকা ফেরত",
          paragraphs: ["পরিশোধের পর মত বদলালে, আমাদের টিম আপনার অনুরোধে কাজ শুরু না করা পর্যন্ত আপনি পুরো টাকা (জরুরি চার্জসহ) ফেরত পাবেন। ডকুমেন্ট স্টুডিও পাতায় কাজ শুরু না হওয়া অনুরোধে \"অপেক্ষমাণ\" লেখা থাকে। সেবা-কেসের ক্ষেত্রে, পেমেন্টের পর আমাদের টিম আপনাকে প্রথম বার্তা পাঠালে কাজ শুরু হয়েছে ধরা হয়। পুরো টাকা ফেরত এখনো প্রযোজ্য কি না, পেমেন্ট পাতাতেও তা দেখানো হয়।"],
        },
        {
          heading: "টিম কাজ শুরুর পর: টাকা ফেরত নেই",
          paragraphs: ["অনুরোধটি \"রিভিউ চলছে\" অবস্থায় গেলে, অথবা ডকুমেন্ট বা পরামর্শ দেওয়া হয়ে গেলে, সেবাটি সম্পন্ন হয়েছে বলে ধরা হয় এবং টাকা ফেরত দেওয়া যায় না। কাজে কোনো সমস্যা মনে হলে আমাদের সাথে যোগাযোগ করুন, আমরা আপনার সাথে বিষয়টি দেখব।"],
        },
        {
          heading: "আমরা সেবা দিতে না পারলে: পুরো টাকা ফেরত",
          paragraphs: ["আমাদের দিকের যেকোনো কারণে আপনার পরিশোধ করা সেবা সম্পন্ন করতে না পারলে, আপনি পুরো টাকা ফেরত পাবেন।"],
        },
        {
          heading: "পেমেন্টের সমস্যা",
          paragraphs: ["দুবার টাকা কাটা হলে, অথবা টাকা কাটা হয়েছে কিন্তু পেমেন্টটি পরিশোধিত দেখাচ্ছে না, বিস্তারিতসহ আমাদের জানান। আমরা প্রতিটি ঘটনা SSLCommerz-এর সাথে যাচাই করি এবং ভুল করে কাটা সব টাকা পুরোপুরি ফেরত দিই।"],
        },
        {
          heading: "কীভাবে টাকা ফেরত চাইবেন",
          paragraphs: ["পেমেন্ট ও রসিদ পাতায় পেমেন্টটি খুলে \"রিফান্ডের অনুরোধ করুন\" চাপুন এবং সংক্ষেপে কারণ লিখুন। চাইলে {email} ঠিকানায় লিখতে বা যোগাযোগ পাতা ব্যবহার করতেও পারেন। আমাদের টিম ২ কর্মদিবসের মধ্যে উত্তর দেয়: অনুরোধটি অনুমোদিত বা (কারণসহ) প্রত্যাখ্যাত হয়, এবং দুই ক্ষেত্রেই আপনি ইমেইল পাবেন। প্রত্যাখ্যাত হলে আবার ব্যাখ্যা করে চাইতে পারেন।"],
        },
        {
          heading: "কীভাবে টাকা পাবেন",
          paragraphs: ["অনুমোদিত রিফান্ড SSLCommerz-এর মাধ্যমে যে কার্ড, মোবাইল ওয়ালেট বা ব্যাংক অ্যাকাউন্ট থেকে পরিশোধ করেছিলেন সেখানেই ফেরত যায়। আমরা পাঠানোর পর সাধারণত ৭–১০ কর্মদিবসের মধ্যে আপনার ব্যাংক বা ওয়ালেটে তা দেখা যায়। পেমেন্ট পাতায় প্রতিটি ধাপ (অনুরোধ, অনুমোদন, পাঠানো) দেখা যায়, আর টাকা পাঠানো হলে রিফান্ড রেফারেন্সসহ একটি ইমেইল পাবেন।"],
        },
        {
          heading: "যোগাযোগ",
          paragraphs: ["{operator}, {address}। ইমেইল {email}, ফোন {phone}।"],
        },
      ],
    },
  },
};

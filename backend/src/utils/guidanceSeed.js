import Guidance from "../models/guidance.js";

// The starter FAQs for the public "FAQs & guidance" page, in English and Bangla.
// Every answer matches how the site really works (reply target, Refund Policy, upload limits,
// SSLCommerz). After seeding, admins edit them in Admin -> FAQs & guidance.
export const STARTER_FAQS = [
  // ---- Getting started ----
  {
    category: "Getting started",
    title: "What does GLOBENTRA help with?",
    body: "GLOBENTRA helps people in Bangladesh with six journeys abroad: studying, medical treatment, travel and tourism, overseas jobs, academic careers, and relocation with family.\nYou tell us what you need, and our team guides you step by step in English or Bangla.",
    bn: {
      category: "শুরু করা",
      title: "GLOBENTRA কী কী কাজে সাহায্য করে?",
      body: "GLOBENTRA বাংলাদেশের মানুষকে বিদেশ যাত্রার ছয়টি কাজে সাহায্য করে: পড়াশোনা, চিকিৎসা, ভ্রমণ, বিদেশে চাকরি, একাডেমিক ক্যারিয়ার এবং পরিবারসহ বিদেশে স্থায়ী হওয়া।\nআপনি কী দরকার তা জানান, আমাদের দল বাংলা বা ইংরেজিতে ধাপে ধাপে আপনাকে পথ দেখাবে।",
    },
  },
  {
    category: "Getting started",
    title: "Does it cost anything to ask a question?",
    body: "No. Sending an enquiry and getting our first advice are free, and you never have to buy anything.\nIf you later want paid help, such as a package or a translation, we show the price first and you decide.",
    bn: {
      category: "শুরু করা",
      title: "প্রশ্ন করতে কি কোনো টাকা লাগে?",
      body: "না। প্রশ্ন পাঠানো এবং আমাদের প্রথম পরামর্শ সম্পূর্ণ বিনামূল্যে, কিছু কেনার কোনো বাধ্যবাধকতা নেই।\nপরে যদি টাকার বিনিময়ে কোনো সেবা নিতে চান, যেমন কোনো প্যাকেজ বা অনুবাদ, তাহলে আগে দাম দেখানো হবে, তারপর আপনি সিদ্ধান্ত নেবেন।",
    },
  },
  {
    category: "Getting started",
    title: "Do I need an account to send an enquiry?",
    body: "No. You can send a free enquiry without an account and you will get a reference number straight away.\nTo share documents, follow your request on the dashboard, pay or book a video call, create a free account. Files are only accepted from signed-in users so that your private papers always belong to your account.",
    bn: {
      category: "শুরু করা",
      title: "প্রশ্ন পাঠাতে কি অ্যাকাউন্ট লাগবে?",
      body: "না। অ্যাকাউন্ট ছাড়াই বিনামূল্যে প্রশ্ন পাঠাতে পারবেন, সঙ্গে সঙ্গে একটি রেফারেন্স নম্বর পাবেন।\nকাগজপত্র পাঠাতে, ড্যাশবোর্ডে আপনার অনুরোধ দেখতে, টাকা দিতে বা ভিডিও কল বুক করতে একটি ফ্রি অ্যাকাউন্ট খুলুন। শুধু সাইন-ইন করা ব্যবহারকারীরাই ফাইল পাঠাতে পারেন, যাতে আপনার ব্যক্তিগত কাগজপত্র সবসময় আপনার অ্যাকাউন্টেই থাকে।",
    },
  },

  // ---- Your request ----
  {
    category: "Your request",
    title: "How soon will the team reply?",
    body: "Within 2 working days (Sunday to Thursday, not counting public holidays), by email, phone or WhatsApp, whichever you chose.\nIf you chose email, please also check your spam folder.",
    bn: {
      category: "আপনার অনুরোধ",
      title: "দল কত দিনের মধ্যে উত্তর দেয়?",
      body: "২ কর্মদিবসের মধ্যে (রবিবার থেকে বৃহস্পতিবার, সরকারি ছুটি বাদে), আপনার বেছে নেওয়া মাধ্যমে: ইমেইল, ফোন বা হোয়াটসঅ্যাপ।\nইমেইল বেছে নিলে স্প্যাম ফোল্ডারও একবার দেখে নেবেন।",
    },
  },
  {
    category: "Your request",
    title: "How can I follow the progress of my request?",
    body: "Sign in and open My enquiries. Each request shows its stages, the messages from the team, your files and any estimate or payment.\nYou also get a notification under the bell, and an email, whenever something important changes.",
    bn: {
      category: "আপনার অনুরোধ",
      title: "আমার অনুরোধ কতদূর এগোল, কীভাবে দেখব?",
      body: "সাইন ইন করে \"আমার অনুরোধ\" পাতাটি খুলুন। প্রতিটি অনুরোধে তার ধাপ, দলের বার্তা, আপনার ফাইল এবং খরচের হিসাব বা পেমেন্ট দেখা যায়।\nগুরুত্বপূর্ণ কিছু বদলালে ঘণ্টা চিহ্নে নোটিফিকেশন আসে, সঙ্গে একটি ইমেইলও পাবেন।",
    },
  },
  {
    category: "Your request",
    title: "Can GLOBENTRA guarantee my visa, admission, job or treatment?",
    body: "No. Visas are decided by embassies, admissions by universities, jobs by employers and treatment plans by doctors.\nWe help you prepare complete, correct documents and understand each step, but we never promise a guaranteed result. Always check the final rules on the official website.",
    bn: {
      category: "আপনার অনুরোধ",
      title: "GLOBENTRA কি ভিসা, ভর্তি, চাকরি বা চিকিৎসার নিশ্চয়তা দেয়?",
      body: "না। ভিসার সিদ্ধান্ত দেয় দূতাবাস, ভর্তির সিদ্ধান্ত বিশ্ববিদ্যালয়, চাকরির সিদ্ধান্ত নিয়োগকর্তা আর চিকিৎসার পরিকল্পনা করেন চিকিৎসক।\nআমরা সম্পূর্ণ ও সঠিক কাগজপত্র তৈরি করতে এবং প্রতিটি ধাপ বুঝতে সাহায্য করি, কিন্তু কখনো নিশ্চিত ফলাফলের প্রতিশ্রুতি দিই না। চূড়ান্ত নিয়ম সবসময় অফিসিয়াল ওয়েবসাইটে মিলিয়ে নিন।",
    },
  },

  // ---- Payments and refunds ----
  {
    category: "Payments and refunds",
    title: "How do I pay, and is it safe?",
    body: "Payments go through SSLCommerz, a Bangladesh payment gateway. You pay on SSLCommerz's own secure page with a card, bKash, Nagad, Rocket or internet banking.\nGLOBENTRA never asks for or stores your card number, PIN or OTP. The order is marked paid only after our server has confirmed the payment with SSLCommerz, and a receipt is emailed to you.",
    bn: {
      category: "পেমেন্ট ও রিফান্ড",
      title: "কীভাবে টাকা দেব, আর এটা কি নিরাপদ?",
      body: "পেমেন্ট হয় বাংলাদেশের পেমেন্ট গেটওয়ে SSLCommerz-এর মাধ্যমে। আপনি SSLCommerz-এর নিজস্ব নিরাপদ পাতায় কার্ড, বিকাশ, নগদ, রকেট বা ইন্টারনেট ব্যাংকিং দিয়ে টাকা দেন।\nGLOBENTRA কখনো আপনার কার্ড নম্বর, পিন বা ওটিপি চায় না, সংরক্ষণও করে না। আমাদের সার্ভার SSLCommerz-এর সঙ্গে মিলিয়ে নিশ্চিত হওয়ার পরই অর্ডারটি \"পরিশোধিত\" হয়, আর রসিদ আপনার ইমেইলে চলে যায়।",
    },
  },
  {
    category: "Payments and refunds",
    title: "Can I get a refund?",
    body: "Yes, according to our Refund Policy. You get a full refund if you change your mind before our team starts on the work, if we cannot deliver, or if you were charged by mistake. Once the work has started or been delivered, the payment is normally not refunded.\nAsk for a refund on the payment's page under Payments & receipts. The team replies within 2 working days, and approved refunds go back to the card, wallet or bank you paid with, usually within 7 to 10 working days.",
    bn: {
      category: "পেমেন্ট ও রিফান্ড",
      title: "টাকা কি ফেরত পাওয়া যায়?",
      body: "হ্যাঁ, আমাদের রিফান্ড নীতি অনুযায়ী। দল কাজ শুরু করার আগে মত বদলালে, আমরা কাজটি দিতে না পারলে, অথবা ভুল করে টাকা কাটা হলে পুরো টাকা ফেরত পাবেন। কাজ শুরু হয়ে গেলে বা কাজ বুঝিয়ে দেওয়ার পর সাধারণত টাকা ফেরত দেওয়া হয় না।\n\"পেমেন্ট ও রসিদ\" পাতায় সংশ্লিষ্ট পেমেন্ট খুলে রিফান্ডের অনুরোধ করুন। দল ২ কর্মদিবসের মধ্যে উত্তর দেয়, আর অনুমোদিত টাকা সাধারণত ৭ থেকে ১০ কর্মদিবসের মধ্যে আপনার কার্ড, ওয়ালেট বা ব্যাংকে ফেরত যায়।",
    },
  },
  {
    category: "Payments and refunds",
    title: "If I cancel a paid request, is my money returned automatically?",
    body: "No. Cancelling stops the work but does not return the money by itself. After cancelling, open Payments & receipts and press Request a refund on that payment. The Refund Policy decides how much comes back.",
    bn: {
      category: "পেমেন্ট ও রিফান্ড",
      title: "টাকা দেওয়া অনুরোধ বাতিল করলে কি টাকা আপনাআপনি ফেরত আসে?",
      body: "না। বাতিল করলে কাজ বন্ধ হয়, কিন্তু টাকা আপনাআপনি ফেরত আসে না। বাতিলের পর \"পেমেন্ট ও রসিদ\" পাতায় গিয়ে সেই পেমেন্টে \"রিফান্ডের অনুরোধ\" চাপুন। কত টাকা ফেরত আসবে তা রিফান্ড নীতি অনুযায়ী ঠিক হয়।",
    },
  },

  // ---- Documents and privacy ----
  {
    category: "Documents and privacy",
    title: "Which files can I upload, and how large can they be?",
    body: "You can upload PDF, JPG, PNG or WebP files of up to 5 MB each with a request or a message.\nOnly you, the team members who handle that service and the administrators can open your files. They are never shown publicly.",
    bn: {
      category: "কাগজপত্র ও গোপনীয়তা",
      title: "কোন ধরনের ফাইল পাঠানো যায়, আর কত বড়?",
      body: "অনুরোধ বা বার্তার সঙ্গে PDF, JPG, PNG বা WebP ফাইল পাঠাতে পারবেন, প্রতিটি সর্বোচ্চ ৫ MB।\nআপনার ফাইল শুধু আপনি, ওই সেবার দায়িত্বে থাকা দলের সদস্যরা এবং অ্যাডমিনরা খুলতে পারেন। কখনো প্রকাশ্যে দেখানো হয় না।",
    },
  },
  {
    category: "Documents and privacy",
    title: "How is my personal information protected?",
    body: "We collect only what is needed for your request. Passwords are never stored as plain text (they are hashed), pages are protected by sign-in and permission checks on the server, and the team's private notes are kept apart from your messages.\nEvery message a staff member writes is checked by an administrator before you see it. In Profile & settings you can download a copy of your data or delete your account.",
    bn: {
      category: "কাগজপত্র ও গোপনীয়তা",
      title: "আমার ব্যক্তিগত তথ্য কীভাবে সুরক্ষিত থাকে?",
      body: "আমরা শুধু আপনার অনুরোধের জন্য প্রয়োজনীয় তথ্যই নিই। পাসওয়ার্ড কখনো সরাসরি রাখা হয় না (হ্যাশ করে রাখা হয়), সার্ভারে সাইন-ইন ও অনুমতি যাচাই করে পাতাগুলো সুরক্ষিত রাখা হয়, আর দলের ব্যক্তিগত নোট আপনার বার্তা থেকে আলাদা থাকে।\nদলের সদস্যের লেখা প্রতিটি বার্তা আপনার কাছে পৌঁছানোর আগে একজন অ্যাডমিন যাচাই করেন। \"প্রোফাইল ও সেটিংস\" থেকে আপনার তথ্যের কপি ডাউনলোড করতে বা অ্যাকাউন্ট মুছে ফেলতে পারবেন।",
    },
  },

  // ---- Free tools ----
  {
    category: "Free tools",
    title: "Which free tools can I use?",
    body: "Signed-in users can book a free video call with an advisor for any of the six services, ask the AI Guide general questions, practise visa interviews and download a report of their answers, save study opportunities and track applications, and ask and answer questions in the community.\nThe AI Guide gives general information only, not legal or medical advice.",
    bn: {
      category: "ফ্রি টুলস",
      title: "কোন কোন ফ্রি টুল ব্যবহার করা যায়?",
      body: "সাইন-ইন করা ব্যবহারকারীরা ছয়টি সেবার যেকোনোটির জন্য পরামর্শকের সঙ্গে ফ্রি ভিডিও কল বুক করতে, AI গাইডকে সাধারণ প্রশ্ন করতে, ভিসা ইন্টারভিউ অনুশীলন করে উত্তরের রিপোর্ট ডাউনলোড করতে, পড়াশোনার সুযোগ সেভ করে আবেদন ট্র্যাক করতে, এবং কমিউনিটিতে প্রশ্ন ও উত্তর দিতে পারেন।\nAI গাইড শুধু সাধারণ তথ্য দেয়, আইনি বা চিকিৎসা পরামর্শ নয়।",
    },
  },
];

// Adds the starter FAQs that are not there yet (matched by the English question).
// An existing entry is never changed, so running this again keeps every admin edit.
// -> { added, existing }
export async function addStarterFaqs() {
  let added = 0;
  for (const [index, faq] of STARTER_FAQS.entries()) {
    const result = await Guidance.updateOne(
      { title: faq.title },
      { $setOnInsert: { ...faq, kind: "faq", order: (index + 1) * 10, isPublished: true } },
      { upsert: true }
    );
    added += result.upsertedCount;
  }
  return { added, existing: STARTER_FAQS.length - added };
}

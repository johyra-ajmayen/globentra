// Bangla versions of the messages the SERVER sends back to students (errors and short
// confirmations), matched by their exact English text (Module 25). lib/api.js uses this when the
// page is in Bangla. A message not listed here is shown as the server wrote it.

export const SERVER_MESSAGES_BN = {
  // the site's own connection messages (lib/api.js)
  "We can't reach the GLOBENTRA server right now. Check your internet connection and try again.": "এই মুহূর্তে GLOBENTRA সার্ভারে পৌঁছানো যাচ্ছে না। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।",
  "Please log in again.": "অনুগ্রহ করে আবার লগ ইন করুন।",
  "You don't have permission to do that.": "এটি করার অনুমতি আপনার নেই।",
  "We couldn't find what you were looking for.": "আপনি যা খুঁজছেন তা পাওয়া যায়নি।",
  "That is too large to send.": "এটি পাঠানোর জন্য অনেক বড়।",
  "Too many attempts. Please wait a little and try again.": "অনেকবার চেষ্টা করা হয়েছে। একটু অপেক্ষা করে আবার চেষ্টা করুন।",
  "The server had a problem. Please try again in a moment.": "সার্ভারে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।",
  "Something went wrong. Please try again.": "কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।",

  // signing in and the account
  "Invalid email or password": "ইমেইল বা পাসওয়ার্ড ভুল",
  "This email is already registered": "এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে",
  "This account has been deactivated": "এই অ্যাকাউন্টটি বন্ধ করা হয়েছে",
  "Please enter a valid email": "একটি সঠিক ইমেইল ঠিকানা লিখুন",
  "Please enter your password": "আপনার পাসওয়ার্ড লিখুন",
  "Password is required": "পাসওয়ার্ড দিতে হবে",
  "Password must be at least 8 characters": "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে",
  "Password is too long (maximum 72 characters)": "পাসওয়ার্ড অনেক বড় (সর্বোচ্চ ৭২ অক্ষর)",
  "Full name must be at least 2 characters": "পূর্ণ নাম কমপক্ষে ২ অক্ষরের হতে হবে",
  "Full name is too long": "নামটি অনেক বড়",
  "Email is too long": "ইমেইল ঠিকানাটি অনেক বড়",
  "Current password is incorrect": "বর্তমান পাসওয়ার্ড ভুল",
  "Current password is required": "বর্তমান পাসওয়ার্ড দিতে হবে",
  "That password is not correct": "পাসওয়ার্ডটি সঠিক নয়",
  "New password must be at least 8 characters": "নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে",
  "New password must be different from the current one": "নতুন পাসওয়ার্ড বর্তমানটির থেকে আলাদা হতে হবে",
  "Please log in first": "আগে লগ ইন করুন",
  "Session expired. Please log in again.": "সেশনের মেয়াদ শেষ। আবার লগ ইন করুন।",
  "Your password was changed. Please log in again.": "আপনার পাসওয়ার্ড বদলানো হয়েছে। আবার লগ ইন করুন।",
  "Account not available": "অ্যাকাউন্টটি পাওয়া যাচ্ছে না",
  "Could not update your profile": "আপনার প্রোফাইল আপডেট করা যায়নি",
  "Could not change your password": "আপনার পাসওয়ার্ড বদলানো যায়নি",
  "This link is invalid": "এই লিংকটি সঠিক নয়",
  "This link is invalid or incomplete": "এই লিংকটি সঠিক নয় বা অসম্পূর্ণ",
  "This reset link is invalid or has expired. Please ask for a new one.": "এই রিসেট লিংকটি সঠিক নয় বা এর মেয়াদ শেষ। নতুন লিংক চান।",
  "This verification link is invalid or has expired. You can ask for a new one after signing in.": "এই যাচাইয়ের লিংকটি সঠিক নয় বা এর মেয়াদ শেষ। সাইন ইন করে নতুন লিংক চাইতে পারেন।",
  "Could not reset the password. Please try again.": "পাসওয়ার্ড রিসেট করা যায়নি। আবার চেষ্টা করুন।",
  "Could not verify your email. Please try again.": "আপনার ইমেইল যাচাই করা যায়নি। আবার চেষ্টা করুন।",
  "Could not send the verification email.": "যাচাইয়ের ইমেইল পাঠানো যায়নি।",
  "We couldn't send the email right now. Please try again later.": "এই মুহূর্তে ইমেইল পাঠানো যায়নি। পরে আবার চেষ্টা করুন।",
  "Your email is already verified.": "আপনার ইমেইল আগেই যাচাই করা হয়েছে।",
  "Could not delete your account. Please try again.": "আপনার অ্যাকাউন্ট মোছা যায়নি। আবার চেষ্টা করুন।",
  "Could not prepare your data. Please try again.": "আপনার তথ্য প্রস্তুত করা যায়নি। আবার চেষ্টা করুন।",
  "You are the only administrator. Make another account an admin before deleting yours.": "আপনিই একমাত্র অ্যাডমিন। নিজের অ্যাকাউন্ট মোছার আগে অন্য কাউকে অ্যাডমিন করুন।",
  "Could not save your preference": "আপনার পছন্দ সংরক্ষণ করা যায়নি",
  "Nothing to update": "আপডেট করার কিছু নেই",

  // limits
  "Too many login attempts. Please try again in 15 minutes.": "অনেকবার লগইনের চেষ্টা হয়েছে। ১৫ মিনিট পরে আবার চেষ্টা করুন।",
  "Too many attempts. Please try again in 15 minutes.": "অনেকবার চেষ্টা হয়েছে। ১৫ মিনিট পরে আবার চেষ্টা করুন।",
  "Too many attempts. Please try again in an hour.": "অনেকবার চেষ্টা হয়েছে। এক ঘণ্টা পরে আবার চেষ্টা করুন।",
  "Too many accounts created from this address. Please try again later.": "এই ঠিকানা থেকে অনেকগুলো অ্যাকাউন্ট খোলা হয়েছে। পরে আবার চেষ্টা করুন।",
  "Too many reset requests. Please try again in an hour.": "অনেকবার রিসেটের অনুরোধ করা হয়েছে। এক ঘণ্টা পরে আবার চেষ্টা করুন।",
  "Too many uploads. Please try again in an hour.": "অনেকবার আপলোড করা হয়েছে। এক ঘণ্টা পরে আবার চেষ্টা করুন।",
  "You've asked for several emails already. Please check your inbox (and spam folder) or try again in an hour.": "আপনি আগেই কয়েকটি ইমেইল চেয়েছেন। ইনবক্স (ও স্প্যাম ফোল্ডার) দেখুন, অথবা এক ঘণ্টা পরে আবার চেষ্টা করুন।",
  "You've downloaded your data several times. Please try again in an hour.": "আপনি কয়েকবার তথ্য ডাউনলোড করেছেন। এক ঘণ্টা পরে আবার চেষ্টা করুন।",
  "You're sending messages quickly. Please wait a few minutes and try again.": "আপনি খুব দ্রুত বার্তা পাঠাচ্ছেন। কয়েক মিনিট অপেক্ষা করে আবার চেষ্টা করুন।",
  "You've reached today's limit for the guide. Please come back tomorrow.": "আজকের জন্য গাইডের সীমা শেষ। আগামীকাল আবার আসুন।",

  // loading and saving
  "Could not load your dashboard": "আপনার ড্যাশবোর্ড লোড করা যায়নি",
  "Could not load your applications": "আপনার আবেদনগুলো লোড করা যায়নি",
  "Could not load the application": "আবেদনটি লোড করা যায়নি",
  "Could not load your saved opportunities": "আপনার সংরক্ষিত সুযোগগুলো লোড করা যায়নি",
  "Could not load your saved list": "আপনার সংরক্ষিত তালিকা লোড করা যায়নি",
  "Could not load your requests": "আপনার অনুরোধগুলো লোড করা যায়নি",
  "Could not load the request": "অনুরোধটি লোড করা যায়নি",
  "Could not load notifications": "নোটিফিকেশন লোড করা যায়নি",
  "Could not load your orders": "আপনার অর্ডারগুলো লোড করা যায়নি",
  "Could not load the order": "অর্ডারটি লোড করা যায়নি",
  "Could not load prices": "মূল্য তালিকা লোড করা যায়নি",
  "Could not load opportunities": "সুযোগগুলো লোড করা যায়নি",
  "Could not load the opportunity": "সুযোগটি লোড করা যায়নি",
  "Could not save this opportunity": "এই সুযোগটি সংরক্ষণ করা যায়নি",
  "Could not remove this opportunity": "এই সুযোগটি সরানো যায়নি",
  "Could not save the application": "আবেদনটি সংরক্ষণ করা যায়নি",
  "Could not update the application": "আবেদনটি আপডেট করা যায়নি",
  "Could not remove the application": "আবেদনটি সরানো যায়নি",
  "Could not update notifications": "নোটিফিকেশন আপডেট করা যায়নি",
  "Could not update the notification": "নোটিফিকেশন আপডেট করা যায়নি",
  "Could not submit your request": "আপনার অনুরোধ জমা দেওয়া যায়নি",
  "Could not send your reply": "আপনার উত্তর পাঠানো যায়নি",
  "Could not cancel the request": "অনুরোধ বাতিল করা যায়নি",
  "Could not download the file": "ফাইল ডাউনলোড করা যায়নি",
  "Could not process the payment": "পেমেন্ট সম্পন্ন করা যায়নি",

  // not found
  "Not found": "পাওয়া যায়নি",
  "Opportunity not found": "সুযোগটি পাওয়া যায়নি",
  "Application not found": "আবেদনটি পাওয়া যায়নি",
  "Request not found": "অনুরোধটি পাওয়া যায়নি",
  "Notification not found": "নোটিফিকেশনটি পাওয়া যায়নি",
  "Saved search not found": "সংরক্ষিত সার্চটি পাওয়া যায়নি",
  "Order not found": "অর্ডারটি পাওয়া যায়নি",
  "File not found": "ফাইলটি পাওয়া যায়নি",

  // applications
  "You are already tracking this application": "আপনি এই আবেদনটি আগেই ট্র্যাক করছেন",
  "Choose an opportunity or enter a title": "একটি সুযোগ বেছে নিন, অথবা শিরোনাম লিখুন",
  "Choose a valid status": "সঠিক অবস্থা বেছে নিন",
  "Title is required": "শিরোনাম দিতে হবে",
  "Title is too long": "শিরোনামটি অনেক বড়",
  "Title must be at least 2 characters": "শিরোনাম কমপক্ষে ২ অক্ষরের হতে হবে",
  "Title must be at least 3 characters": "শিরোনাম কমপক্ষে ৩ অক্ষরের হতে হবে",
  "Organization is too long": "প্রতিষ্ঠানের নামটি অনেক বড়",
  "Country is too long": "দেশের নামটি অনেক বড়",
  "Link is too long": "লিংকটি অনেক বড়",
  "Link must start with http:// or https://": "লিংক http:// বা https:// দিয়ে শুরু হতে হবে",
  "Notes are too long (max 3 000 characters)": "নোট অনেক বড় (সর্বোচ্চ ৩,০০০ অক্ষর)",
  "Notes are too long (max 2 000 characters)": "নোট অনেক বড় (সর্বোচ্চ ২,০০০ অক্ষর)",
  "A checklist item cannot be empty": "চেকলিস্টের কাজ খালি রাখা যাবে না",
  "Checklist item is too long": "চেকলিস্টের কাজটি অনেক বড়",
  "Please enter a valid date": "একটি সঠিক তারিখ দিন",
  "Invalid date format": "তারিখের ফরম্যাট সঠিক নয়",

  // document requests and uploads
  "Please select a valid service type": "সঠিক সেবা বেছে নিন",
  "Please select a valid document type": "সঠিক ডকুমেন্টের ধরন বেছে নিন",
  "Please select a valid purpose": "সঠিক উদ্দেশ্য বেছে নিন",
  "Please upload your document draft for a check or correction request.": "যাচাই বা সংশোধনের অনুরোধের জন্য আপনার ডকুমেন্টের ড্রাফট আপলোড করুন।",
  "Please upload your file again before submitting.": "জমা দেওয়ার আগে আপনার ফাইলটি আবার আপলোড করুন।",
  "Please upload your file again before sending.": "পাঠানোর আগে আপনার ফাইলটি আবার আপলোড করুন।",
  "Only pending requests can be cancelled. Contact support if you need help.": "শুধু অপেক্ষমাণ অনুরোধই বাতিল করা যায়। সাহায্যের দরকার হলে সাপোর্টে যোগাযোগ করুন।",
  "You can reply only when our team has asked for more information.": "আমাদের টিম আরও তথ্য চাইলেই কেবল উত্তর দেওয়া যায়।",
  "Please write a reply": "অনুগ্রহ করে একটি উত্তর লিখুন",
  "Reply is too long (max 2 000 characters)": "উত্তর অনেক বড় (সর্বোচ্চ ২,০০০ অক্ষর)",
  "This request has too many replies. Please submit a new request.": "এই অনুরোধে অনেকগুলো উত্তর হয়ে গেছে। নতুন একটি অনুরোধ করুন।",
  "Only PDF, DOC and DOCX files are allowed": "শুধু PDF, DOC আর DOCX ফাইল দেওয়া যাবে",
  "File is too large": "ফাইলটি অনেক বড়",
  "No file received": "কোনো ফাইল পাওয়া যায়নি",

  // saved searches
  "Choose at least one filter before saving a search": "সার্চ সংরক্ষণের আগে অন্তত একটি ফিল্টার বেছে নিন",
  "Please give the search a name": "সার্চের একটি নাম দিন",
  "That filter is too long": "ফিল্টারটি অনেক বড়",
  "Invalid opportunity type": "সুযোগের ধরন সঠিক নয়",
  "Invalid degree level": "ডিগ্রির স্তর সঠিক নয়",
  "Invalid funding type": "ফান্ডিংয়ের ধরন সঠিক নয়",
  "Invalid IELTS score": "আইইএলটিএস স্কোর সঠিক নয়",
  "IELTS must be in steps of 0.5": "আইইএলটিএস ০.৫ ধাপে দিতে হবে",

  // AI guide
  "Please type a question": "একটি প্রশ্ন লিখুন",
  "Your message is too long (max 2 000 characters)": "আপনার বার্তা অনেক বড় (সর্বোচ্চ ২,০০০ অক্ষর)",
  "This conversation is too long. Please start a new one.": "কথোপকথনটি অনেক বড় হয়ে গেছে। নতুন একটি শুরু করুন।",
  "The guide could not answer right now. Please try again.": "গাইড এই মুহূর্তে উত্তর দিতে পারছে না। আবার চেষ্টা করুন।",

  // payments
  "The payment was declined. No money was taken.": "পেমেন্ট প্রত্যাখ্যাত হয়েছে। কোনো টাকা কাটা হয়নি।",
  "Online payment is not available yet.": "অনলাইন পেমেন্ট এখনও চালু হয়নি।",
  "This order was just updated. Please refresh the page.": "অর্ডারটি এইমাত্র হালনাগাদ হয়েছে। পাতাটি রিফ্রেশ করুন।",
  "This request no longer exists, so the order was cancelled.": "অনুরোধটি আর নেই, তাই অর্ডারটি বাতিল করা হয়েছে।",
  // Contact page (Module 31)
  "Thank you. Your message has reached our team, and we will reply by email.": "ধন্যবাদ। আপনার বার্তা আমাদের টিমের কাছে পৌঁছেছে, আমরা ইমেইলে উত্তর দেব।",
  "Please enter your name": "আপনার নাম লিখুন",
  "Name is too long": "নামটি অনেক বড়",
  "Please enter a subject": "একটি বিষয় লিখুন",
  "Subject is too long": "বিষয়টি অনেক বড়",
  "Please write a little more (at least 10 characters)": "আরেকটু বিস্তারিত লিখুন (কমপক্ষে ১০ অক্ষর)",
  "Message is too long (max 5,000 characters)": "বার্তাটি অনেক বড় (সর্বোচ্চ ৫,০০০ অক্ষর)",
  "Too many messages from this address. Please try again in an hour.": "এই ঠিকানা থেকে অনেক বার্তা পাঠানো হয়েছে। এক ঘণ্টা পর আবার চেষ্টা করুন।",
  "Your message could not be sent. Please try again in a moment.": "আপনার বার্তা পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।",
  // SSLCommerz (Module 28)
  "Please enter a valid phone number": "একটি সঠিক ফোন নম্বর লিখুন",
  "Please enter your address": "আপনার ঠিকানা লিখুন",
  "Address is too long (max 50 characters)": "ঠিকানাটি অনেক বড় (সর্বোচ্চ ৫০ অক্ষর)",
  "Please enter your city": "আপনার শহরের নাম লিখুন",
  "City is too long": "শহরের নামটি অনেক বড়",
  "Please enter your postcode": "আপনার পোস্টকোড লিখুন",
  "Postcode is too long": "পোস্টকোডটি অনেক বড়",
  "The payment page could not be opened. Please try again in a moment.": "পেমেন্টের পাতাটি খোলা যায়নি। একটু পরে আবার চেষ্টা করুন।",
  "Could not start the payment": "পেমেন্ট শুরু করা যায়নি",
  "Could not reach the payment service. Please try again in a moment.": "পেমেন্ট সেবার সাথে যোগাযোগ করা যায়নি। একটু পরে আবার চেষ্টা করুন।",
  "Online payments must be between 10 and 500,000 BDT.": "অনলাইন পেমেন্ট ১০ থেকে ৫,০০,০০০ টাকার মধ্যে হতে হবে।",
  "This request is already paid. To cancel it and get your money back, please contact us; our team will refund it.": "এই অনুরোধের টাকা আগেই পরিশোধ করা হয়েছে। বাতিল করে টাকা ফেরত পেতে আমাদের সাথে যোগাযোগ করুন; আমাদের টিম টাকা ফেরত দেবে।",
  // after an offer (task 14)
  "These checklists open once the application's status is Offer": "আবেদনের অবস্থা \"অফার পেয়েছেন\" হলে এই চেকলিস্টগুলো খুলবে",
  "This checklist item no longer exists. Please reload the page.": "এই চেকলিস্টের আইটেমটি আর নেই। পাতাটি আবার লোড করুন।",
  "Could not load the checklists": "চেকলিস্টগুলো লোড করা যায়নি",
  "Could not save the tick": "টিকটি সংরক্ষণ করা যায়নি",
};

// Messages that contain a changing part (a name, a number).
const PATTERNS_BN = [
  [/^You already saved this search as "(.+)"$/, (m) => `এই সার্চটি আগেই "${m[1]}" নামে সংরক্ষণ করেছেন`],
  [/^You can save up to (\d+) searches\. Delete one to save another\.$/, (m) => `সর্বোচ্চ ${new Intl.NumberFormat("bn-BD").format(m[1])}টি সার্চ সংরক্ষণ করা যায়। নতুনটির জন্য একটি মুছে ফেলুন।`],
];

// The message in Bangla when we know it; otherwise unchanged.
export function serverMessageInBangla(message) {
  if (!message) return message;
  if (SERVER_MESSAGES_BN[message]) return SERVER_MESSAGES_BN[message];
  for (const [pattern, make] of PATTERNS_BN) {
    const match = message.match(pattern);
    if (match) return make(match);
  }
  return message;
}

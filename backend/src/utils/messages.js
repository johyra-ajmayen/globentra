// Text the SERVER writes to people (notifications and emails), in English and Bangla (Module 25).
// Each person's language is saved on their account (User.language); a notification is written in
// the recipient's language when it is created. Usage:
//   const t = translator(user.language);   t("notify.inReview.title", { title })
// {name} parts are filled in. A missing Bangla text falls back to English.

export const LANGUAGES = ["en", "bn"];

const en = {
  // email wrapper (notify.js)
  "email.hi": "Hi {name},",
  "email.open": "Open GLOBENTRA: {link}",
  "email.optOut": "You can turn off these emails in Profile & settings.",
  "email.subject": "GLOBENTRA: {title}",

  // account emails
  "verify.subject": "Verify your GLOBENTRA email",
  "verify.body": "Please confirm that this is your email address by opening this link:\n{link}\n\nThe link works for 24 hours. If you did not create a GLOBENTRA account, you can ignore this email.",
  "reset.subject": "Reset your GLOBENTRA password",
  "reset.body": "Someone (hopefully you) asked to reset your GLOBENTRA password. Open this link to choose a new one:\n{link}\n\nThe link works for 1 hour and only once. If you did not ask for this, ignore this email: your password stays the same.",
  "emailChange.subject": "Confirm your new GLOBENTRA email",
  "emailChange.body": "You asked to use this address for your GLOBENTRA account. Open this link to confirm it:\n{link}\n\nThe link works for 24 hours and only once. Until you open it, your account keeps its current email. If you did not ask for this, ignore this email.",
  "emailChanged.subject": "Your GLOBENTRA email was changed",
  "emailChanged.body": "The email of your GLOBENTRA account was changed to {email}. From now on, sign in with that address.\n\nIf you did not do this, reply to this email or contact us at once, and change your password.",

  // document reviews (to the applicant)
  "review.needsInfo.title": "We need more information: {title}",
  "review.needsInfo.message": "Our team has a question about \"{title}\". Please read the feedback and reply in the Document Studio.",
  "review.inReview.title": "In review: {title}",
  "review.inReview.message": "Our team has started working on \"{title}\".",
  "review.completed.title": "Review completed: {title}",
  "review.completed.message": "Our team has finished \"{title}\".",
  "review.completed.fileReady": " Your document is ready to download.",
  "review.completed.readFeedback": " Read the feedback in the Document Studio.",
  "review.locked": " Complete the payment to download it.",
  "review.file.title": "Your document is ready: {title}",
  "review.file.newMessage": "A new file for \"{title}\" is ready in the Document Studio.",
  "review.file.correctedMessage": "A corrected file for \"{title}\" is ready in the Document Studio.",

  // document requests (to admins)
  "admin.newRequest.title": "New {service} request",
  "admin.contact.title": "New message from {name}",
  "admin.serviceInterest.title": "{name} asked for help: {service}",
  // confirmation to someone who asked for help with a service (serviceController.js)
  "service.request.subject": "GLOBENTRA: we received your request ({service})",
  "service.request.body": "Hello,\n\nThank you for asking GLOBENTRA for help with {service}. A member of our team will read your request and reply within 2 working days by {contact}.\n\nAsking is free. If you need paid help later, we will tell you the cost first and you decide.\n\nIf you did not send this request, you can ignore this email.",
  "service.contact.email": "email",
  "service.contact.phone": "phone call",
  "service.contact.whatsapp": "WhatsApp",
  "service.request.reference": "Your reference is {reference}. To follow your enquiry, read our replies and answer them, sign in to GLOBENTRA with this email address (or create a free account with it) and open \"My enquiries\": {link}",
  "enquiry.status.new": "Received",
  "enquiry.status.acknowledged": "Acknowledged",
  "enquiry.status.under-review": "Under review",
  "enquiry.status.waiting-customer": "Waiting for your reply",
  "enquiry.status.proposal": "Options ready",
  "enquiry.status.awaiting-decision": "Waiting for your decision",
  "enquiry.status.in-progress": "In progress",
  "enquiry.status.completed": "Completed",
  "enquiry.status.closed": "Closed",
  "enquiry.status.cancelled": "Cancelled",
  "enquiry.update.title": "Your enquiry {reference}: {status}",
  "enquiry.message.title": "New message about your enquiry {reference}",
  "enquiry.message.ask": "Our team has a question for you. Please open your enquiry and reply.",
  "enquiry.message.info": "Our team wrote to you. Open your enquiry to read it.",
  "enquiry.quote.title": "An estimate for your enquiry {reference}",
  "enquiry.quote.message": "{title}: {amount}. Open your enquiry to see what it includes, then accept or decline it.",
  "enquiry.email.message": "Our team wrote about your enquiry {reference}:\n\n{body}",
  "enquiry.email.open": "Read it and reply: sign in to GLOBENTRA with this email address (or create a free account with it) and open \"My enquiries\": {link}",
  "admin.enquiry.reply.title": "{name} replied on {reference}",
  "admin.enquiry.accepted.title": "{name} accepted the estimate on {reference}",
  "admin.enquiry.declined.title": "{name} declined the estimate on {reference}",
  "admin.enquiry.cancelled.title": "{name} cancelled enquiry {reference}",
  "admin.maint.title": "Daily check: {summary}",
  "admin.maint.archived": "{count} expired listing(s) archived",
  "admin.maint.broken": "{count} official link(s) newly broken",
  "admin.maint.message": "Open the opportunities list to review them.",
  "admin.newRequest.message": "{name}: \"{title}\"{awaiting}",
  "admin.newRequest.awaiting": " (awaiting payment)",
  "admin.reply.title": "Applicant replied: {title}",
  "admin.reply.message": "{name} answered your question{newDraft}. The request is back in the queue.",
  "admin.reply.newDraft": " and uploaded a new draft",

  // payments
  "payment.received.title": "Payment received: {amount}",
  "payment.received.message": "We received {amount} for \"{item}\". Reference {ref}. Our team will start on your request.",
  "payment.refund.title": "Refund: {amount}",
  "payment.refund.message": "Your payment of {amount} for \"{item}\" was refunded.{reason}",
  "payment.refund.reason": " Reason: {reason}.",

  // deadline reminders
  "deadline.week": "in about a week",
  "deadline.twoWeeks": "in about two weeks",
  "deadline.threeDays": "in about 3 days",
  "deadline.twoDays": "in 2 days",
  "deadline.tomorrow": "tomorrow",
  "deadline.today": "today, in a few hours",
  "deadline.title": "Deadline {when}: {title}",
  "deadline.message": "The deadline for \"{title}\" is {date}.",
  "deadline.missingOne": " 1 item on your checklist is not ready yet.",
  "deadline.missingMany": " {count} items on your checklist are not ready yet.",
  "deadline.confirm": " Always confirm the deadline on the official page.",

  // saved-search alerts
  "match.title": "New match: {title}",
  "match.message": "\"{title}\"{country} matches your saved search \"{search}\".",
  "match.deadline": " Deadline: {date}.",

  // community (task 15)
  "community.kind.question": "question",
  "community.kind.story": "success story",
  "community.kind.answer": "answer",
  "community.published.title": "Published: {title}",
  "community.published.message": "Our team approved your {kind}. Thank you for helping other students!",
  "community.rejected.title": "Not published: {title}",
  "community.rejected.message": "Our team did not publish your {kind}.",
  "community.reason": " Reason: {reason}",
  "community.answered.title": "New answer: {title}",
  "community.answered.message": "Someone answered your question \"{title}\".",

  // consultations (Phase 5)
  "consult.topic.choosing": "choosing a country or university",
  "consult.topic.funding": "scholarships and funding",
  "consult.topic.documents": "documents (SOP, CV, letters)",
  "consult.topic.visa": "the visa",
  "consult.topic.other": "something else",
  "consult.booked.title": "Consultation booked: {date}",
  "consult.booked.message": "Your free video consultation is booked for {date} ({minutes} minutes). Your advisor will add the video-call link before it starts.",
  "consult.link.title": "Video link ready for your consultation",
  "consult.link.message": "Your consultation on {date} takes place here: {link}",
  "consult.cancelled.title": "Consultation cancelled: {date}",
  "consult.cancelled.message": "Sorry, your advisor had to cancel your consultation on {date}.",
  "consult.reason": " Reason: {reason}",
  "consult.rebook": " You can book another time on GLOBENTRA.",
  "consult.reminder.title": "Reminder: consultation on {date}",
  "consult.reminder.message": "Your free video consultation is on {date}.",
  "consult.reminder.join": " Join here: {link}",
  "consult.reminder.noLink": " Your advisor will send the video-call link before it starts.",
  "admin.consult.booked.title": "New consultation booked: {date}",
  "admin.consult.booked.message": "{name} wants to talk about {topic}. Add the video-call link.",
  "admin.consult.cancelled.title": "Consultation cancelled by the student: {date}",
  "admin.consult.cancelled.message": "{name} cancelled. The time is open for booking again.",
  "admin.community.title": "New community {kind} to review",
  "admin.community.message": "{name} wrote \"{title}\".",

  // support tickets (Phase 5)
  "support.reply.title": "Reply to your support ticket #{number}",
  "support.reply.message": "Our team replied about \"{subject}\". Open the ticket to read it and answer.",
  "support.closed.title": "Support ticket #{number} closed",
  "support.closed.message": "\"{subject}\" is closed. If you still need help, reply within {days} days to reopen it.",
  "admin.support.new.title": "New support ticket #{number}: {subject}",
  "admin.support.new.message": "{name} · {category}",
  "admin.support.reply.title": "Student replied on ticket #{number}",
  "admin.support.reply.message": "{name}: \"{subject}\"",
  "support.category.account": "Account and sign-in", "support.category.payment": "Payments and orders",
  "support.category.documents": "Document Studio", "support.category.consultation": "Consultations",
  "support.category.technical": "Something isn't working", "support.category.other": "Something else",

  // service names (used in admin notifications)
  "service.check": "Document Check",
  "service.correction": "Correction & Editing",
  "service.make": "Make One (Drafting)",

  // saved-search names (searchAlerts.js)
  "search.all": "All opportunities",
  "search.ielts": "IELTS {score} or less",
  "search.noCategory": "No category",
  "degree.bachelor": "Bachelor's", "degree.master": "Master's", "degree.phd": "PhD", "degree.other": "Other degree",
  "funding.fully-funded": "Fully funded", "funding.partially-funded": "Partly funded",
  "funding.self-funded": "Self-funded", "funding.not-applicable": "Funding not applicable",
};

const bn = {
  "email.hi": "প্রিয় {name},",
  "email.open": "GLOBENTRA খুলুন: {link}",
  "email.optOut": "Profile & settings থেকে এই ইমেইলগুলো বন্ধ করতে পারেন।",
  "email.subject": "GLOBENTRA: {title}",

  "verify.subject": "আপনার GLOBENTRA ইমেইল যাচাই করুন",
  "verify.body": "এই ইমেইল ঠিকানাটি যে আপনার, তা নিশ্চিত করতে এই লিংকটি খুলুন:\n{link}\n\nলিংকটি ২৪ ঘণ্টা কাজ করবে। আপনি GLOBENTRA-তে অ্যাকাউন্ট না খুলে থাকলে এই ইমেইলটি উপেক্ষা করুন।",
  "reset.subject": "আপনার GLOBENTRA পাসওয়ার্ড রিসেট করুন",
  "reset.body": "কেউ (সম্ভবত আপনি) আপনার GLOBENTRA পাসওয়ার্ড রিসেট করতে চেয়েছেন। নতুন পাসওয়ার্ড দিতে এই লিংকটি খুলুন:\n{link}\n\nলিংকটি ১ ঘণ্টা আর মাত্র একবার কাজ করবে। আপনি এটি না চেয়ে থাকলে ইমেইলটি উপেক্ষা করুন: আপনার পাসওয়ার্ড আগের মতোই থাকবে।",
  "emailChange.subject": "আপনার নতুন GLOBENTRA ইমেইল নিশ্চিত করুন",
  "emailChange.body": "আপনি আপনার GLOBENTRA অ্যাকাউন্টে এই ঠিকানাটি ব্যবহার করতে চেয়েছেন। নিশ্চিত করতে এই লিংকটি খুলুন:\n{link}\n\nলিংকটি ২৪ ঘণ্টা আর মাত্র একবার কাজ করবে। লিংকটি না খোলা পর্যন্ত আপনার অ্যাকাউন্টে আগের ইমেইলই থাকবে। আপনি এটি না চেয়ে থাকলে ইমেইলটি উপেক্ষা করুন।",
  "emailChanged.subject": "আপনার GLOBENTRA ইমেইল বদলানো হয়েছে",
  "emailChanged.body": "আপনার GLOBENTRA অ্যাকাউন্টের ইমেইল বদলে {email} করা হয়েছে। এখন থেকে ওই ঠিকানা দিয়ে সাইন ইন করুন।\n\nআপনি এটি না করে থাকলে এখনই এই ইমেইলের উত্তর দিন বা আমাদের সাথে যোগাযোগ করুন, এবং পাসওয়ার্ড বদলান।",

  "review.needsInfo.title": "আরও তথ্য প্রয়োজন: {title}",
  "review.needsInfo.message": "\"{title}\" নিয়ে আমাদের টিমের একটি প্রশ্ন আছে। মতামত পড়ে ডকুমেন্ট স্টুডিওতে উত্তর দিন।",
  "review.inReview.title": "রিভিউ চলছে: {title}",
  "review.inReview.message": "আমাদের টিম \"{title}\" নিয়ে কাজ শুরু করেছে।",
  "review.completed.title": "রিভিউ সম্পন্ন: {title}",
  "review.completed.message": "আমাদের টিম \"{title}\"-এর কাজ শেষ করেছে।",
  "review.completed.fileReady": " আপনার ডকুমেন্ট ডাউনলোডের জন্য প্রস্তুত।",
  "review.completed.readFeedback": " ডকুমেন্ট স্টুডিওতে মতামত পড়ুন।",
  "review.locked": " ডাউনলোড করতে পেমেন্ট সম্পন্ন করুন।",
  "review.file.title": "আপনার ডকুমেন্ট প্রস্তুত: {title}",
  "review.file.newMessage": "\"{title}\"-এর নতুন ফাইল ডকুমেন্ট স্টুডিওতে প্রস্তুত।",
  "review.file.correctedMessage": "\"{title}\"-এর সংশোধিত ফাইল ডকুমেন্ট স্টুডিওতে প্রস্তুত।",

  "admin.newRequest.title": "নতুন অনুরোধ: {service}",
  "admin.contact.title": "{name}-এর নতুন বার্তা",
  "admin.serviceInterest.title": "{name} সাহায্য চেয়েছেন: {service}",
  "service.request.subject": "GLOBENTRA: আপনার অনুরোধ পেয়েছি ({service})",
  "service.request.body": "হ্যালো,\n\n{service} বিষয়ে GLOBENTRA-র কাছে সাহায্য চাওয়ার জন্য ধন্যবাদ। আমাদের দলের একজন আপনার অনুরোধ পড়ে ২ কর্মদিবসের মধ্যে {contact}-এ উত্তর দেবেন।\n\nজিজ্ঞেস করা বিনামূল্যে। পরে টাকা লাগে এমন কোনো সাহায্য দরকার হলে আমরা আগে খরচ জানাব, সিদ্ধান্ত আপনার।\n\nআপনি এই অনুরোধ না পাঠিয়ে থাকলে ইমেইলটি উপেক্ষা করুন।",
  "service.contact.email": "ইমেইল",
  "service.contact.phone": "ফোন কল",
  "service.contact.whatsapp": "হোয়াটসঅ্যাপ",
  "service.request.reference": "আপনার রেফারেন্স নম্বর {reference}। অনুরোধের অবস্থা দেখতে, আমাদের উত্তর পড়তে ও উত্তর দিতে এই ইমেইল দিয়ে GLOBENTRA-তে সাইন ইন করুন (অথবা এই ইমেইলে বিনামূল্যে অ্যাকাউন্ট খুলুন) এবং \"আমার অনুরোধ\" খুলুন: {link}",
  "enquiry.status.new": "পাওয়া গেছে",
  "enquiry.status.acknowledged": "দেখা হয়েছে",
  "enquiry.status.under-review": "যাচাই চলছে",
  "enquiry.status.waiting-customer": "আপনার উত্তরের অপেক্ষায়",
  "enquiry.status.proposal": "বিকল্প প্রস্তুত",
  "enquiry.status.awaiting-decision": "আপনার সিদ্ধান্তের অপেক্ষায়",
  "enquiry.status.in-progress": "কাজ চলছে",
  "enquiry.status.completed": "সম্পন্ন",
  "enquiry.status.closed": "বন্ধ",
  "enquiry.status.cancelled": "বাতিল",
  "enquiry.update.title": "আপনার অনুরোধ {reference}: {status}",
  "enquiry.message.title": "আপনার অনুরোধ {reference} নিয়ে নতুন বার্তা",
  "enquiry.message.ask": "আমাদের দলের আপনার কাছে একটি প্রশ্ন আছে। অনুরোধটি খুলে উত্তর দিন।",
  "enquiry.message.info": "আমাদের দল আপনাকে লিখেছে। পড়তে অনুরোধটি খুলুন।",
  "enquiry.quote.title": "আপনার অনুরোধ {reference}-এর জন্য একটি আনুমানিক খরচ",
  "enquiry.quote.message": "{title}: {amount}। এতে কী আছে দেখতে অনুরোধটি খুলুন, তারপর গ্রহণ বা বাতিল করুন।",
  "enquiry.email.message": "আপনার অনুরোধ {reference} নিয়ে আমাদের দল লিখেছে:\n\n{body}",
  "enquiry.email.open": "পড়তে ও উত্তর দিতে এই ইমেইল দিয়ে GLOBENTRA-তে সাইন ইন করুন (অথবা এই ইমেইলে বিনামূল্যে অ্যাকাউন্ট খুলুন) এবং \"আমার অনুরোধ\" খুলুন: {link}",
  "admin.enquiry.reply.title": "{name} {reference}-এ উত্তর দিয়েছেন",
  "admin.enquiry.accepted.title": "{name} {reference}-এর আনুমানিক খরচ গ্রহণ করেছেন",
  "admin.enquiry.declined.title": "{name} {reference}-এর আনুমানিক খরচ বাতিল করেছেন",
  "admin.enquiry.cancelled.title": "{name} অনুরোধ {reference} বাতিল করেছেন",
  "admin.maint.title": "দৈনিক যাচাই: {summary}",
  "admin.maint.archived": "মেয়াদোত্তীর্ণ {count}টি তালিকা আর্কাইভ করা হয়েছে",
  "admin.maint.broken": "{count}টি অফিসিয়াল লিংক নতুন করে অকেজো",
  "admin.maint.message": "পর্যালোচনা করতে সুযোগের তালিকা খুলুন।",
  "admin.newRequest.message": "{name}: \"{title}\"{awaiting}",
  "admin.newRequest.awaiting": " (পেমেন্টের অপেক্ষায়)",
  "admin.reply.title": "আবেদনকারী উত্তর দিয়েছেন: {title}",
  "admin.reply.message": "{name} আপনার প্রশ্নের উত্তর দিয়েছেন{newDraft}। অনুরোধটি আবার তালিকায় ফিরে এসেছে।",
  "admin.reply.newDraft": " এবং নতুন ড্রাফট আপলোড করেছেন",

  "payment.received.title": "পেমেন্ট পাওয়া গেছে: {amount}",
  "payment.received.message": "\"{item}\"-এর জন্য {amount} পাওয়া গেছে। রেফারেন্স {ref}। আমাদের টিম আপনার অনুরোধ নিয়ে কাজ শুরু করবে।",
  "payment.refund.title": "রিফান্ড: {amount}",
  "payment.refund.message": "\"{item}\"-এর জন্য আপনার {amount} পেমেন্ট রিফান্ড করা হয়েছে।{reason}",
  "payment.refund.reason": " কারণ: {reason}।",

  "deadline.week": "প্রায় এক সপ্তাহ পর",
  "deadline.twoWeeks": "প্রায় দুই সপ্তাহ পর",
  "deadline.threeDays": "প্রায় ৩ দিন পর",
  "deadline.twoDays": "২ দিন পর",
  "deadline.tomorrow": "আগামীকাল",
  "deadline.today": "আজ, আর কয়েক ঘণ্টা পর",
  "deadline.title": "ডেডলাইন {when}: {title}",
  "deadline.message": "\"{title}\"-এর ডেডলাইন {date}।",
  "deadline.missingOne": " আপনার চেকলিস্টের ১টি কাজ এখনও বাকি।",
  "deadline.missingMany": " আপনার চেকলিস্টের {count}টি কাজ এখনও বাকি।",
  "deadline.confirm": " ডেডলাইন সবসময় অফিসিয়াল পাতায় মিলিয়ে নিন।",

  "match.title": "নতুন মিল: {title}",
  "match.message": "\"{title}\"{country} আপনার সংরক্ষিত সার্চ \"{search}\"-এর সাথে মিলেছে।",
  "match.deadline": " ডেডলাইন: {date}।",

  "service.check": "ডকুমেন্ট যাচাই",
  "service.correction": "সংশোধন ও এডিটিং",
  "service.make": "নতুন করে তৈরি (ড্রাফটিং)",

  "community.kind.question": "প্রশ্ন",
  "community.kind.story": "সাফল্যের গল্প",
  "community.kind.answer": "উত্তর",
  "community.published.title": "প্রকাশিত: {title}",
  "community.published.message": "আমাদের টিম আপনার {kind} অনুমোদন করেছে। অন্য শিক্ষার্থীদের সাহায্য করার জন্য ধন্যবাদ!",
  "community.rejected.title": "প্রকাশিত হয়নি: {title}",
  "community.rejected.message": "আমাদের টিম আপনার {kind} প্রকাশ করেনি।",
  "community.reason": " কারণ: {reason}",
  "community.answered.title": "নতুন উত্তর: {title}",
  "community.answered.message": "আপনার প্রশ্ন \"{title}\"-এর একটি উত্তর এসেছে।",

  "consult.topic.choosing": "দেশ বা বিশ্ববিদ্যালয় বাছাই",
  "consult.topic.funding": "স্কলারশিপ ও অর্থায়ন",
  "consult.topic.documents": "কাগজপত্র (SOP, CV, চিঠি)",
  "consult.topic.visa": "ভিসা",
  "consult.topic.other": "অন্য কোনো বিষয়",
  "consult.booked.title": "পরামর্শ বুক হয়েছে: {date}",
  "consult.booked.message": "আপনার ফ্রি ভিডিও পরামর্শ {date}-এ বুক হয়েছে ({minutes} মিনিট)। শুরু হওয়ার আগে আপনার পরামর্শদাতা ভিডিও কলের লিংক যোগ করবেন।",
  "consult.link.title": "আপনার পরামর্শের ভিডিও লিংক প্রস্তুত",
  "consult.link.message": "{date}-এর পরামর্শটি এখানে হবে: {link}",
  "consult.cancelled.title": "পরামর্শ বাতিল হয়েছে: {date}",
  "consult.cancelled.message": "দুঃখিত, আপনার পরামর্শদাতা {date}-এর পরামর্শটি বাতিল করতে বাধ্য হয়েছেন।",
  "consult.reason": " কারণ: {reason}",
  "consult.rebook": " GLOBENTRA-তে আরেকটি সময় বুক করতে পারেন।",
  "consult.reminder.title": "মনে করিয়ে দিচ্ছি: {date}-এ পরামর্শ",
  "consult.reminder.message": "আপনার ফ্রি ভিডিও পরামর্শ {date}-এ।",
  "consult.reminder.join": " এখানে যোগ দিন: {link}",
  "consult.reminder.noLink": " শুরু হওয়ার আগে আপনার পরামর্শদাতা ভিডিও কলের লিংক পাঠাবেন।",
  "admin.consult.booked.title": "নতুন পরামর্শ বুক হয়েছে: {date}",
  "admin.consult.booked.message": "{name} {topic} নিয়ে কথা বলতে চান। ভিডিও কলের লিংক যোগ করুন।",
  "admin.consult.cancelled.title": "শিক্ষার্থী পরামর্শ বাতিল করেছেন: {date}",
  "admin.consult.cancelled.message": "{name} বাতিল করেছেন। সময়টি আবার বুক করা যাবে।",
  "admin.community.title": "কমিউনিটির নতুন {kind} যাচাই করুন",
  "admin.community.message": "{name} লিখেছেন \"{title}\"।",

  "support.reply.title": "আপনার সাপোর্ট টিকিট #{number}-এ উত্তর এসেছে",
  "support.reply.message": "\"{subject}\" বিষয়ে আমাদের দল উত্তর দিয়েছে। পড়তে ও উত্তর দিতে টিকিটটি খুলুন।",
  "support.closed.title": "সাপোর্ট টিকিট #{number} বন্ধ করা হয়েছে",
  "support.closed.message": "\"{subject}\" বন্ধ করা হয়েছে। এখনো সাহায্য লাগলে {days} দিনের মধ্যে উত্তর দিয়ে আবার খুলুন।",
  "admin.support.new.title": "নতুন সাপোর্ট টিকিট #{number}: {subject}",
  "admin.support.new.message": "{name} · {category}",
  "admin.support.reply.title": "টিকিট #{number}-এ শিক্ষার্থী উত্তর দিয়েছেন",
  "admin.support.reply.message": "{name}: \"{subject}\"",
  "support.category.account": "অ্যাকাউন্ট ও সাইন-ইন", "support.category.payment": "পেমেন্ট ও অর্ডার",
  "support.category.documents": "ডকুমেন্ট স্টুডিও", "support.category.consultation": "পরামর্শ",
  "support.category.technical": "কিছু কাজ করছে না", "support.category.other": "অন্য কিছু",

  "search.all": "সব সুযোগ",
  "search.ielts": "আইইএলটিএস {score} বা কম",
  "search.noCategory": "কোনো বিভাগ নেই",
  "degree.bachelor": "স্নাতক", "degree.master": "স্নাতকোত্তর", "degree.phd": "পিএইচডি", "degree.other": "অন্যান্য ডিগ্রি",
  "funding.fully-funded": "সম্পূর্ণ অর্থায়িত", "funding.partially-funded": "আংশিক অর্থায়িত",
  "funding.self-funded": "নিজ খরচে", "funding.not-applicable": "ফান্ডিং প্রযোজ্য নয়",
};

export const DICTIONARIES = { en, bn };

export const normalizeLanguage = (lang) => (LANGUAGES.includes(lang) ? lang : "en");

// A function t(key, vars) for one language.
export function translator(lang) {
  const dict = DICTIONARIES[normalizeLanguage(lang)];
  return (key, vars = {}) => {
    const text = dict[key] ?? en[key] ?? key;
    return text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] ?? match).toString());
  };
}

// Dates and numbers in the person's language ("31 Mar 2027" / "৩১ মার্চ, ২০২৭").
export const formatDay = (date, lang) =>
  new Date(date).toLocaleDateString(normalizeLanguage(lang) === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
export const formatNumber = (value, lang) =>
  new Intl.NumberFormat(normalizeLanguage(lang) === "bn" ? "bn-BD" : "en-GB").format(value);

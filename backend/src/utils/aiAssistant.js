import Opportunity from "../models/opportunity.js";
import Guidance from "../models/guidance.js";
import { escapeRegex } from "./escapeRegex.js";
import { claudeModel, claudeReply, claudeSingleReply } from "./claudeAssistant.js";
import { geminiBusy, geminiModel, geminiReply, geminiSingleReply } from "./geminiAssistant.js";
import { openaiBusy, openaiModel, openaiReply, openaiSingleReply } from "./openaiAssistant.js";
import { aiProvider, liveChain, loadAiChoice } from "./aiSettings.js";
import { describeProfile, isProfileSet, recommendFor } from "./recommendations.js";
import { demoText } from "./assistantDemoText.js";
import { serviceReply } from "./assistantServices.js";
import { myApplications, mySaved } from "./studentData.js";
import { formatDeadline } from "./timeZones.js";

// ============================================================================
// GLOBENTRA AI Assistant
//
// Which "brain" answers is chosen by AI_PROVIDER in the environment:
//   - "mock" (the default): a rule-based demo guide. It answers ONLY from GLOBENTRA's own data
//     (published opportunities, FAQs, and the asking student's own applications and saved
//     listings) plus fixed, general advice. It never invents requirements, deadlines or visa
//     rules, and costs nothing to run. It answers in English or Bangla (Phase 2, task 10): all
//     its wording is in utils/assistantDemoText.js.
//   - "claude" (Module 33) / "gemini": a live AI answers, using GLOBENTRA's data through
//     read-only tools (utils/aiGuideCore.js). If it is unavailable, the demo guide answers
//     instead and the reply is marked { fallback: true }, so the page can say so honestly.
//
// Every provider returns: { reply, links, suggestions, sources }
//   reply:       plain text (the frontend shows it as text, never as HTML)
//   links:       [{ label, to }]  INTERNAL paths only, e.g. "/opportunities/123"
//   suggestions: follow-up questions the person can tap
//   sources:     [{ label, to }]  where the facts came from
// ============================================================================

export const AI_PROVIDERS = ["mock", "claude", "gemini", "openai"];
// The AI in use: the admin's choice (Admin -> AI assistant) or AI_PROVIDER (utils/aiSettings.js).
export { aiProvider };
export const isMockAssistant = () => aiProvider() === "mock";
export const usesClaude = () => aiProvider() === "claude";
export const usesGemini = () => aiProvider() === "gemini";
export const usesOpenai = () => aiProvider() === "openai";
export const isLiveAssistant = () => usesClaude() || usesGemini() || usesOpenai();

const REPLY = { gemini: geminiReply, claude: claudeReply, openai: openaiReply };
const SINGLE_REPLY = { gemini: geminiSingleReply, claude: claudeSingleReply, openai: openaiSingleReply };
const MODEL = { gemini: geminiModel, openai: openaiModel, claude: claudeModel };
const BUSY = { gemini: geminiBusy, openai: openaiBusy, claude: () => false };
export const providerModel = (provider) => MODEL[provider]?.() || null;

// What the page shows (GET /api/assistant/status): Demo or Live, which AI, and whether the live AI
// is pausing after reaching its limit (its backup or the demo guide answers meanwhile).
export function assistantStatus() {
  const mode = aiProvider();
  const live = isLiveAssistant();
  const chain = liveChain();
  return {
    mode,
    demo: isMockAssistant(),
    live,
    provider: live ? mode : null,
    model: live ? providerModel(mode) : null,
    busy: chain.length > 0 && chain.every((p) => BUSY[p]()),
    available: isMockAssistant() || live,
  };
}

// One answer with no tools from the live AI (document and interview feedback): the chosen AI, then
// its backup. Returns { provider, text } (text null = the AI declined), or throws the first error.
export async function askLiveAi({ system, prompt }) {
  let firstError = null;
  for (const provider of liveChain()) {
    try {
      return { provider, text: await SINGLE_REPLY[provider]({ system, prompt }) };
    } catch (error) {
      console.error(`${provider} unavailable:`, error.status || "", error.message);
      firstError ??= error;
    }
  }
  throw firstError || new Error("No live AI is set up.");
}


// ---------- small text helpers ----------
const has = (text, ...patterns) => patterns.some((p) => p.test(text));
// A deadline in Bangladesh time, e.g. "1 Apr 2027, 3:59 am (Bangladesh time)" (task 11).
const formatDay = (date, locale = "en-GB") => formatDeadline(date, locale === "bn-BD" ? "bn" : "en");

// Bangla digits (০-৯) read as 0-9, so "IELTS ৬.৫" works like "IELTS 6.5".
const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";
const normalise = (question) =>
  question.toLowerCase().replace(/[০-৯]/g, (d) => String(BANGLA_DIGITS.indexOf(d)));

const STOP_WORDS = new Set([
  "what", "which", "where", "when", "with", "that", "this", "from", "have", "your", "about", "would", "should",
  "could", "there", "their", "they", "will", "into", "need", "does", "need", "want", "help", "please", "know",
  "tell", "some", "more", "much", "many", "best", "good", "also", "just", "like", "make", "find", "show",
]);
const keywords = (text) =>
  [...new Set(text.toLowerCase().match(/[a-z]{4,}/g) || [])].filter((w) => !STOP_WORDS.has(w));

// ---------- reading what the person asked for (English and Bangla words) ----------
// Bangla letters are not "word" characters for \b, so the Bangla patterns match plain text.

const TYPE_WORDS = [
  [/\bscholarships?\b|স্কলারশিপ|বৃত্তি/, "scholarship"],
  [/\b(fellowships?|internships?)\b|ফেলোশিপ|ইন্টার্নশিপ/, "fellowship"],
  [/\bexchange\b|এক্সচেঞ্জ/, "exchange"],
  [/\b(courses?|certificat\w*)\b|কোর্স/, "course"],
  [/\b(conferences?|grants?)\b|কনফারেন্স/, "event"],
  [/\buniversit(y|ies)\b|বিশ্ববিদ্যালয়|ইউনিভার্সিটি/, "university"],
];
const DEGREE_WORDS = [
  [/\b(master'?s?|msc|mba|postgrad\w*)\b|মাস্টার্স|স্নাতকোত্তর/, "master"],
  [/\b(bachelor'?s?|undergrad\w*|bsc)\b|ব্যাচেলর|স্নাতক/, "bachelor"],
  [/\b(phd|ph\.d|doctora\w*)\b|পিএইচডি/, "phd"],
];
const COUNTRY_ALIASES = {
  uk: "united kingdom", britain: "united kingdom", england: "united kingdom",
  // ("us" is deliberately not an alias: it would match phrases like "tell us".)
  usa: "united states", america: "united states",
};
// Country names written in Bangla -> the English name stored on listings (lower case).
const BANGLA_COUNTRIES = [
  [/জার্মানি/, "germany"], [/যুক্তরাজ্য|ইংল্যান্ড|ব্রিটেন/, "united kingdom"], [/যুক্তরাষ্ট্র|আমেরিকা/, "united states"],
  [/কানাডা/, "canada"], [/অস্ট্রেলিয়া/, "australia"], [/জাপান/, "japan"], [/মালয়েশিয়া/, "malaysia"],
  [/চীন/, "china"], [/কোরিয়া/, "south korea"], [/ফ্রান্স/, "france"], [/সুইডেন/, "sweden"],
  [/নেদারল্যান্ড/, "netherlands"], [/হাঙ্গেরি/, "hungary"], [/তুরস্ক/, "turkey"], [/ইতালি/, "italy"],
];

const firstMatch = (text, table) => table.find(([pattern]) => pattern.test(text))?.[1] || "";

async function readFilters(text) {
  const filters = {};
  const type = firstMatch(text, TYPE_WORDS);
  const degree = firstMatch(text, DEGREE_WORDS);
  if (type) filters.type = type;
  if (degree) filters.degree = degree;
  if (/\bfull(y)?[\s-]*funded\b|\bfull scholarship\b|সম্পূর্ণ অর্থায়িত|ফুল ফান্ডেড/.test(text)) filters.funding = "fully-funded";
  else if (/\bpartial(ly)?[\s-]*funded\b|আংশিক/.test(text)) filters.funding = "partially-funded";

  // Countries: only those that really exist on published opportunities.
  const countries = await Opportunity.distinct("country", { status: "published" });
  const words = new Set(text.match(/[a-z]+/g) || []);
  const aliasTarget = [...words].map((w) => COUNTRY_ALIASES[w]).find(Boolean) || firstMatch(text, BANGLA_COUNTRIES);
  const country = countries.find((c) => {
    const name = c.toLowerCase();
    return new RegExp(`\\b${escapeRegex(name)}\\b`).test(text) || name === aliasTarget;
  });
  if (country) filters.country = country;
  return filters;
}

// Published, still-open opportunities matching the filters: dated ones (nearest first), then rolling ones.
async function findOpportunities(filters, extra = {}, limit = 3) {
  const query = {
    status: "published",
    $or: [{ deadline: null }, { deadline: { $gte: new Date() } }],
    ...extra,
  };
  if (filters.type) query.type = filters.type;
  if (filters.country) query.country = filters.country;
  if (filters.degree) query.degreeLevels = filters.degree;
  if (filters.funding) query.fundingType = filters.funding;

  const found = await Opportunity.find(query).select("title country deadline fundingType ieltsMin").limit(30).lean();
  const time = (o) => (o.deadline ? new Date(o.deadline).getTime() : Infinity);
  return found.sort((a, b) => time(a) - time(b)).slice(0, limit);
}

const opportunityLines = (list, T) =>
  list.map((o, i) => `${i + 1}. ${o.title} (${o.country}) · ${o.deadline ? T.deadline(formatDay(o.deadline, T.locale)) : T.noDeadline}`).join("\n");

const listLink = (filters, T) => {
  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
  const qs = params.toString();
  return { label: T.link.listAll, to: `/opportunities${qs ? `?${qs}` : ""}` };
};

const opportunityLinks = (list) => list.map((o) => ({ label: o.title, to: `/opportunities/${o._id || o.id}` }));

// Best matching published FAQ / guide for the question (simple keyword overlap).
async function findGuidance(text) {
  const words = keywords(text);
  if (!words.length) return null;
  const entries = await Guidance.find({ isPublished: true }).select("title body").limit(300).lean();
  let best = null;
  for (const entry of entries) {
    const title = entry.title.toLowerCase();
    const body = entry.body.toLowerCase();
    const score = words.reduce((sum, w) => sum + (title.includes(w) ? 2 : 0) + (body.includes(w) ? 1 : 0), 0);
    if (score >= 3 && (!best || score > best.score)) best = { entry, score };
  }
  return best?.entry || null;
}

const snippet = (body, max = 420) => (body.length > max ? `${body.slice(0, max).replace(/\s+\S*$/, "")}…` : body);

// ---------- the student's own data ("how are my applications going?") ----------

const MY_APPLICATIONS = [/\bmy (tracked )?applications?\b/, /\bapplications? (status|progress)\b/, /আমার আবেদন/, /আবেদনগুলো/];
const MY_SAVED = [/\bmy saved\b/, /\b(saved|bookmarked) (opportunit\w*|listings?|scholarships?)\b/, /\bmy (shortlist|bookmarks)\b/, /সংরক্ষিত/, /সেভ করা/];

async function myApplicationsReply(userId, T) {
  const list = await myApplications(userId);
  if (!list.length) {
    return {
      reply: T.myAppsNone,
      links: [{ label: T.link.explore, to: "/opportunities" }, { label: T.link.myApplications, to: "/applications" }],
      suggestions: [T.suggest.findFunded, T.suggest.prepDocs],
      sources: [],
    };
  }
  const lines = list.map((a) =>
    T.myAppLine({ ...a, status: T.status[a.status] || a.status }, a.deadline ? T.deadline(formatDay(a.deadline, T.locale)) : ""));
  return {
    reply: T.myApps(lines.join("\n")),
    links: [{ label: T.link.myApplications, to: "/applications" }, { label: T.link.dashboard, to: "/dashboard" }],
    suggestions: [T.suggest.prepDocs, T.suggest.trackDeadlines],
    sources: [{ label: T.source.mine, to: "/applications" }],
  };
}

async function mySavedReply(userId, T) {
  const list = await mySaved(userId);
  if (!list.length) {
    return {
      reply: T.mySavedNone,
      links: [{ label: T.link.explore, to: "/opportunities" }],
      suggestions: [T.suggest.findFunded],
      sources: [],
    };
  }
  return {
    reply: T.mySaved(opportunityLines(list, T)),
    links: [...opportunityLinks(list.slice(0, 5)), { label: T.link.saved, to: "/saved" }],
    suggestions: [T.suggest.myApps, T.suggest.docsMasters],
    sources: [{ label: T.source.mine, to: "/saved" }],
  };
}

// ---------- the mock guide ----------

// question: the latest message from the person (plain text, already validated).
// language: "en" or "bn" (the language the student reads the site in).
// userId: the signed-in student, from the login session (only used for their own data).
export async function mockReply(question, { language = "en", userId = null } = {}) {
  const T = demoText(language);
  const text = normalise(question);
  const defaultSuggestions = [T.suggest.findFunded, T.suggest.docsMasters, T.suggest.sopStart, T.suggest.trackDeadlines];

  // 0. A medical emergency (999 first), the person's own service enquiries, and the services
  //    beyond study abroad: treatment, travel, jobs, academic careers, relocation.
  const aboutServices = await serviceReply(text, { language, userId });
  if (aboutServices) return aboutServices;

  // 1. Visa and immigration: never give rules, always send to official sources.
  if (has(text, /\bvisas?\b/, /\bimmigration\b/, /\bresiden(ce|t) permit\b/, /\bembass(y|ies)\b/, /ভিসা/, /ইমিগ্রেশন/, /দূতাবাস/)) {
    return {
      reply: T.visa,
      links: [{ label: T.link.browse, to: "/opportunities" }],
      suggestions: [T.suggest.docsMasters, T.suggest.findFunded],
      sources: [],
    };
  }

  // 2. The student's own applications and saved opportunities (their data only).
  if (has(text, ...MY_APPLICATIONS)) return myApplicationsReply(userId, T);
  if (has(text, ...MY_SAVED)) return mySavedReply(userId, T);

  // 3. Greetings and "what can you do?"
  if (has(text, /^\s*(hi|hello|hey|salam|assalamu|good (morning|afternoon|evening))\b/, /what can you do|who are you|how does this work/, /^\s*(হ্যালো|হাই|আসসালামু|সালাম)/, /তুমি কে|আপনি কে|কী করতে পার/)) {
    return {
      reply: T.hello,
      links: [{ label: T.link.explore, to: "/opportunities" }, { label: T.link.templates, to: "/document-templates" }],
      suggestions: [...defaultSuggestions.slice(0, 3), T.suggest.myApps],
      sources: [],
    };
  }

  // 4. English tests: real opportunities whose stated IELTS minimum fits the person's score.
  if (has(text, /\bielts\b/, /\btoefl\b/, /\bduolingo\b/, /\benglish (test|requirement|proficiency)\b/, /ইংরেজি/, /আইইএলটিএস/)) {
    const score = Number((text.match(/(?:ielts|আইইএলটিএস)\D{0,10}(\d(?:\.\d)?)(?!\d)/) || [])[1]);
    const filters = await readFilters(text);
    if (score >= 0 && score <= 9) {
      const list = await findOpportunities(filters, { ieltsMin: { $ne: null, $lte: score } });
      return {
        reply: list.length ? T.ieltsList(score, opportunityLines(list, T)) : T.ieltsNone(score, T.filters(filters)),
        links: [...opportunityLinks(list), listLink(filters, T)],
        suggestions: [T.suggest.findFunded, T.suggest.docsMasters],
        sources: list.length ? [{ label: T.source.listings, to: "/opportunities" }] : [],
      };
    }
    return {
      reply: T.ieltsGeneral,
      links: [{ label: T.link.browse, to: "/opportunities" }],
      suggestions: [T.suggest.ielts65, T.suggest.findFunded],
      sources: [],
    };
  }

  // 5. Statement of purpose / personal statement / motivation letter.
  if (has(text, /\bsop\b/, /statement of purpose/, /personal statement/, /motivation letter/, /cover letter/, /এসওপি/, /স্টেটমেন্ট/, /মোটিভেশন লেটার/)) {
    return {
      reply: T.sop,
      links: [{ label: T.link.sopTemplates, to: "/document-templates" }, { label: T.link.aiCheck, to: "/assistant#feedback" }, { label: T.link.expert, to: "/document-studio" }],
      suggestions: [T.suggest.cvHow, T.suggest.lorGood],
      sources: [],
    };
  }

  // 6. CV / résumé.
  if (has(text, /\bcv\b/, /\bresume\b/, /\brésumé\b/, /curriculum vitae/, /সিভি/, /রিজিউম/, /জীবনবৃত্তান্ত/)) {
    return {
      reply: T.cv,
      links: [{ label: T.link.cvTemplates, to: "/document-templates" }, { label: T.link.aiCheck, to: "/assistant#feedback" }, { label: T.link.cvChecked, to: "/document-studio" }],
      suggestions: [T.suggest.sopStart, T.suggest.docsMasters],
      sources: [],
    };
  }

  // 7. Recommendation letters.
  if (has(text, /\blor\b/, /recommendation letter/, /letter of recommendation/, /\breferences?\b/, /\breferees?\b/, /রেকমেন্ডেশন/, /সুপারিশপত্র/)) {
    return {
      reply: T.lor,
      links: [{ label: T.link.lorTemplates, to: "/document-templates" }],
      suggestions: [T.suggest.sopStart, T.suggest.trackDeadlines],
      sources: [],
    };
  }

  // 8. Grammar / improving a draft (the demo can't rewrite text; the free check and the team can help).
  if (has(text, /\bgrammar\b/, /proofread/, /improve (my )?(draft|writing|essay)/, /check my (draft|essay|document)/, /ব্যাকরণ/, /ড্রাফট/, /যাচাই করে/)) {
    return {
      reply: T.grammar,
      links: [{ label: T.link.aiCheck, to: "/assistant#feedback" }, { label: T.link.studio, to: "/document-studio" }],
      suggestions: [T.suggest.sopStart, T.suggest.cvHow],
      sources: [],
    };
  }

  // What the person is looking for (country, type, degree, funding), read once.
  const filters = await readFilters(text);

  // 9. "Explore study destinations": the countries GLOBENTRA really has published listings for,
  //    each linking to its country page (real data, no invented country facts).
  if (!filters.country && has(text, /\bdestinations?\b/, /where (can|should) i study/, /which countr(y|ies)/, /গন্তব্য/, /কোন দেশ/)) {
    const countries = await Opportunity.aggregate([
      { $match: { status: "published", country: { $nin: [null, ""] } } },
      { $group: { _id: "$country", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 6 },
    ]);
    return {
      reply: countries.length
        ? T.destinations(countries.map((c) => T.destinationLine(c._id, c.count)).join("\n"))
        : T.destinationsNone,
      links: countries.length
        ? countries.map((c) => ({ label: c._id, to: `/destinations/${encodeURIComponent(c._id)}` }))
        : [{ label: T.link.browse, to: "/opportunities" }],
      suggestions: [T.suggest.admission, T.suggest.findFunded],
      sources: countries.length ? [{ label: T.source.listings, to: "/opportunities" }] : [],
    };
  }

  // 10. Admission requirements in general (each university sets its own: no invented numbers).
  if (has(text, /\badmissions?\b/, /\bentry requirements?\b/, /\bget admitted\b/, /ভর্তি/)) {
    return {
      reply: T.admission,
      links: [listLink(filters, T), { label: T.link.templates, to: "/document-templates" }],
      suggestions: [T.suggest.ielts65, T.suggest.prepDocs],
      sources: [],
    };
  }

  // 11. "Help me prepare my documents": the tools that do it.
  const mentionsDocuments = has(text, /\bdocuments?\b/, /ডকুমেন্ট/, /কাগজপত্র/);
  if (mentionsDocuments && has(text, /\bprepar\w*/, /\bhelp me (with|write|make)\b/, /\bwrite my\b/, /তৈরি/, /প্রস্তুত/, /সাহায্য/)) {
    return {
      reply: T.prepareDocs,
      links: [
        { label: T.link.templates, to: "/document-templates" },
        { label: T.link.aiCheck, to: "/assistant#feedback" },
        { label: T.link.studio, to: "/document-studio" },
        { label: T.link.myApplications, to: "/applications" },
      ],
      suggestions: [T.suggest.sopStart, T.suggest.cvHow],
      sources: [],
    };
  }

  // 12. Deadlines and staying organised: point to the real tools.
  // ("Scholarships in Germany with deadlines" is a search, so this only applies without a country/type.)
  if (!filters.country && !filters.type && has(text, /\bdeadlines?\b/, /\btrack(ing)?\b/, /\borgani[sz]e\b/, /\bremind/, /ডেডলাইন/, /শেষ তারিখ/, /ট্র্যাক/, /মনে রাখ/)) {
    return {
      reply: T.deadlines,
      links: [{ label: T.link.myApplications, to: "/applications" }, { label: T.link.dashboard, to: "/dashboard" }],
      suggestions: [T.suggest.myApps, T.suggest.findFunded],
      sources: [],
    };
  }

  // 13. "What documents do I need?"
  if (mentionsDocuments || has(text, /\brequirements?\b/, /what do i need/, /how (do|can) i apply/, /কী কী লাগে/, /শর্ত/, /কীভাবে আবেদন/)) {
    return {
      reply: T.documents,
      links: [{ label: T.link.templates, to: "/document-templates" }, { label: T.link.trackChecklist, to: "/applications" }],
      suggestions: [T.suggest.sopStart, T.suggest.findFunded],
      sources: [],
    };
  }

  // 14. Searching opportunities (real published data).
  const wantsSearch = Object.keys(filters).length > 0 || has(text, /\b(find|show|list|recommend|search)\b/, /opportunit/, /study (in|abroad)/, /খুঁজ/, /সুযোগ/, /বিদেশে পড়/);
  const list = wantsSearch ? await findOpportunities(filters) : [];
  if (list.length) {
    return {
      reply: T.searchFound(list.length, T.filters(filters), opportunityLines(list, T)),
      links: [...opportunityLinks(list), listLink(filters, T)],
      suggestions: [T.suggest.docsMasters, T.suggest.trackDeadlines],
      sources: [{ label: T.source.listings, to: "/opportunities" }],
    };
  }

  // 15. Our own FAQs and guides (also tried when a search found nothing: "Do universities
  //     require GRE?" mentions "universities" but is really a question for the FAQs).
  const guide = await findGuidance(text);
  if (guide) {
    return {
      reply: T.faq(guide.title, snippet(guide.body)),
      links: [{ label: T.link.faqsAll, to: "/guidance" }],
      suggestions: defaultSuggestions.slice(0, 3),
      sources: [{ label: guide.title, to: "/guidance" }],
    };
  }

  // A search that found nothing (and no FAQ fits): say so, and link to the full list.
  if (wantsSearch) {
    return {
      reply: T.searchNone(T.filters(filters)),
      links: [listLink(filters, T)],
      suggestions: [T.suggest.findFunded, T.suggest.docsMasters],
      sources: [],
    };
  }

  // 16. Nothing matched: be honest and offer what the guide can do.
  return {
    reply: T.unknown,
    links: [{ label: T.link.faqs, to: "/guidance" }],
    suggestions: defaultSuggestions,
    sources: [],
  };
}

// "What do you recommend for me?" (feature 1): answered from the student's study profile.
const PERSONAL = /\b(for me|recommend\w*|suit(s|able)?( for)? me|my profile|match(es)? me|fits? me)\b|আমার জন্য|সুপারিশ কর|আমার প্রোফাইল/i;

async function profileReply(user, language) {
  const T = demoText(language);
  if (!isProfileSet(user?.studyProfile)) {
    return {
      reply: T.noProfile,
      links: [{ label: T.link.setProfile, to: "/settings#study-profile" }],
      suggestions: [T.suggest.findFunded],
      sources: [],
    };
  }
  const list = await recommendFor(user, { limit: 4 });
  if (!list.length) {
    return {
      reply: T.noneFit,
      links: [{ label: T.link.editProfile, to: "/settings#study-profile" }, { label: T.link.seeAll, to: "/opportunities" }],
      suggestions: [], sources: [],
    };
  }
  const lines = list.map((o, i) => `${i + 1}. ${o.title} (${o.country})${o.deadline ? ` · ${T.deadline(formatDay(o.deadline, T.locale))}` : ""}`);
  return {
    reply: T.fits(lines.join("\n")),
    links: [...opportunityLinks(list), { label: T.link.allRecs, to: "/recommendations" }],
    suggestions: [T.suggest.docsMasters],
    sources: [{ label: T.source.profile, to: "/recommendations" }],
  };
}

// The demo guide's answer for one question (also used when a live AI is unavailable).
async function demoReply(question, user, language) {
  if (PERSONAL.test(question)) return profileReply(user, language);
  return mockReply(question, { language, userId: user?._id || null });
}

// The one function the controller calls. messages: [{ role, content }], newest last.
// user: the signed-in student (their study profile tailors the answers; their own applications
// and saved listings can be read, and nobody else's).
// language: "en" or "bn", the language the student reads GLOBENTRA in.
// provider (admin test chat only): try exactly this AI, with no backup, whatever is in use.
export async function generateAssistantReply(messages, user = null, { language = "en", provider: only = null } = {}) {
  await loadAiChoice();
  const question = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const provider = only || aiProvider();
  const chain = only ? (only === "mock" ? [] : [only]) : liveChain(provider);
  if (chain.length) {
    const options = { profile: describeProfile(user?.studyProfile), userId: user?._id || null, language };
    let firstError = null;
    for (const ai of chain) {
      try {
        const answer = await REPLY[ai](messages, options);
        // backupFor: the chosen AI failed and Gemini (the free backup) answered instead.
        return { ...answer, mode: ai, ...(ai !== provider ? { backupFor: provider } : {}) };
      } catch (error) {
        // Unreachable, limit reached, wrong key...: try the backup, else answer anyway and say how.
        if (error.reason === "quota") console.warn(`${ai} guide: limit reached, trying the next answer source`);
        else console.error(`${ai} guide unavailable:`, error.status || "", error.message);
        firstError ??= error;
      }
    }
    const reason = firstError?.reason === "quota" ? "quota" : "error";
    const fallback = await demoReply(question, user, language);
    return { ...fallback, mode: "mock", fallback: true, fallbackReason: reason };
  }
  if (provider !== "mock") {
    const error = new Error("The AI assistant is not configured yet.");
    error.status = 501;
    throw error;
  }
  return { ...(await demoReply(question, user, language)), mode: "mock" };
}

import Opportunity from "../models/opportunity.js";
import Guidance from "../models/guidance.js";
import { escapeRegex } from "./escapeRegex.js";
import { claudeReply } from "./claudeAssistant.js";
import { geminiBusy, geminiModel, geminiReply } from "./geminiAssistant.js";
import { describeProfile, isProfileSet, recommendFor } from "./recommendations.js";

// ============================================================================
// GLOBENTRA AI Assistant
//
// Which "brain" answers is chosen by AI_PROVIDER in the environment:
//   - "mock" (the default): a rule-based demo guide. It answers ONLY from GLOBENTRA's own data
//     (published opportunities and FAQs) plus fixed, general advice. It never invents
//     requirements, deadlines or visa rules, and costs nothing to run.
//   - "claude" (Module 33): Claude (Anthropic) answers, using GLOBENTRA's published data through
//     read-only tools (utils/claudeAssistant.js). Needs ANTHROPIC_API_KEY on the server. If Claude
//     is unavailable, the demo guide answers instead and the reply is marked { fallback: true },
//     so the page can say so honestly.
//
// Every provider returns: { reply, links, suggestions, sources }
//   reply:       plain text (the frontend shows it as text, never as HTML)
//   links:       [{ label, to }]  INTERNAL paths only, e.g. "/opportunities/123"
//   suggestions: follow-up questions the person can tap
//   sources:     [{ label, to }]  where the facts came from
// ============================================================================

export const AI_PROVIDERS = ["mock", "claude", "gemini"];
export const aiProvider = () => process.env.AI_PROVIDER || "mock";
export const isMockAssistant = () => aiProvider() === "mock";
export const usesClaude = () => aiProvider() === "claude";
export const usesGemini = () => aiProvider() === "gemini";
export const isLiveAssistant = () => usesClaude() || usesGemini();

// What the page shows (GET /api/assistant/status): Demo or Live, which AI, and whether the live AI
// is pausing after reaching its free limit (the demo guide answers meanwhile).
export function assistantStatus() {
  const mode = aiProvider();
  const live = isLiveAssistant();
  return {
    mode,
    demo: isMockAssistant(),
    live,
    provider: usesGemini() ? "gemini" : usesClaude() ? "claude" : null,
    model: usesGemini() ? geminiModel() : null,
    busy: usesGemini() && geminiBusy(),
    available: isMockAssistant() || live,
  };
}

const DAY = 24 * 60 * 60 * 1000;
const OFFICIAL_REMINDER = "Always confirm requirements, fees and deadlines on the provider's official page before applying.";

const DEFAULT_SUGGESTIONS = [
  "Find fully funded master's scholarships",
  "What documents do I need for a master's application?",
  "How do I start my statement of purpose?",
  "How can I keep track of my deadlines?",
];

// ---------- small text helpers ----------
const has = (text, ...patterns) => patterns.some((p) => p.test(text));
const formatDay = (date) =>
  new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const STOP_WORDS = new Set([
  "what", "which", "where", "when", "with", "that", "this", "from", "have", "your", "about", "would", "should",
  "could", "there", "their", "they", "will", "into", "need", "does", "need", "want", "help", "please", "know",
  "tell", "some", "more", "much", "many", "best", "good", "also", "just", "like", "make", "find", "show",
]);
const keywords = (text) =>
  [...new Set(text.toLowerCase().match(/[a-z]{4,}/g) || [])].filter((w) => !STOP_WORDS.has(w));

// ---------- reading what the person asked for ----------

const TYPE_WORDS = [
  [/\bscholarships?\b/, "scholarship"],
  [/\b(fellowships?|internships?)\b/, "fellowship"],
  [/\bexchange\b/, "exchange"],
  [/\b(courses?|certificat\w*)\b/, "course"],
  [/\b(conferences?|grants?)\b/, "event"],
  [/\buniversit(y|ies)\b/, "university"],
];
const DEGREE_WORDS = [
  [/\b(bachelor'?s?|undergrad\w*|bsc)\b/, "bachelor"],
  [/\b(master'?s?|msc|mba|postgrad\w*)\b/, "master"],
  [/\b(phd|ph\.d|doctora\w*)\b/, "phd"],
];
const COUNTRY_ALIASES = {
  uk: "united kingdom", britain: "united kingdom", england: "united kingdom",
  // ("us" is deliberately not an alias: it would match phrases like "tell us".)
  usa: "united states", america: "united states",
};

const firstMatch = (text, table) => table.find(([pattern]) => pattern.test(text))?.[1] || "";

async function readFilters(text) {
  const filters = {};
  const type = firstMatch(text, TYPE_WORDS);
  const degree = firstMatch(text, DEGREE_WORDS);
  if (type) filters.type = type;
  if (degree) filters.degree = degree;
  if (/\bfull(y)?[\s-]*funded\b|\bfull scholarship\b/.test(text)) filters.funding = "fully-funded";
  else if (/\bpartial(ly)?[\s-]*funded\b/.test(text)) filters.funding = "partially-funded";

  // Countries: only those that really exist on published opportunities.
  const countries = await Opportunity.distinct("country", { status: "published" });
  const words = new Set(text.match(/[a-z]+/g) || []);
  const aliasTarget = [...words].map((w) => COUNTRY_ALIASES[w]).find(Boolean);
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
    $or: [{ deadline: null }, { deadline: { $gte: new Date(Date.now() - DAY) } }],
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

const describeFilters = (f) =>
  [f.funding === "fully-funded" ? "fully funded" : f.funding === "partially-funded" ? "partially funded" : "", f.degree, f.type, f.country && `in ${f.country}`]
    .filter(Boolean)
    .join(" ");

const opportunityLines = (list) =>
  list.map((o, i) => `${i + 1}. ${o.title} (${o.country}) · ${o.deadline ? `deadline ${formatDay(o.deadline)}` : "no fixed deadline listed"}`).join("\n");

const listLink = (filters) => {
  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
  const qs = params.toString();
  return { label: "See all matching opportunities", to: `/opportunities${qs ? `?${qs}` : ""}` };
};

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

// ---------- the mock guide ----------

// question: the latest message from the person (plain text, already validated).
export async function mockReply(question) {
  const text = question.toLowerCase();

  // 1. Visa and immigration: never give rules, always send to official sources.
  if (has(text, /\bvisas?\b/, /\bimmigration\b/, /\bresiden(ce|t) permit\b/, /\bembass(y|ies)\b/)) {
    return {
      reply:
        "I can't give visa or immigration rules. They change often and depend on your nationality and situation, so a wrong answer could cost you an application.\n\n" +
        "Please check the official immigration website of the country you are applying to, or contact its embassy. Universities' international offices can also help once you have an offer.",
      links: [{ label: "Browse opportunities with official links", to: "/opportunities" }],
      suggestions: ["What documents do I need for a master's application?", "Find fully funded scholarships"],
      sources: [],
    };
  }

  // 2. Greetings and "what can you do?"
  if (has(text, /^\s*(hi|hello|hey|salam|assalamu|good (morning|afternoon|evening))\b/, /what can you do|who are you|how does this work/)) {
    return {
      reply:
        "Hello! I'm the GLOBENTRA AI Assistant (demo version). I can:\n" +
        "• find published scholarships and programmes on GLOBENTRA by country, degree and funding\n" +
        "• explain which documents applications usually need\n" +
        "• give you a structure for your SOP, CV or recommendation letter\n" +
        "• point you to our FAQs, templates and tools\n\n" +
        "I never invent requirements, deadlines or visa rules. For those I point you to the official source.",
      links: [{ label: "Explore opportunities", to: "/opportunities" }, { label: "Document templates", to: "/document-templates" }],
      suggestions: DEFAULT_SUGGESTIONS,
      sources: [],
    };
  }

  // 3. English tests: real opportunities whose stated IELTS minimum fits the person's score.
  if (has(text, /\bielts\b/, /\btoefl\b/, /\bduolingo\b/, /\benglish (test|requirement|proficiency)\b/)) {
    const score = Number((text.match(/\bielts\D{0,10}(\d(?:\.\d)?)\b/) || [])[1]);
    const filters = await readFilters(text);
    if (score >= 0 && score <= 9) {
      const list = await findOpportunities(filters, { ieltsMin: { $ne: null, $lte: score } });
      return {
        reply: list.length
          ? `Published opportunities on GLOBENTRA whose stated IELTS minimum is ${score} or lower:\n${opportunityLines(list)}\n\nWe only record an IELTS minimum when the provider publishes one, and some programmes have extra band requirements. ${OFFICIAL_REMINDER}`
          : `I couldn't find published opportunities on GLOBENTRA with a stated IELTS minimum of ${score} or lower${describeFilters(filters) ? ` for ${describeFilters(filters)}` : ""}. Many programmes don't state a single number, so it's worth browsing all of them.`,
        links: [...list.map((o) => ({ label: o.title, to: `/opportunities/${o._id}` })), listLink(filters)],
        suggestions: ["Find fully funded master's scholarships", "What documents do I need for a master's application?"],
        sources: list.length ? [{ label: "GLOBENTRA opportunity listings", to: "/opportunities" }] : [],
      };
    }
    return {
      reply:
        "Most programmes taught in English ask for a test such as IELTS Academic or TOEFL iBT, and the minimum differs by university and course. Some accept Duolingo or a medium-of-instruction letter.\n\n" +
        "Tell me your score, for example \"IELTS 6.5\", and I'll list published opportunities on GLOBENTRA whose stated minimum fits it.",
      links: [{ label: "Browse opportunities", to: "/opportunities" }],
      suggestions: ["Opportunities for IELTS 6.5", "Find fully funded master's scholarships"],
      sources: [],
    };
  }

  // 4. Statement of purpose / personal statement / motivation letter.
  if (has(text, /\bsop\b/, /statement of purpose/, /personal statement/, /motivation letter/, /cover letter/)) {
    return {
      reply:
        "A clear structure for a statement of purpose:\n" +
        "1. Opening: one specific moment or problem that explains why this field matters to you.\n" +
        "2. Academic background: the courses, projects or research that prepared you (show, don't list).\n" +
        "3. Experience: work, volunteering or leadership, and what you learned from it.\n" +
        "4. Why this programme: name modules, professors or facilities, and why this country.\n" +
        "5. Goals: your short-term and long-term plans, and how the degree connects them.\n" +
        "6. Closing: a short, confident summary.\n\n" +
        "Keep to the word limit, write a new version for each programme, and ask someone to proofread it. In the Document Studio our team can check, correct or draft it for you.",
      links: [{ label: "SOP templates", to: "/document-templates" }, { label: "Get expert feedback", to: "/document-studio" }],
      suggestions: ["How should I write my CV?", "What makes a good recommendation letter?"],
      sources: [],
    };
  }

  // 5. CV / résumé.
  if (has(text, /\bcv\b/, /\bresume\b/, /\brésumé\b/, /curriculum vitae/)) {
    return {
      reply:
        "Tips for an academic CV:\n" +
        "• Start with education in reverse order, with your grades and the grading scale.\n" +
        "• Add research, projects and publications, then work experience, each with what you achieved.\n" +
        "• Use action verbs and numbers (\"led a team of 5\", \"improved accuracy by 12%\").\n" +
        "• Include skills, languages with test scores, awards and volunteering.\n" +
        "• Keep it to 1–2 pages, use a clean layout, and check every date.",
      links: [{ label: "CV templates", to: "/document-templates" }, { label: "Get your CV checked", to: "/document-studio" }],
      suggestions: ["How do I start my statement of purpose?", "What documents do I need for a master's application?"],
      sources: [],
    };
  }

  // 6. Recommendation letters.
  if (has(text, /\blor\b/, /recommendation letter/, /letter of recommendation/, /\breferences?\b/, /\breferees?\b/)) {
    return {
      reply:
        "For strong recommendation letters:\n" +
        "• Ask people who know your work well (a supervisor or a teacher whose course you did well in), not only senior names.\n" +
        "• Ask at least 4–6 weeks before the deadline.\n" +
        "• Send them your CV, your draft statement and the programme details, plus a few examples they could mention.\n" +
        "• Letters usually need official letterhead, the recommender's contact details and their signature.\n" +
        "• Send a polite reminder a week before the deadline, and a thank-you note afterwards.",
      links: [{ label: "Recommendation letter templates", to: "/document-templates" }],
      suggestions: ["How do I start my statement of purpose?", "How can I keep track of my deadlines?"],
      sources: [],
    };
  }

  // 7. Grammar / improving a draft (the demo can't edit text, but the team can).
  if (has(text, /\bgrammar\b/, /proofread/, /improve (my )?(draft|writing|essay)/, /check my (draft|essay|document)/)) {
    return {
      reply:
        "In this demo version I can't edit your text. You can still get help in two ways:\n" +
        "• Document Studio: upload your draft and choose \"Document Check\" or \"Correction & Editing\". Our team returns feedback or a corrected file.\n" +
        "• Self-check: read it aloud, cut long sentences, and make sure every paragraph answers \"why this programme, why me\".",
      links: [{ label: "Open Document Studio", to: "/document-studio" }],
      suggestions: ["How do I start my statement of purpose?", "How should I write my CV?"],
      sources: [],
    };
  }

  // What the person is looking for (country, type, degree, funding), read once.
  const filters = await readFilters(text);

  // 7b. "Explore study destinations": the countries GLOBENTRA really has published listings for,
  //     each linking to its country guide (real data, no invented country facts).
  if (!filters.country && has(text, /\bdestinations?\b/, /where (can|should) i study/, /which countr(y|ies)/)) {
    const countries = await Opportunity.aggregate([
      { $match: { status: "published", country: { $nin: [null, ""] } } },
      { $group: { _id: "$country", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 6 },
    ]);
    return {
      reply: countries.length
        ? "Study destinations with published opportunities on GLOBENTRA right now:\n" +
          countries.map((c) => `• ${c._id}: ${c.count} ${c.count === 1 ? "opportunity" : "opportunities"}`).join("\n") +
          "\n\nEach country guide shows its scholarships, universities and upcoming deadlines from our listings. Costs, visas and living rules differ by country, so check the official government and university websites before you decide."
        : "GLOBENTRA has no published opportunities to group by country right now. You can still browse everything we list.",
      links: countries.length
        ? countries.map((c) => ({ label: c._id, to: `/destinations/${encodeURIComponent(c._id)}` }))
        : [{ label: "Browse opportunities", to: "/opportunities" }],
      suggestions: ["University admission requirements", "Find fully funded master's scholarships"],
      sources: countries.length ? [{ label: "GLOBENTRA opportunity listings", to: "/opportunities" }] : [],
    };
  }

  // 7c. Admission requirements in general (each university sets its own: no invented numbers).
  if (has(text, /\badmissions?\b/, /\bentry requirements?\b/, /\bget admitted\b/)) {
    return {
      reply:
        "Universities set their own admission requirements, but most ask for:\n" +
        "1. Academic results: your previous degree or HSC/A-level results, often with a minimum grade or CGPA.\n" +
        "2. English proficiency: IELTS, TOEFL or a similar test for English-taught programmes.\n" +
        "3. Documents: transcripts, certificates, a statement of purpose, a CV and 2–3 recommendation letters.\n" +
        "4. Sometimes more: a GRE/GMAT score, a portfolio, a research proposal (PhD) or an interview.\n" +
        "5. An application before the deadline, sometimes with an application fee.\n\n" +
        `The exact minimums differ for every programme, so I won't guess them. Each opportunity page on GLOBENTRA shows what its provider asks for. ${OFFICIAL_REMINDER}`,
      links: [listLink(filters), { label: "Document templates", to: "/document-templates" }],
      suggestions: ["Opportunities for IELTS 6.5", "Help me prepare my documents"],
      sources: [],
    };
  }

  // 7d. "Help me prepare my documents": the tools that do it.
  if (has(text, /\bdocuments?\b/) && has(text, /\bprepar\w*/, /\bhelp me (with|write|make)\b/, /\bwrite my\b/)) {
    return {
      reply:
        "Here's a simple way to prepare your application documents on GLOBENTRA:\n" +
        "1. Track the opportunity (\"Track my application\"): its required documents become your checklist.\n" +
        "2. Start each document from a template: SOP, CV, recommendation letter and more.\n" +
        "3. Write your own first draft, then ask our team in the Document Studio to check, correct or polish it.\n\n" +
        "I can also give you a structure for a statement of purpose, a CV or a recommendation letter: just ask.",
      links: [
        { label: "Document templates", to: "/document-templates" },
        { label: "Document Studio", to: "/document-studio" },
        { label: "My Applications", to: "/applications" },
      ],
      suggestions: ["How do I start my statement of purpose?", "How should I write my CV?"],
      sources: [],
    };
  }

  // 8. Deadlines and staying organised: point to the real tools.
  // ("Scholarships in Germany with deadlines" is a search, so this only applies without a country/type.)
  if (!filters.country && !filters.type && has(text, /\bdeadlines?\b/, /\btrack(ing)?\b/, /\borgani[sz]e\b/, /\bremind/)) {
    return {
      reply:
        "GLOBENTRA has two tools for this:\n" +
        "• My Applications: on any opportunity, choose \"Track my application\". Its required documents become a checklist, and you can follow each step from planning to the result.\n" +
        "• My Dashboard: shows the nearest deadlines from your saved opportunities and tracked applications.\n\n" +
        "A good habit is to set your own deadline two weeks before the official one.",
      links: [{ label: "My Applications", to: "/applications" }, { label: "My Dashboard", to: "/dashboard" }],
      suggestions: ["Find fully funded master's scholarships", "What documents do I need for a master's application?"],
      sources: [],
    };
  }

  // 9. "What documents do I need?"
  if (has(text, /\bdocuments?\b/, /\brequirements?\b/, /what do i need/, /how (do|can) i apply/)) {
    return {
      reply:
        "Most applications ask for some of these:\n" +
        "• CV\n• Statement of purpose or motivation letter\n• Academic transcripts and degree certificates\n" +
        "• English test results (IELTS/TOEFL) if required\n• 2–3 recommendation letters\n• Passport copy\n" +
        "• Sometimes a research proposal (PhD), portfolio or writing sample\n\n" +
        `Every programme is different, so treat this as a starting list. Each opportunity page on GLOBENTRA shows the documents its provider asks for. ${OFFICIAL_REMINDER}`,
      links: [{ label: "Document templates", to: "/document-templates" }, { label: "Track an application with a checklist", to: "/applications" }],
      suggestions: ["How do I start my statement of purpose?", "Find fully funded master's scholarships"],
      sources: [],
    };
  }

  // 10. Searching opportunities (real published data).
  const wantsSearch = Object.keys(filters).length > 0 || has(text, /\b(find|show|list|recommend|search)\b/, /opportunit/, /study (in|abroad)/);
  const list = wantsSearch ? await findOpportunities(filters) : [];
  if (list.length) {
    return {
      reply: `Here ${list.length === 1 ? "is 1 published opportunity" : `are ${list.length} published opportunities`} on GLOBENTRA for ${describeFilters(filters) || "you"}:\n${opportunityLines(list)}\n\n${OFFICIAL_REMINDER}`,
      links: [...list.map((o) => ({ label: o.title, to: `/opportunities/${o._id}` })), listLink(filters)],
      suggestions: ["What documents do I need for a master's application?", "How can I keep track of my deadlines?"],
      sources: [{ label: "GLOBENTRA opportunity listings", to: "/opportunities" }],
    };
  }

  // 11. Our own FAQs and guides (also tried when a search found nothing: "Do universities
  //     require GRE?" mentions "universities" but is really a question for the FAQs).
  const guide = await findGuidance(text);
  if (guide) {
    return {
      reply: `From our FAQs: "${guide.title}"\n\n${snippet(guide.body)}`,
      links: [{ label: "Read all FAQs and guides", to: "/guidance" }],
      suggestions: DEFAULT_SUGGESTIONS.slice(0, 3),
      sources: [{ label: guide.title, to: "/guidance" }],
    };
  }

  // A search that found nothing (and no FAQ fits): say so, and link to the full list.
  if (wantsSearch) {
    return {
      reply: `I couldn't find open published opportunities on GLOBENTRA for ${describeFilters(filters) || "that"} right now. Try fewer filters, or browse everything we list.`,
      links: [listLink(filters)],
      suggestions: ["Find fully funded master's scholarships", "What documents do I need for a master's application?"],
      sources: [],
    };
  }

  // 12. Nothing matched: be honest and offer what the guide can do.
  return {
    reply:
      "I'm not sure about that one, and I'd rather not guess. I'm a demo guide that only answers from GLOBENTRA's information.\n\n" +
      "Try asking me to find scholarships (for example \"fully funded master's in Germany\"), about application documents, or for help structuring your SOP or CV.",
    links: [{ label: "Read our FAQs", to: "/guidance" }],
    suggestions: DEFAULT_SUGGESTIONS,
    sources: [],
  };
}

// "What do you recommend for me?" (feature 1): answered from the student's study profile.
const PERSONAL = /\b(for me|recommend\w*|suit(s|able)?( for)? me|my profile|match(es)? me|fits? me)\b/i;

async function profileReply(user) {
  if (!isProfileSet(user?.studyProfile)) {
    return {
      reply: "I can recommend opportunities once I know what you're looking for. Add your target degree, fields and preferred countries to your study profile in Profile & settings, then ask me again.",
      links: [{ label: "Set up my study profile", to: "/settings#study-profile" }],
      suggestions: ["Find fully funded master's scholarships"],
      sources: [],
    };
  }
  const list = await recommendFor(user, { limit: 4 });
  if (!list.length) {
    return {
      reply: "Nothing open on GLOBENTRA matches your study profile right now (saved and tracked opportunities are left out). Try adding more fields or countries to your profile, or browse everything we list.",
      links: [{ label: "Edit my study profile", to: "/settings#study-profile" }, { label: "See all opportunities", to: "/opportunities" }],
      suggestions: [], sources: [],
    };
  }
  const lines = list.map((o, i) => `${i + 1}. ${o.title} (${o.country})${o.deadline ? ` · deadline ${new Date(o.deadline).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}` : ""}`);
  return {
    reply: `Based on your study profile, these open opportunities on GLOBENTRA fit you best:\n${lines.join("\n")}\n\n${OFFICIAL_REMINDER}`,
    links: [...list.map((o) => ({ label: o.title, to: `/opportunities/${o._id}` })), { label: "All my recommendations", to: "/recommendations" }],
    suggestions: ["What documents do I need for a master's application?"],
    sources: [{ label: "Your study profile and GLOBENTRA listings", to: "/recommendations" }],
  };
}

// The one function the controller calls. messages: [{ role, content }], newest last.
// user: the signed-in student (their study profile tailors the answers).
export async function generateAssistantReply(messages, user = null) {
  const question = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  if (isLiveAssistant()) {
    const provider = usesGemini() ? "gemini" : "claude";
    const profile = describeProfile(user?.studyProfile);
    try {
      const answer = provider === "gemini" ? await geminiReply(messages, { profile }) : await claudeReply(messages, { profile });
      return { ...answer, mode: provider };
    } catch (error) {
      // Unreachable, free limit reached, wrong key...: answer anyway, and say how.
      const reason = error.reason === "quota" ? "quota" : "error";
      if (reason === "quota") console.warn(`${provider} guide: free-tier limit reached, the demo guide answers for now`);
      else console.error(`${provider} guide unavailable:`, error.status || "", error.message);
      const fallback = PERSONAL.test(question) ? await profileReply(user) : await mockReply(question);
      return { ...fallback, mode: "mock", fallback: true, fallbackReason: reason };
    }
  }
  if (!isMockAssistant()) {
    const error = new Error("The AI assistant is not configured yet.");
    error.status = 501;
    throw error;
  }
  if (PERSONAL.test(question)) return { ...(await profileReply(user)), mode: "mock" };
  return { ...(await mockReply(question)), mode: "mock" };
}

// Visa interview practice (Phase 5): choosing the questions and working out the result.

export const PRACTICE_LENGTH = 8;

// The order a real interview tends to follow: why you're going first, your plans last.
const TOPIC_ORDER = ["purpose", "course", "university", "background", "funding", "ties", "other", "plans"];

function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Up to `count` questions, in interview order: always one "why go" opener and one "your plans"
// closer when there are some (the country's own preferred), then up to half from the country's
// own questions, then general ones.
export function pickQuestions(questions, country, count = PRACTICE_LENGTH, random = Math.random) {
  const own = shuffle(questions.filter((q) => q.country === country), random);
  // "Why Germany?" and the general "Why do you want to study in Germany?" ask the same thing:
  // when the country has its own opener, the general openers are left out.
  const ownOpener = own.some((q) => q.topic === "purpose");
  const general = shuffle(questions.filter((q) => !q.country && !(ownOpener && q.topic === "purpose")), random);
  const anchors = ["purpose", "plans"]
    .map((topic) => own.find((q) => q.topic === topic) || general.find((q) => q.topic === topic))
    .filter(Boolean);
  const rest = (list) => list.filter((q) => !anchors.includes(q));
  const half = Math.ceil(count / 2);
  const ownAnchors = anchors.filter((q) => q.country).length;
  const ownRest = rest(own);
  const pool = [...anchors, ...ownRest.slice(0, Math.max(0, half - ownAnchors)), ...rest(general), ...ownRest.slice(Math.max(0, half - ownAnchors))];
  const picked = pool.slice(0, count);
  const rank = (q) => { const i = TOPIC_ORDER.indexOf(q.topic); return i === -1 ? TOPIC_ORDER.length : i; };
  return picked.map((q, i) => ({ q, i })).sort((a, b) => rank(a.q) - rank(b.q) || a.i - b.i).map(({ q }) => q);
}

// A country's name inside an English sentence: "study in the United States".
const WITH_THE = new Set(["United States", "United Kingdom", "Netherlands", "Philippines", "United Arab Emirates", "Czech Republic"]);
export const englishCountry = (name) => (WITH_THE.has(name) ? `the ${name}` : name);

// "{country}" in a question becomes the country's name (already in the page's language).
export const fillCountry = (text, countryName) => String(text || "").replaceAll("{country}", countryName);

// The average of the scores given (1-5), to one decimal; null when nothing was scored.
export function averageScore(scores) {
  const given = scores.filter((s) => typeof s === "number");
  if (!given.length) return null;
  return Math.round((given.reduce((a, b) => a + b, 0) / given.length) * 10) / 10;
}

// The browser's speech-to-text, where there is one (Chrome, Edge, Safari). Not in Firefox.
export const speechRecognition = () => (typeof window === "undefined" ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null);

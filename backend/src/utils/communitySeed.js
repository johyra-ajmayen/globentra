// Community content for showing how the Community pages look when they are in use: success
// stories, questions and answers, written by FICTIONAL members (example.com emails, random
// passwords nobody knows, so nobody can sign in as them). Everything is published.
//
// Run from the command line: npm run community:sample -- --add | --remove (see
// src/seed/communitySample.js). Removing deletes exactly these members and everything they wrote,
// including answers real students may have given on their questions.
import crypto from "crypto";
import User from "../models/user.js";
import CommunityPost from "../models/communityPost.js";
import CommunityAnswer from "../models/communityAnswer.js";

const DAY = 24 * 60 * 60 * 1000;

export const SAMPLE_MEMBERS = {
  sadia: { fullName: "Sadia Afrin", alumniOf: "Germany" },
  mahmud: { fullName: "Mahmudul Hasan", alumniOf: "Japan" },
  tahmina: { fullName: "Tahmina Akter", alumniOf: "United Kingdom" },
  arif: { fullName: "Arif Chowdhury", alumniOf: "Hungary" },
  nadia: { fullName: "Nadia Sultana", alumniOf: "Canada" },
  rafiq: { fullName: "Rafiqul Islam", alumniOf: "Malaysia" },
  imran: { fullName: "Imran Hossain" },
  jannat: { fullName: "Jannatul Ferdous" },
  shuvo: { fullName: "Shuvo Das" },
  mithila: { fullName: "Mithila Roy" },
};
const emailOf = (key) => `community.${key}@example.com`;
const sampleEmails = () => Object.keys(SAMPLE_MEMBERS).map(emailOf);

// ---------- stories ----------
const STORIES = [
  {
    key: "daad", by: "sadia", daysAgo: 52, country: "Germany", programme: "DAAD scholarship, MSc Renewable Energy",
    title: "From Rajshahi to a fully funded master's in Germany",
    body: `I finished my BSc in EEE at a public university in Rajshahi with a CGPA of 3.58. I always thought Germany was only for people with perfect results, so I almost did not apply.

What actually mattered:
• Starting early. I began collecting documents 11 months before the deadline: transcripts, the English test, two recommendation letters and a CV in the Europass format.
• A motivation letter written for each programme. My first draft was general and my teacher said it could be sent to any university. The final version explained my thesis on solar mini-grids and why that exact course fitted it.
• Work experience. I had worked 2 years at a solar company in Dhaka, and the DAAD programme I chose asked for it.
• Patience with the visa. The embassy appointment took a long time to get, so I booked it as soon as I had the admission letter.

I got the scholarship on my second try. The first year I was rejected, used the feedback, and rewrote everything. If you were rejected once, please try again.`,
  },
  {
    key: "mext", by: "mahmud", daysAgo: 44, country: "Japan", programme: "MEXT (Embassy Recommendation), Research Student",
    title: "How I prepared for MEXT through the Embassy in Dhaka",
    body: `MEXT felt impossible to me because of the written tests, but it is very doable with a plan.

My timeline:
1. Around April the embassy announced the call. I prepared my research plan for almost a month and asked a teacher who had studied in Japan to read it.
2. The written tests were English and Japanese for my track. The English test is close to a normal academic test. For the Japanese test I only knew hiragana, and that was fine: it is used for placement, not for selection.
3. The interview was mostly about my research plan and why Japan. They asked what I would do after returning to Bangladesh.
4. After passing, I contacted professors for an acceptance letter. Short, specific emails worked best: two lines about my thesis, one line about their recent paper, and my research plan attached.

Today I am doing my master's in environmental engineering in Japan with the full scholarship. Start the research plan early. It decides almost everything.`,
  },
  {
    key: "chevening", by: "tahmina", daysAgo: 37, country: "United Kingdom", programme: "Chevening Scholarship, MSc Public Health",
    title: "Chevening on my third attempt: what changed",
    body: `I applied to Chevening three times. The first two times I did not even get an interview.

What changed in the third year:
• My essays had real examples. Instead of "I am a good leader", I wrote about running a vaccination awareness project with 40 volunteers in Sylhet, and what went wrong.
• I chose three courses that fit one clear goal. Before, my choices were all over the place.
• I counted my work experience properly. Chevening asks for at least two years. I had that, but I listed my jobs badly the first time.
• I practised the interview with friends who asked hard follow-up questions.

The interview was in Dhaka and lasted about 30 minutes. They asked about my networking plans and about something I had failed at. Be honest and specific.

To everyone applying: rejection is part of it. Keep a document of feedback each year and improve.`,
  },
  {
    key: "hungary", by: "arif", daysAgo: 29, country: "Hungary", programme: "Stipendium Hungaricum, BSc Computer Science",
    title: "Stipendium Hungaricum: the two steps nobody explained to me",
    body: `When I applied for Stipendium Hungaricum, I did not understand that there are two parts: the application to the universities on the scholarship portal, and the nomination from the Bangladesh side. You need both.

My tips:
• Read the list of programmes open to Bangladeshi applicants first. Not every course is open to every country.
• Do the online entrance test and interview seriously. Mine had maths questions and a short video interview.
• Keep every certificate translated and attested early. This took me the longest.

Life in Hungary is calm and affordable compared with Western Europe. The scholarship covers tuition, a monthly stipend and accommodation or a housing support, but the stipend is small, so budget carefully.`,
  },
  {
    key: "canada", by: "nadia", daysAgo: 21, country: "Canada", programme: "MEng Civil Engineering (partial scholarship)",
    title: "Planning the money for a self-funded master's in Canada",
    body: `I did not get a full scholarship, so I want to share how my family and I planned the money, because most stories only talk about full funding.

1. I used a cost planner and wrote down tuition, rent, food, insurance, flights and the visa fees. The total was much higher than the tuition alone.
2. I applied to six universities and got a partial entrance scholarship from one. It covered a part of the first-year tuition.
3. For the study permit you must show that you can pay tuition and living costs. Check the current amount on the official Canadian government website, because it changes.
4. Part-time work helps with living costs but should not be your plan for tuition. The first semester is busy.

It was stressful, but planning every taka made it possible. Please be honest with your family about the full cost before you start.`,
  },
  {
    key: "malaysia", by: "rafiq", daysAgo: 12, country: "Malaysia", programme: "Bachelor of Engineering (Mechanical)",
    title: "Studying engineering in Malaysia after HSC",
    body: `After HSC I wanted to study abroad but could not afford Europe or North America. Malaysia was a good middle path for me.

• The application was simple: the university's online form, HSC results, passport and an IELTS score.
• The student pass is handled through EMGS after you accept the offer. Keep a copy of every document you upload. Mine was asked for twice.
• The cost of living in Kuala Lumpur is manageable if you share a room and cook.
• Many lecturers are very helpful, and there are many Bangladeshi students, so I never felt alone.

Now I am in my final year and doing an internship. If your budget is limited, look at Malaysia seriously.`,
  },
];

// ---------- questions ----------
const QUESTIONS = [
  {
    key: "ielts6", by: "imran", daysAgo: 40, country: "Germany",
    title: "Is IELTS 6.0 enough for a master's in Germany?",
    body: "I got 6.0 overall (5.5 in writing). Most English-taught master's programmes I like ask for 6.5. Should I retake the test, or are there universities that accept 6.0? My CGPA is 3.40 in CSE.",
  },
  {
    key: "blocked", by: "jannat", daysAgo: 33, country: "Germany",
    title: "What is a blocked account and when should I open it?",
    body: "My admission letter from a German university came last week. Everyone says I need a blocked account for the visa. How does it work, how much money is needed and how long does it take to open from Bangladesh?",
  },
  {
    key: "chevening-exp", by: "shuvo", daysAgo: 27, country: "United Kingdom",
    title: "Can I apply for Chevening one year after graduation?",
    body: "I graduated in 2025 and have worked for about one year at an NGO. Can I apply for Chevening this cycle, or do I need to wait? Does an internship during university count?",
  },
  {
    key: "mext-early", by: "mithila", daysAgo: 23, country: "Japan",
    title: "How early should I start preparing for MEXT?",
    body: "I am in the third year of my BSc in Chemistry. I want to apply for MEXT after graduation. What should I start doing now so that I am ready?",
  },
  {
    key: "phd-email", by: "imran", daysAgo: 18, country: "Canada", anonymous: true,
    title: "How do I email a professor for a PhD position in Canada?",
    body: "I have sent 15 emails to professors in Canada and only got two automatic replies. What should a good first email look like? Should I attach my CV and transcript?",
  },
  {
    key: "attest", by: "jannat", daysAgo: 14, country: "",
    title: "How long does certificate attestation take in Bangladesh?",
    body: "My university asked for attested copies of my SSC, HSC and bachelor's certificates. Where do I get them attested, and how many days should I plan for?",
  },
  {
    key: "sop-vs-ml", by: "shuvo", daysAgo: 9, country: "",
    title: "Is a statement of purpose the same as a motivation letter?",
    body: "Some universities ask for a statement of purpose, some for a motivation letter, and some for a personal statement. Can I use one document for all of them?",
  },
  {
    key: "malaysia-work", by: "mithila", daysAgo: 6, country: "Malaysia",
    title: "Can international students work part-time in Malaysia?",
    body: "My parents can pay my tuition, but I want to cover some of my living costs myself. Is part-time work allowed on a student pass in Malaysia?",
  },
  {
    key: "erasmus", by: "imran", daysAgo: 2, country: "",
    title: "Any tips for the Erasmus Mundus interview?",
    body: "I have been shortlisted for an Erasmus Mundus joint master's interview next week. It is online. What kind of questions did you get, and how should I prepare?",
  },
];

// ---------- answers (to the questions above) ----------
const ANSWERS = [
  { q: "ielts6", by: "sadia", hoursAfter: 9, body: "Some programmes accept 6.0, but most competitive ones ask for 6.5 with no band below 6.0. With 5.5 in writing, I would retake it: two or three weeks of focused writing practice usually adds half a band. Also check if your university can give an English-medium letter; a few German universities accept it, but many do not, so read each programme page." },
  { q: "ielts6", by: "nadia", hoursAfter: 30, body: "I retook IELTS after 5 weeks and went from 6.0 to 7.0. The writing band changed the most after I practised Task 2 essays with a timer and asked someone to mark them. It is worth it, because a better score opens more programmes and scholarships." },
  { q: "blocked", by: "sadia", hoursAfter: 5, body: "A blocked account is a German bank account where you deposit the money for your first year. Each month you can withdraw only a fixed amount. The required total is set by the German government and changes, so check the German Missions in Bangladesh website for the current figure. Opening it online with one of the approved providers took me about a week, and the transfer from Bangladesh took a few more days. Do it right after your admission, because the visa appointment needs the confirmation." },
  { q: "blocked", by: "arif", hoursAfter: 26, body: "One more tip: keep the bank's transfer papers and the confirmation PDF together. The embassy asked me for both. Talk to your bank in Bangladesh early about sending student fees abroad, as they need your admission letter." },
  { q: "chevening-exp", by: "tahmina", hoursAfter: 12, body: "Chevening asks for at least two years of work experience (2,800 hours) when you submit the application. With one year you would need to wait. Paid or volunteer work can count, and part-time work counts by hours, so add up your internships carefully. Use this year to build strong examples for the essays." },
  { q: "mext-early", by: "mahmud", hoursAfter: 7, body: "Start now with three things: keep your CGPA high in the final year, write a first research plan and improve it every few months, and get a good English score. Learning basic Japanese also helps in the interview and later in daily life. Follow the Embassy of Japan in Bangladesh page so you do not miss the call, which usually comes in spring." },
  { q: "mext-early", by: "rafiq", hoursAfter: 40, body: "Also talk to your thesis supervisor early. A good recommendation letter that mentions your research work makes a difference." },
  { q: "phd-email", by: "nadia", hoursAfter: 10, body: "Keep it short. Subject: \"Prospective PhD student: [your topic]\". In the email: one line about you, two lines about your research and how it connects to one of their recent papers, and a question asking if they are taking students. Attach your CV and an unofficial transcript as PDFs. Send emails one by one, never in bulk, and follow up once after two weeks." },
  { q: "phd-email", by: "tahmina", hoursAfter: 28, body: "Read the lab website first. Many professors say on their page whether they are recruiting. Writing to those first gave me much better replies." },
  { q: "attest", by: "arif", hoursAfter: 15, body: "For SSC and HSC, the Education Board attests them. For your bachelor's, your university's registrar office attests first, then the Ministry of Education and the Ministry of Foreign Affairs if the university abroad needs it. It took me about three weeks in total. Start early and keep photocopies of everything." },
  { q: "sop-vs-ml", by: "tahmina", hoursAfter: 6, body: "They are similar but not the same. A statement of purpose focuses on your academic plans and research interests. A motivation letter explains why this programme and university fit you. A personal statement (UK) is more about your story. You can reuse parts, but always adapt each one to the programme and follow its word limit." },
  { q: "sop-vs-ml", by: "sadia", hoursAfter: 20, body: "Universities can tell when the same letter was sent everywhere. Change at least the opening and the part about why this programme." },
  { q: "malaysia-work", by: "rafiq", hoursAfter: 8, body: "Part-time work is allowed only under certain conditions, for example during semester breaks and in some kinds of jobs, and it needs approval. The rules change, so ask your university's international office before you take any job. Working without permission can put your student pass at risk." },
];

// ---------- add / remove / status ----------

export async function communitySampleStatus() {
  const members = await User.find({ email: { $in: sampleEmails() } }).select("_id").lean();
  const ids = members.map((m) => m._id);
  const [posts, answers] = await Promise.all([
    CommunityPost.countDocuments({ author: { $in: ids } }),
    CommunityAnswer.countDocuments({ author: { $in: ids } }),
  ]);
  return { members: members.length, posts, answers };
}

export async function addCommunitySample(now = new Date()) {
  if ((await communitySampleStatus()).members) throw new Error("The community content is already on this site. Use --remove first to add it again.");
  const people = {};
  for (const [key, member] of Object.entries(SAMPLE_MEMBERS)) {
    people[key] = await User.create({
      ...member,
      email: emailOf(key),
      password: crypto.randomBytes(24).toString("base64url"), // nobody knows it: nobody can sign in
      emailVerified: true,
      createdAt: new Date(now.getTime() - 120 * DAY),
    });
  }
  const at = (daysAgo) => new Date(now.getTime() - daysAgo * DAY);
  const posted = (doc, date) => ({ ...doc, status: "published", reviewedAt: date, publishedAt: date, createdAt: date, updatedAt: date });

  const posts = {};
  for (const { key, by, daysAgo, ...rest } of [...STORIES.map((s) => ({ ...s, kind: "story" })), ...QUESTIONS.map((q) => ({ ...q, kind: "question" }))]) {
    posts[key] = await CommunityPost.create(posted({ ...rest, author: people[by]._id }, at(daysAgo)));
  }
  for (const a of ANSWERS) {
    const date = new Date(posts[a.q].publishedAt.getTime() + a.hoursAfter * 60 * 60 * 1000);
    await CommunityAnswer.create(posted({ post: posts[a.q]._id, author: people[a.by]._id, body: a.body }, date));
  }
  return { members: Object.keys(people).length, stories: STORIES.length, questions: QUESTIONS.length, answers: ANSWERS.length };
}

// Removes these members exactly like "Delete my account": their posts, their answers, and the
// answers others gave on their posts.
export async function removeCommunitySample() {
  const { removeUserAndData } = await import("./accountDeletion.js");
  const members = await User.find({ email: { $in: sampleEmails() } }).select("_id").lean();
  for (const m of members) await removeUserAndData(m._id);
  return { members: members.length };
}
